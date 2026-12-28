import { sql } from "drizzle-orm";
import type { RequestContext, UUID } from "@/domain/shared/types";
import type { createDb } from "@/service/db/client";

export type AppDb = ReturnType<typeof createDb>;

export interface SessionLookupResult {
  readonly sessionId: UUID;
  readonly userId: UUID;
  readonly tenantId: UUID;
  readonly activePropertyId: UUID;
  readonly mfaVerified: boolean;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
}

export interface MembershipLookupResult {
  readonly roleId: UUID;
  readonly roleCode: string;
  readonly departmentId: UUID | null;
  readonly isActive: boolean;
  readonly mfaRequired: boolean;
}

export interface ContextResolverStore {
  findSessionByTokenHash(tokenHash: string): Promise<SessionLookupResult | null>;
  findMembership(
    tenantId: UUID,
    userId: UUID,
    propertyId: UUID
  ): Promise<MembershipLookupResult | null>;
}

/**
 * Her istekte bağlam çözümleyici: oturum -> üyelik -> aktif tesis.
 * İstemciden (header, body, query) gelen `tenant_id` değerine asla güvenmez;
 * kiracı kimliği yalnızca doğrulanmış sunucu oturumundan çözülür.
 */
export async function resolveRequestContext(
  store: ContextResolverStore,
  params: {
    readonly sessionTokenHash: string;
    readonly requestId: UUID;
    readonly ipAddress: string;
    readonly userAgent: string;
    readonly shiftId?: UUID | null;
    readonly now?: Date;
  }
): Promise<RequestContext> {
  const now = params.now ?? new Date();
  const session = await store.findSessionByTokenHash(params.sessionTokenHash);

  if (!session || session.revokedAt !== null || session.expiresAt <= now) {
    const err = new Error("Geçersiz veya süresi dolmuş oturum.");
    Object.assign(err, { statusCode: 401, code: "UNAUTHORIZED" });
    throw err;
  }

  const membership = await store.findMembership(
    session.tenantId,
    session.userId,
    session.activePropertyId
  );

  if (!membership || !membership.isActive) {
    const err = new Error("Aktif tesis için geçerli üyelik bulunamadı.");
    Object.assign(err, { statusCode: 403, code: "MEMBERSHIP_INACTIVE" });
    throw err;
  }

  if (membership.mfaRequired && !session.mfaVerified) {
    const err = new Error("Bu rol için TOTP MFA doğrulaması zorunludur.");
    Object.assign(err, { statusCode: 403, code: "MFA_REQUIRED" });
    throw err;
  }

  return {
    requestId: params.requestId,
    userId: session.userId,
    tenantId: session.tenantId,
    propertyId: session.activePropertyId,
    roleId: membership.roleId,
    roleCode: membership.roleCode,
    departmentId: membership.departmentId,
    shiftId: params.shiftId ?? null,
    sessionId: session.sessionId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent
  };
}

/**
 * Transaction içinde PostgreSQL RLS oturum değişkenlerini (`app.tenant_id`, `app.property_id`)
 * `SET LOCAL` ile ayarlar; böylece bağlantı havuzunda kiracı sızıntısı olmaz.
 */
export async function withTenantTx<T>(
  db: AppDb,
  tenantId: UUID,
  propertyId: UUID | null,
  fn: (tx: Parameters<Parameters<AppDb["transaction"]>[0]>[0]) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.tenant_id', ${tenantId}, true)`);
    await tx.execute(sql`SELECT set_config('app.property_id', ${propertyId ?? ""}, true)`);
    return fn(tx);
  });
}

/**
 * Cache anahtarları, dosya yolları ve arka plan işleri için kiracı kapsamlı yardımcı fonksiyonlar.
 */
export function buildTenantCacheKey(tenantId: UUID, propertyId: UUID | null, key: string): string {
  const scope = propertyId ? `${tenantId}:${propertyId}` : `${tenantId}:global`;
  return `otel:${scope}:${key}`;
}

export function buildTenantStoragePath(
  tenantId: UUID,
  propertyId: UUID,
  relativePath: string
): string {
  const sanitized = relativePath.replace(/\.\./g, "").replace(/^\/+/, "");
  return `tenants/${tenantId}/properties/${propertyId}/${sanitized}`;
}

export interface TenantJobPayload<T> {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly jobName: string;
  readonly data: T;
}

export function createTenantJob<T>(
  ctx: Pick<RequestContext, "tenantId" | "propertyId">,
  jobName: string,
  data: T
): TenantJobPayload<T> {
  return {
    tenantId: ctx.tenantId,
    propertyId: ctx.propertyId,
    jobName,
    data
  };
}
