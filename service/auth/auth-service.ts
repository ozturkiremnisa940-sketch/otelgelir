import type { SessionInfo, ShiftSwitchRequest } from "@/domain/auth/types";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import {
  generateRecoveryCodes,
  hashSecret,
  hashToken,
  LoginRateLimiter,
  verifySecret,
  verifyTotpCode
} from "./crypto-auth";

export interface AuthUserRecord {
  id: UUID;
  tenantId: UUID;
  email: string;
  fullName: string;
  passwordHash: string;
  pinHash: string | null;
  isActive: boolean;
  mfaEnabled: boolean;
  totpSecret: string | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
}

export interface ShiftDeviceRecord {
  id: UUID;
  tenantId: UUID;
  propertyId: UUID;
  deviceName: string;
  deviceTokenHash: string;
  isActive: boolean;
}

export interface InvitationRecord {
  id: UUID;
  tenantId: UUID;
  propertyId: UUID;
  roleId: UUID;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
}

export interface PasswordResetRecord {
  id: UUID;
  tenantId: UUID;
  userId: UUID;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export class AuthService {
  private readonly users = new Map<UUID, AuthUserRecord>();
  private readonly sessions = new Map<UUID, SessionInfo & { tokenHash: string }>();
  private readonly recoveryHashes = new Map<UUID, Set<string>>();
  private readonly shiftDevices = new Map<UUID, ShiftDeviceRecord>();
  private readonly invitations = new Map<string, InvitationRecord>();
  private readonly passwordResets = new Map<string, PasswordResetRecord>();
  private readonly rateLimiter = new LoginRateLimiter(5, 15 * 60 * 1000);

  constructor(private readonly auditStore: InMemoryAuditStore) {}

  registerUser(user: AuthUserRecord): void {
    this.users.set(user.id, { ...user });
  }

  registerShiftDevice(device: ShiftDeviceRecord): void {
    this.shiftDevices.set(device.id, { ...device });
  }

  setupRecoveryCodes(userId: UUID): string[] {
    const codes = generateRecoveryCodes(8);
    this.recoveryHashes.set(userId, new Set(codes.map(hashToken)));
    return codes;
  }

  loginWithPassword(params: {
    tenantId: UUID;
    email: string;
    password: string;
    propertyId: UUID;
    totpCode?: string;
    recoveryCode?: string;
    ipAddress: string;
    userAgent: string;
    now?: Date;
  }): { session: SessionInfo; rawToken: string } {
    const now = params.now ?? new Date();
    const rateKey = `${params.tenantId}:${params.email}:${params.ipAddress}`;
    const rate = this.rateLimiter.checkAndConsume(rateKey, now.getTime());
    if (!rate.allowed) {
      throw new Error("Çok fazla başarısız giriş denemesi. Lütfen daha sonra tekrar deneyin.");
    }

    const user = [...this.users.values()].find(
      (u) => u.tenantId === params.tenantId && u.email.toLowerCase() === params.email.toLowerCase()
    );
    if (!user || !user.isActive) {
      throw new Error("Geçersiz kimlik bilgileri.");
    }

    if (user.lockedUntil && user.lockedUntil > now) {
      throw new Error("Hesap geçici olarak kilitlendi.");
    }

    if (!verifySecret(params.password, user.passwordHash)) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = new Date(now.getTime() + 15 * 60 * 1000);
      }
      this.auditStore.append(crypto.randomUUID(), {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        actorUserId: user.id,
        actorType: "USER",
        action: "auth.login.failed",
        resourceType: "user",
        resourceId: user.id,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        createdAt: now
      });
      throw new Error("Geçersiz kimlik bilgileri.");
    }

    let mfaVerified = !user.mfaEnabled;
    if (user.mfaEnabled) {
      if (
        params.totpCode &&
        user.totpSecret &&
        verifyTotpCode(user.totpSecret, params.totpCode, now.getTime())
      ) {
        mfaVerified = true;
      } else if (params.recoveryCode) {
        const set = this.recoveryHashes.get(user.id);
        const codeHash = hashToken(params.recoveryCode.trim().toUpperCase());
        if (set?.has(codeHash)) {
          set.delete(codeHash);
          mfaVerified = true;
        }
      }
      if (!mfaVerified) {
        throw new Error("TOTP MFA kodu veya kurtarma kodu geçersiz.");
      }
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    this.rateLimiter.reset(rateKey);

    const rawToken = crypto.randomUUID() + crypto.randomUUID();
    const session: SessionInfo & { tokenHash: string } = {
      id: crypto.randomUUID(),
      userId: user.id,
      tenantId: user.tenantId,
      activePropertyId: params.propertyId,
      tokenHash: hashToken(rawToken),
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      mfaVerified,
      expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000),
      revokedAt: null,
      createdAt: now
    };
    this.sessions.set(session.id, session);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: user.tenantId,
      propertyId: params.propertyId,
      actorUserId: user.id,
      actorType: "USER",
      action: "auth.login.succeeded",
      resourceType: "session",
      resourceId: session.id,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      createdAt: now
    });

    return { session, rawToken };
  }

  listSessions(tenantId: UUID, userId: UUID): SessionInfo[] {
    return [...this.sessions.values()].filter(
      (s) => s.tenantId === tenantId && s.userId === userId
    );
  }

  revokeSession(
    tenantId: UUID,
    sessionId: UUID,
    actorUserId: UUID,
    ipAddress: string,
    userAgent: string,
    now = new Date()
  ): void {
    const session = this.sessions.get(sessionId);
    if (!session || session.tenantId !== tenantId) {
      throw new Error("Oturum bulunamadı.");
    }
    this.sessions.set(sessionId, { ...session, revokedAt: now });
    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: session.activePropertyId,
      actorUserId,
      actorType: "USER",
      action: "auth.session.revoked",
      resourceType: "session",
      resourceId: sessionId,
      ipAddress,
      userAgent,
      createdAt: now
    });
  }

  /**
   * Vardiyada ortak cihaz için PIN ile hızlı kullanıcı değişimi (yalnızca kayıtlı cihazda).
   */
  switchUserByPin(
    tenantId: UUID,
    req: ShiftSwitchRequest,
    ipAddress: string,
    userAgent: string,
    now = new Date()
  ): { session: SessionInfo; rawToken: string } {
    const device = this.shiftDevices.get(req.deviceId);
    if (
      !device ||
      !device.isActive ||
      device.tenantId !== tenantId ||
      device.deviceTokenHash !== hashToken(req.deviceToken)
    ) {
      throw new Error("Kayıtlı olmayan veya pasif vardiya cihazı.");
    }

    const user = this.users.get(req.userId);
    if (!user || !user.isActive || user.tenantId !== tenantId || !user.pinHash) {
      throw new Error("Kullanıcı PIN ile vardiya değişimine uygun değil.");
    }
    if (!verifySecret(req.pin, user.pinHash)) {
      throw new Error("Geçersiz vardiya PIN kodu.");
    }

    const rawToken = crypto.randomUUID() + crypto.randomUUID();
    const session: SessionInfo & { tokenHash: string } = {
      id: crypto.randomUUID(),
      userId: user.id,
      tenantId: user.tenantId,
      activePropertyId: device.propertyId,
      tokenHash: hashToken(rawToken),
      ipAddress,
      userAgent,
      mfaVerified: false,
      expiresAt: new Date(now.getTime() + 8 * 60 * 60 * 1000),
      revokedAt: null,
      createdAt: now
    };
    this.sessions.set(session.id, session);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: device.propertyId,
      actorUserId: user.id,
      actorType: "USER",
      action: "auth.shift.pin_switched",
      resourceType: "shift_device",
      resourceId: device.id,
      ipAddress,
      userAgent,
      createdAt: now
    });

    return { session, rawToken };
  }

  createInvitation(params: {
    tenantId: UUID;
    propertyId: UUID;
    roleId: UUID;
    email: string;
    actorUserId: UUID;
    ipAddress: string;
    userAgent: string;
    now?: Date;
  }): { invitationId: UUID; rawToken: string } {
    const now = params.now ?? new Date();
    const rawToken = crypto.randomUUID();
    const tokenHash = hashToken(rawToken);
    const invitationId = crypto.randomUUID();
    this.invitations.set(tokenHash, {
      id: invitationId,
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      roleId: params.roleId,
      email: params.email.toLowerCase(),
      tokenHash,
      expiresAt: new Date(now.getTime() + 72 * 60 * 60 * 1000),
      acceptedAt: null
    });

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId: params.actorUserId,
      actorType: "USER",
      action: "tenant.user.invited",
      resourceType: "invitation",
      resourceId: invitationId,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      createdAt: now
    });

    return { invitationId, rawToken };
  }

  requestPasswordReset(
    tenantId: UUID,
    email: string,
    now = new Date()
  ): { rawToken: string } | null {
    const user = [...this.users.values()].find(
      (u) => u.tenantId === tenantId && u.email.toLowerCase() === email.toLowerCase() && u.isActive
    );
    if (!user) return null;
    const rawToken = crypto.randomUUID();
    const tokenHash = hashToken(rawToken);
    this.passwordResets.set(tokenHash, {
      id: crypto.randomUUID(),
      tenantId,
      userId: user.id,
      tokenHash,
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
      usedAt: null
    });
    return { rawToken };
  }

  completePasswordReset(
    rawToken: string,
    newPassword: string,
    ipAddress: string,
    userAgent: string,
    now = new Date()
  ): void {
    const rec = this.passwordResets.get(hashToken(rawToken));
    if (!rec || rec.usedAt !== null || rec.expiresAt <= now) {
      throw new Error("Geçersiz veya süresi dolmuş parola sıfırlama bağlantısı.");
    }
    const user = this.users.get(rec.userId);
    if (!user) throw new Error("Kullanıcı bulunamadı.");

    user.passwordHash = hashSecret(newPassword);
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    rec.usedAt = now;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: user.tenantId,
      actorUserId: user.id,
      actorType: "USER",
      action: "auth.password.reset",
      resourceType: "user",
      resourceId: user.id,
      ipAddress,
      userAgent,
      createdAt: now
    });
  }

  deactivateUser(
    tenantId: UUID,
    targetUserId: UUID,
    actorUserId: UUID,
    reason: string,
    ipAddress: string,
    userAgent: string,
    now = new Date()
  ): void {
    const user = this.users.get(targetUserId);
    if (!user || user.tenantId !== tenantId) {
      throw new Error("Kullanıcı bulunamadı.");
    }
    user.isActive = false;
    for (const [sid, s] of this.sessions.entries()) {
      if (s.tenantId === tenantId && s.userId === targetUserId && s.revokedAt === null) {
        this.sessions.set(sid, { ...s, revokedAt: now });
      }
    }
    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      actorUserId,
      actorType: "USER",
      action: "tenant.user.deactivated",
      resourceType: "user",
      resourceId: targetUserId,
      reason,
      ipAddress,
      userAgent,
      beforeState: { isActive: true },
      afterState: { isActive: false },
      createdAt: now
    });
  }
}
