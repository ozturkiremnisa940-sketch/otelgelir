import type { UserMembershipSummary } from "@/domain/admin/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";

export interface InviteUserInput {
  readonly userId: UUID;
  readonly email: string;
  readonly fullName: string;
  readonly propertyId: UUID;
  readonly propertyName: string;
  readonly roleCode: string;
  readonly departmentCode: string | null;
  readonly mfaEnabled?: boolean;
}

export class InMemoryUserManagementService {
  private readonly usersByTenant = new Map<UUID, UserMembershipSummary[]>();

  constructor(private readonly auditStore: InMemoryAuditStore) {}

  seed(users: readonly UserMembershipSummary[]): void {
    for (const user of users) {
      const list = this.usersByTenant.get(user.tenantId) ?? [];
      list.push(user);
      this.usersByTenant.set(user.tenantId, list);
    }
  }

  listUsers(subject: AuthSubject, tenantId: UUID): readonly UserMembershipSummary[] {
    assertCan(subject, PERMISSIONS.TENANT_USER_INVITE, { tenantId });
    return [...(this.usersByTenant.get(tenantId) ?? [])];
  }

  inviteUser(
    subject: AuthSubject,
    tenantId: UUID,
    input: InviteUserInput,
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): UserMembershipSummary {
    assertCan(subject, PERMISSIONS.TENANT_USER_INVITE, {
      tenantId,
      propertyId: input.propertyId
    });

    const normalizedEmail = input.email.trim().toLowerCase();
    if (!normalizedEmail.includes("@")) {
      throw new Error("Geçerli bir e-posta adresi giriniz.");
    }

    const list = this.usersByTenant.get(tenantId) ?? [];
    if (list.some((u) => u.email === normalizedEmail)) {
      throw new Error(`Bu kiracıda '${normalizedEmail}' e-postası zaten kayıtlı.`);
    }

    const created: UserMembershipSummary = {
      userId: input.userId,
      tenantId,
      email: normalizedEmail,
      fullName: input.fullName.trim(),
      isActive: true,
      mfaEnabled: input.mfaEnabled ?? false,
      propertyId: input.propertyId,
      propertyName: input.propertyName,
      roleCode: input.roleCode,
      departmentCode: input.departmentCode,
      invitedAt: now
    };

    list.push(created);
    this.usersByTenant.set(tenantId, list);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.user.invited",
      resourceType: "user",
      resourceId: created.userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: {
        email: created.email,
        roleCode: created.roleCode,
        propertyId: created.propertyId
      },
      createdAt: now
    });

    return created;
  }

  deactivateUser(
    subject: AuthSubject,
    tenantId: UUID,
    targetUserId: UUID,
    reason: string,
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): UserMembershipSummary {
    const list = this.usersByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((u) => u.userId === targetUserId);
    if (idx === -1) {
      throw new Error("Kullanıcı bulunamadı.");
    }

    const current = list[idx]!;
    assertCan(subject, PERMISSIONS.TENANT_USER_DEACTIVATE, {
      tenantId,
      propertyId: current.propertyId
    });

    if (subject.userId === targetUserId) {
      throw new Error("Kullanıcı kendi hesabını pasifleştiremez.");
    }

    const updated: UserMembershipSummary = { ...current, isActive: false };
    list[idx] = updated;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: current.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.user.deactivated",
      resourceType: "user",
      resourceId: targetUserId,
      reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { isActive: current.isActive },
      afterState: { isActive: false },
      createdAt: now
    });

    return updated;
  }

  assignPropertyRole(
    subject: AuthSubject,
    tenantId: UUID,
    targetUserId: UUID,
    assignment: {
      propertyId: UUID;
      propertyName: string;
      roleCode: string;
      departmentCode: string | null;
    },
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): UserMembershipSummary {
    assertCan(subject, PERMISSIONS.TENANT_ROLE_MANAGE, {
      tenantId,
      propertyId: assignment.propertyId
    });

    const list = this.usersByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((u) => u.userId === targetUserId);
    if (idx === -1) {
      throw new Error("Kullanıcı bulunamadı.");
    }

    const current = list[idx]!;
    const updated: UserMembershipSummary = {
      ...current,
      propertyId: assignment.propertyId,
      propertyName: assignment.propertyName,
      roleCode: assignment.roleCode,
      departmentCode: assignment.departmentCode
    };
    list[idx] = updated;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: assignment.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.user.role_assigned",
      resourceType: "membership",
      resourceId: targetUserId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: {
        propertyId: current.propertyId,
        roleCode: current.roleCode,
        departmentCode: current.departmentCode
      },
      afterState: {
        propertyId: updated.propertyId,
        roleCode: updated.roleCode,
        departmentCode: updated.departmentCode
      },
      createdAt: now
    });

    return updated;
  }
}
