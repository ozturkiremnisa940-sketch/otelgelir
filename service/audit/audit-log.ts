import type { UUID } from "@/domain/shared/types";
import { sha256Hex } from "@/service/shared/sha256";

export interface AuditLogInput {
  readonly tenantId: UUID;
  readonly propertyId?: UUID | null;
  readonly actorUserId?: UUID | null;
  readonly actorId?: UUID | null;
  readonly actorType?: "USER" | "PLATFORM_ADMIN" | "SYSTEM";
  readonly action: string;
  readonly resourceType?: string;
  readonly resourceId?: string;
  readonly entityType?: string;
  readonly entityId?: string;
  readonly reason?: string | null;
  readonly ipAddress?: string;
  readonly userAgent?: string;
  readonly beforeState?: unknown;
  readonly afterState?: unknown;
  readonly before?: unknown;
  readonly after?: unknown;
  readonly beforeJson?: unknown;
  readonly afterJson?: unknown;
  readonly metadata?: unknown;
  readonly createdAt?: Date;
}

export interface AuditLogEntry extends AuditLogInput {
  readonly id: UUID;
  readonly actorType: "USER" | "PLATFORM_ADMIN" | "SYSTEM";
  readonly resourceType: string;
  readonly resourceId: string;
  readonly prevHash: string;
  readonly entryHash: string;
  readonly createdAt: Date;
}

export const GENESIS_AUDIT_HASH = "0".repeat(64);

function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalize(v)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(",")}}`;
}

export function computeAuditEntryHash(
  prevHash: string,
  entry: Omit<AuditLogEntry, "entryHash" | "prevHash">
): string {
  const payload = canonicalize({
    id: entry.id,
    tenantId: entry.tenantId,
    propertyId: entry.propertyId ?? null,
    actorUserId: entry.actorUserId ?? entry.actorId ?? null,
    actorType: entry.actorType ?? "USER",
    action: entry.action,
    resourceType: entry.resourceType ?? entry.entityType ?? "unknown",
    resourceId: entry.resourceId ?? entry.entityId ?? "",
    reason: entry.reason ?? null,
    ipAddress: entry.ipAddress ?? "127.0.0.1",
    userAgent: entry.userAgent ?? "system",
    beforeState: entry.beforeState ?? null,
    afterState: entry.afterState ?? null,
    createdAt: entry.createdAt.toISOString(),
    prevHash
  });
  return sha256Hex(payload);
}

/**
 * Denetim izi zincirinin kurcalanıp kurcalanmadığını doğrular.
 */
export function verifyAuditChain(entries: readonly AuditLogEntry[]): {
  valid: boolean;
  brokenAtId?: UUID;
} {
  let expectedPrev = GENESIS_AUDIT_HASH;
  for (const entry of entries) {
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, brokenAtId: entry.id };
    }
    const recalculated = computeAuditEntryHash(entry.prevHash, entry);
    if (recalculated !== entry.entryHash) {
      return { valid: false, brokenAtId: entry.id };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true };
}

/**
 * Bellek içi veya test amaçlı yalnızca-ekleme audit deposu.
 */
export class InMemoryAuditStore {
  private readonly logsByTenant = new Map<UUID, AuditLogEntry[]>();

  append(input: AuditLogInput): AuditLogEntry;
  append(id: UUID, input: AuditLogInput): AuditLogEntry;
  append(idOrInput: UUID | AuditLogInput, maybeInput?: AuditLogInput): AuditLogEntry {
    const id = typeof idOrInput === "string" ? idOrInput : crypto.randomUUID();
    const input = (typeof idOrInput === "string" ? maybeInput : idOrInput)!;
    const list = this.logsByTenant.get(input.tenantId) ?? [];
    const prevHash = list.length > 0 ? list[list.length - 1]!.entryHash : GENESIS_AUDIT_HASH;
    const createdAt = input.createdAt ?? new Date();
    const base = {
      ...input,
      actorUserId: input.actorUserId ?? input.actorId ?? null,
      actorType: input.actorType ?? ("USER" as const),
      resourceType: input.resourceType ?? input.entityType ?? "unknown",
      resourceId: input.resourceId ?? input.entityId ?? "",
      ipAddress: input.ipAddress ?? "127.0.0.1",
      userAgent: input.userAgent ?? "system",
      id,
      createdAt,
      prevHash
    };
    const entryHash = computeAuditEntryHash(prevHash, base);
    const entry: AuditLogEntry = { ...base, entryHash };
    list.push(entry);
    this.logsByTenant.set(input.tenantId, list);
    return entry;
  }

  listByTenant(tenantId: UUID): readonly AuditLogEntry[] {
    return [...(this.logsByTenant.get(tenantId) ?? [])];
  }

  listForTenant(tenantId: UUID): readonly AuditLogEntry[] {
    return this.listByTenant(tenantId);
  }

  getAll(): readonly AuditLogEntry[] {
    return Array.from(this.logsByTenant.values()).flat();
  }

  verifyChain(tenantId?: UUID): { valid: boolean; brokenAtId?: UUID } {
    if (tenantId) {
      return verifyAuditChain(this.listByTenant(tenantId));
    }
    for (const entries of this.logsByTenant.values()) {
      const res = verifyAuditChain(entries);
      if (!res.valid) return res;
    }
    return { valid: true };
  }
}
