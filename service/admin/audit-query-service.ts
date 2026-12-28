import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";
import type { AuditLogEntry, InMemoryAuditStore } from "@/service/audit/audit-log";

export interface AuditQueryFilter {
  readonly search?: string;
  readonly action?: string;
  readonly actorType?: AuditLogEntry["actorType"];
  readonly resourceType?: string;
  readonly fromDate?: Date;
  readonly toDate?: Date;
}

export interface AuditFieldDiff {
  readonly field: string;
  readonly beforeValue: unknown;
  readonly afterValue: unknown;
}

export function diffAuditStates(
  beforeState: unknown,
  afterState: unknown
): readonly AuditFieldDiff[] {
  const beforeObj = (beforeState && typeof beforeState === "object" ? beforeState : {}) as Record<
    string,
    unknown
  >;
  const afterObj = (afterState && typeof afterState === "object" ? afterState : {}) as Record<
    string,
    unknown
  >;
  const keys = Array.from(new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)])).sort();

  return keys
    .filter((key) => JSON.stringify(beforeObj[key]) !== JSON.stringify(afterObj[key]))
    .map((key) => ({
      field: key,
      beforeValue: beforeObj[key] ?? null,
      afterValue: afterObj[key] ?? null
    }));
}

export function queryAuditLogs(
  subject: AuthSubject,
  tenantId: UUID,
  store: InMemoryAuditStore,
  filter: AuditQueryFilter = {}
): readonly AuditLogEntry[] {
  assertCan(subject, PERMISSIONS.AUDIT_LOG_READ, { tenantId });

  const entries = store.listByTenant(tenantId);
  const q = filter.search?.trim().toLowerCase() ?? "";

  return entries.filter((entry) => {
    if (filter.action && entry.action !== filter.action) return false;
    if (filter.actorType && entry.actorType !== filter.actorType) return false;
    if (filter.resourceType && entry.resourceType !== filter.resourceType) return false;
    if (filter.fromDate && entry.createdAt < filter.fromDate) return false;
    if (filter.toDate && entry.createdAt > filter.toDate) return false;
    if (q) {
      const haystack =
        `${entry.action} ${entry.resourceType} ${entry.resourceId} ${entry.reason ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function exportAuditLogsCsv(
  subject: AuthSubject,
  tenantId: UUID,
  store: InMemoryAuditStore,
  filter: AuditQueryFilter = {}
): string {
  const rows = queryAuditLogs(subject, tenantId, store, filter);
  const header =
    "id,createdAt,actorType,actorUserId,action,resourceType,resourceId,reason,entryHash";
  const lines = rows.map((r) =>
    [
      r.id,
      r.createdAt.toISOString(),
      r.actorType,
      r.actorUserId ?? "",
      r.action,
      r.resourceType,
      r.resourceId,
      (r.reason ?? "").replace(/"/g, '""'),
      r.entryHash
    ]
      .map((cell) => `"${cell}"`)
      .join(",")
  );
  return [header, ...lines].join("\n");
}
