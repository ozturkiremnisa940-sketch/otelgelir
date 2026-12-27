import { createHash } from "node:crypto";
import type { UUID } from "@/domain/shared/types";

export interface AuditLogInput {
  readonly tenantId: UUID;
  readonly propertyId?: UUID | null;
  readonly actorUserId?: UUID | null;
  readonly actorType: "USER" | "PLATFORM_ADMIN" | "SYSTEM";
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly reason?: string | null;
  readonly ipAddress: string;
  readonly userAgent: string;
  readonly beforeState?: unknown;
  readonly afterState?: unknown;
  readonly createdAt?: Date;
}

export interface AuditLogEntry extends AuditLogInput {
  readonly id: UUID;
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

export function computeAuditEntryHash(prevHash: string, entry: Omit<AuditLogEntry, "entryHash" | "prevHash">): string {
  const payload = canonicalize({
    id: entry.id,
    tenantId: entry.tenantId,
    propertyId: entry.propertyId ?? null,
    actorUserId: entry.actorUserId ?? null,
    actorType: entry.actorType,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    reason: entry.reason ?? null,
    ipAddress: entry.ipAddress,
    userAgent: entry.userAgent,
    beforeState: entry.beforeState ?? null,
    afterState: entry.afterState ?? null,
    createdAt: entry.createdAt.toISOString(),
    prevHash
  });
  return createHash("sha256").update(payload).digest("hex");
}

/**
 * Denetim izi zincirinin kurcalanıp kurcalanmadığını doğrular.
 */
export function verifyAuditChain(entries: readonly AuditLogEntry[]): { valid: boolean; brokenAtId?: UUID } {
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

  append(id: UUID, input: AuditLogInput): AuditLogEntry {
    const list = this.logsByTenant.get(input.tenantId) ?? [];
    const prevHash = list.length > 0 ? list[list.length - 1]!.entryHash : GENESIS_AUDIT_HASH;
    const createdAt = input.createdAt ?? new Date();
    const base = {
      ...input,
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
}
