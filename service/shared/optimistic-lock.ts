import { createOptimisticLockError, type UUID } from "@/domain/shared/types";

export interface VersionedEntity {
  readonly id: UUID;
  readonly version: number;
}

/**
 * Optimistic locking yardımcısı: beklenen sürüm uyuşmazsa `OptimisticLockError` fırlatır.
 */
export function assertExpectedVersion(
  entityName: string,
  entity: VersionedEntity,
  expectedVersion: number
): void {
  if (entity.version !== expectedVersion) {
    throw createOptimisticLockError(entityName, entity.id, expectedVersion);
  }
}

export interface OutboxEventInput {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId?: UUID | null;
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: UUID;
  readonly payload: Record<string, unknown>;
}
