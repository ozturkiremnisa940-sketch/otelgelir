export type { BusinessDate } from "./business-date";
export type { CurrencyCode, Money } from "./money";

export type UUID = string;

/**
 * Çok kiracılı tüm iş tablolarında bulunması gereken ortak alanlar.
 */
export interface TenantScopedRecord {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly createdAt: Date;
  readonly createdBy: UUID | null;
  readonly updatedAt: Date;
  readonly version: number;
}

/**
 * Tesise (otele) ait tüm tablolarda bulunması gereken ortak alanlar.
 */
export interface PropertyScopedRecord extends TenantScopedRecord {
  readonly propertyId: UUID;
}

export interface RequestContext {
  readonly requestId: UUID;
  readonly userId: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly roleId: UUID;
  readonly roleCode: string;
  readonly departmentId: UUID | null;
  readonly shiftId: UUID | null;
  readonly sessionId: UUID;
  readonly ipAddress: string;
  readonly userAgent: string;
  readonly isPlatformAdminSupport?: boolean;
  readonly supportGrantId?: UUID;
}

export interface OptimisticLockError extends Error {
  readonly code: "OPTIMISTIC_LOCK_CONFLICT";
  readonly entity: string;
  readonly entityId: UUID;
  readonly expectedVersion: number;
}

export function createOptimisticLockError(
  entity: string,
  entityId: UUID,
  expectedVersion: number
): OptimisticLockError {
  const err = new Error(
    `Sürüm çakışması: ${entity} (${entityId}) beklenen sürüm ${expectedVersion}`
  ) as OptimisticLockError;
  Object.assign(err, {
    name: "OptimisticLockError",
    code: "OPTIMISTIC_LOCK_CONFLICT",
    entity,
    entityId,
    expectedVersion
  });
  return err;
}
