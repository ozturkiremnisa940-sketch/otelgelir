import { describe, expect, it } from "vitest";
import { PHASE2_SEED } from "@/data/seed";
import { InMemoryAuditStore, verifyAuditChain } from "@/service/audit/audit-log";
import { AuthService } from "@/service/auth/auth-service";
import {
  generateTotpCode,
  generateTotpSecret,
  hashSecret,
  hashToken
} from "@/service/auth/crypto-auth";
import { issuePlatformSupportGrant, isPlatformGrantValid } from "@/service/auth/platform-access";
import { executeIdempotent, InMemoryIdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const PROP_A1 = PHASE2_SEED.properties[0]!.id;

describe("Auth, Audit Log, Idempotency ve Optimistic Locking", () => {
  it("TOTP MFA ve kurtarma kodu ile giriş, oturum listeleme ve uzaktan çıkış çalışır", () => {
    const audit = new InMemoryAuditStore();
    const auth = new AuthService(audit);
    const secret = generateTotpSecret();
    const userId = PHASE2_SEED.users[0]!.id;

    auth.registerUser({
      id: userId,
      tenantId: TENANT_A,
      email: "ayse.demir@anadolu.test",
      fullName: "Ayşe Demir",
      passwordHash: hashSecret("GucluParola!2026"),
      pinHash: null,
      isActive: true,
      mfaEnabled: true,
      totpSecret: secret,
      failedLoginAttempts: 0,
      lockedUntil: null
    });
    const recoveryCodes = auth.setupRecoveryCodes(userId);
    const now = new Date("2026-12-27T12:00:00Z");
    const totp = generateTotpCode(secret, now.getTime());

    const { session } = auth.loginWithPassword({
      tenantId: TENANT_A,
      email: "ayse.demir@anadolu.test",
      password: "GucluParola!2026",
      propertyId: PROP_A1,
      totpCode: totp,
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
      now
    });

    expect(session.mfaVerified).toBe(true);
    expect(auth.listSessions(TENANT_A, userId)).toHaveLength(1);

    // Kurtarma kodu ile ikinci oturum
    const { session: s2 } = auth.loginWithPassword({
      tenantId: TENANT_A,
      email: "ayse.demir@anadolu.test",
      password: "GucluParola!2026",
      propertyId: PROP_A1,
      recoveryCode: recoveryCodes[0],
      ipAddress: "127.0.0.2",
      userAgent: "vitest",
      now
    });
    expect(auth.listSessions(TENANT_A, userId)).toHaveLength(2);

    // Uzaktan çıkış
    auth.revokeSession(TENANT_A, s2.id, userId, "127.0.0.1", "vitest", now);
    expect(
      auth.listSessions(TENANT_A, userId).find((s) => s.id === s2.id)?.revokedAt
    ).not.toBeNull();

    // Audit zinciri geçerli olmalı
    const logs = audit.listByTenant(TENANT_A);
    expect(logs.length).toBeGreaterThanOrEqual(3);
    expect(verifyAuditChain(logs)).toEqual({ valid: true });
  });

  it("yalnızca kayıtlı vardiya cihazında PIN ile hızlı kullanıcı değişimi yapılabilir", () => {
    const audit = new InMemoryAuditStore();
    const auth = new AuthService(audit);
    const userId = PHASE2_SEED.users[1]!.id;
    const deviceId = PHASE2_SEED.shiftDevices[0]!.id;

    auth.registerUser({
      id: userId,
      tenantId: TENANT_A,
      email: "mehmet.kaya@anadolu.test",
      fullName: "Mehmet Kaya",
      passwordHash: hashSecret("Parola123!"),
      pinHash: hashSecret("4829"),
      isActive: true,
      mfaEnabled: false,
      totpSecret: null,
      failedLoginAttempts: 0,
      lockedUntil: null
    });
    auth.registerShiftDevice({
      id: deviceId,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      deviceName: "Resepsiyon Terminal-1",
      deviceTokenHash: hashToken("device-secret-1"),
      isActive: true
    });

    const switched = auth.switchUserByPin(
      TENANT_A,
      { deviceId, deviceToken: "device-secret-1", userId, pin: "4829" },
      "127.0.0.1",
      "kiosk"
    );
    expect(switched.session.userId).toBe(userId);

    expect(() =>
      auth.switchUserByPin(
        TENANT_A,
        { deviceId, deviceToken: "wrong-device-token", userId, pin: "4829" },
        "127.0.0.1",
        "kiosk"
      )
    ).toThrow();
  });

  it("audit zinciri kurcalanırsa verifyAuditChain hatayı yakalar", () => {
    const audit = new InMemoryAuditStore();
    audit.append("a1", {
      tenantId: TENANT_A,
      actorType: "SYSTEM",
      action: "test.one",
      resourceType: "test",
      resourceId: "1",
      ipAddress: "127.0.0.1",
      userAgent: "vitest"
    });
    audit.append("a2", {
      tenantId: TENANT_A,
      actorType: "SYSTEM",
      action: "test.two",
      resourceType: "test",
      resourceId: "2",
      ipAddress: "127.0.0.1",
      userAgent: "vitest"
    });
    const logs = [...audit.listByTenant(TENANT_A)];
    expect(verifyAuditChain(logs).valid).toBe(true);

    // Kurcalama simülasyonu
    const tampered = [{ ...logs[0]!, action: "tampered.action" }, logs[1]!];
    expect(verifyAuditChain(tampered)).toEqual({ valid: false, brokenAtId: "a1" });
  });

  it("idempotency aynı anahtar+gövdeyi tekrar oynatır, farklı gövdede 409 fırlatır", async () => {
    const store = new InMemoryIdempotencyStore();
    let execCount = 0;
    const first = await executeIdempotent(
      store,
      { tenantId: TENANT_A, idempotencyKey: "key-1", requestBody: { amount: 100 } },
      async () => {
        execCount += 1;
        return { status: 201, body: { id: "folio-1" } };
      }
    );
    const second = await executeIdempotent(
      store,
      { tenantId: TENANT_A, idempotencyKey: "key-1", requestBody: { amount: 100 } },
      async () => {
        execCount += 1;
        return { status: 201, body: { id: "folio-2" } };
      }
    );
    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.body).toEqual({ id: "folio-1" });
    expect(execCount).toBe(1);

    await expect(
      executeIdempotent(
        store,
        { tenantId: TENANT_A, idempotencyKey: "key-1", requestBody: { amount: 200 } },
        async () => ({ status: 201, body: {} })
      )
    ).rejects.toThrow();
  });

  it("optimistic locking sürüm çakışmasında hata fırlatır ve platform erişimi gerekçe+süre ister", () => {
    expect(() => assertExpectedVersion("property_settings", { id: "p1", version: 3 }, 2)).toThrow();

    const audit = new InMemoryAuditStore();
    const now = new Date("2026-12-27T12:00:00Z");
    const grant = issuePlatformSupportGrant(
      "g-1",
      {
        platformAdminId: "pa-1",
        targetTenantId: TENANT_A,
        targetPropertyId: PROP_A1,
        reason: "Müşteri talebi #4521 gece denetimi incelemesi",
        durationMinutes: 30
      },
      audit,
      "10.0.0.1",
      "admin-panel",
      now
    );
    expect(isPlatformGrantValid(grant, new Date("2026-12-27T12:15:00Z"))).toBe(true);
    expect(isPlatformGrantValid(grant, new Date("2026-12-27T12:31:00Z"))).toBe(false);
  });
});
