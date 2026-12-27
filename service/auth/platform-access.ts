import type { PlatformAccessGrantRequest } from "@/domain/auth/types";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";

export interface PlatformGrantRecord {
  readonly id: UUID;
  readonly platformAdminId: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly reason: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
}

/**
 * Platform yöneticisi ayrı yetki alanındadır.
 * Otel verisine erişim yalnızca gerekçeli, süreli (max 120 dk) ve audit log'lu olabilir.
 */
export function issuePlatformSupportGrant(
  grantId: UUID,
  req: PlatformAccessGrantRequest,
  auditStore: InMemoryAuditStore,
  ipAddress: string,
  userAgent: string,
  now = new Date()
): PlatformGrantRecord {
  if (!req.reason || req.reason.trim().length < 10) {
    throw new Error("Platform destek erişimi için en az 10 karakterlik gerekçe zorunludur.");
  }
  if (req.durationMinutes <= 0 || req.durationMinutes > 120) {
    throw new Error("Platform destek erişim süresi 1 ile 120 dakika arasında olmalıdır.");
  }

  const expiresAt = new Date(now.getTime() + req.durationMinutes * 60_000);
  const grant: PlatformGrantRecord = {
    id: grantId,
    platformAdminId: req.platformAdminId,
    tenantId: req.targetTenantId,
    propertyId: req.targetPropertyId,
    reason: req.reason.trim(),
    expiresAt,
    revokedAt: null
  };

  auditStore.append(crypto.randomUUID(), {
    tenantId: req.targetTenantId,
    propertyId: req.targetPropertyId,
    actorUserId: req.platformAdminId,
    actorType: "PLATFORM_ADMIN",
    action: "platform.support_access.granted",
    resourceType: "platform_access_grant",
    resourceId: grant.id,
    reason: grant.reason,
    ipAddress,
    userAgent,
    afterState: { expiresAt: expiresAt.toISOString(), durationMinutes: req.durationMinutes },
    createdAt: now
  });

  return grant;
}

export function isPlatformGrantValid(grant: PlatformGrantRecord, now = new Date()): boolean {
  return grant.revokedAt === null && grant.expiresAt > now;
}
