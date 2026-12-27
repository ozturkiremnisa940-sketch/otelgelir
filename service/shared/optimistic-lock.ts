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
): void;
export function assertExpectedVersion(
  actualVersion: number,
  expectedVersion: number,
  entityName?: string,
  entityId?: string
): void;
export function assertExpectedVersion(
  entityNameOrActual: string | number,
  entityOrExpected: VersionedEntity | number,
  expectedOrEntityName?: number | string,
  entityId?: string
): void {
  if (typeof entityNameOrActual === "number") {
    const actualVersion = entityNameOrActual;
    const expectedVersion = entityOrExpected as number;
    const entityName = (expectedOrEntityName as string | undefined) ?? "entity";
    if (actualVersion !== expectedVersion) {
      throw createOptimisticLockError(entityName, entityId ?? "unknown", expectedVersion);
    }
    return;
  }

  const entityName = entityNameOrActual;
  const entity = entityOrExpected as VersionedEntity;
  const expectedVersion = expectedOrEntityName as number;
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
