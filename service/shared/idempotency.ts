import { createHash } from "node:crypto";
import type { UUID } from "@/domain/shared/types";

export interface IdempotencyRecord<T = unknown> {
  readonly tenantId: UUID;
  readonly idempotencyKey: string;
  readonly requestHash: string;
  readonly responseStatus: number;
  readonly responseBody: T;
  readonly expiresAt: Date;
}

export interface IdempotencyStore {
  find(tenantId: UUID, key: string): Promise<IdempotencyRecord | null>;
  save(record: IdempotencyRecord): Promise<void>;
}

export function hashRequestBody(body: unknown): string {
  return createHash("sha256").update(JSON.stringify(body ?? null)).digest("hex");
}

/**
 * Kritik yazma uç noktaları için ortak idempotency ara katmanı.
 * Aynı anahtar + aynı gövde -> önceki yanıtı döndürür.
 * Aynı anahtar + farklı gövde -> 409 Conflict fırlatır.
 */
export async function executeIdempotent<T>(
  store: IdempotencyStore,
  params: {
    readonly tenantId: UUID;
    readonly idempotencyKey: string;
    readonly requestBody: unknown;
    readonly ttlMs?: number;
  },
  handler: () => Promise<{ status: number; body: T }>
): Promise<{ status: number; body: T; replayed: boolean }> {
  const reqHash = hashRequestBody(params.requestBody);
  const existing = await store.find(params.tenantId, params.idempotencyKey);

  if (existing && existing.expiresAt > new Date()) {
    if (existing.requestHash !== reqHash) {
      const err = new Error("Idempotency anahtarı farklı bir istek gövdesiyle yeniden kullanıldı.");
      Object.assign(err, { statusCode: 409, code: "IDEMPOTENCY_CONFLICT" });
      throw err;
    }
    return {
      status: existing.responseStatus,
      body: existing.responseBody as T,
      replayed: true
    };
  }

  const result = await handler();
  const expiresAt = new Date(Date.now() + (params.ttlMs ?? 24 * 60 * 60 * 1000));
  await store.save({
    tenantId: params.tenantId,
    idempotencyKey: params.idempotencyKey,
    requestHash: reqHash,
    responseStatus: result.status,
    responseBody: result.body,
    expiresAt
  });

  return { ...result, replayed: false };
}

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly records = new Map<string, IdempotencyRecord>();

  private key(tenantId: UUID, idempotencyKey: string): string {
    return `${tenantId}::${idempotencyKey}`;
  }

  async find(tenantId: UUID, idempotencyKey: string): Promise<IdempotencyRecord | null> {
    return this.records.get(this.key(tenantId, idempotencyKey)) ?? null;
  }

  async save(record: IdempotencyRecord): Promise<void> {
    this.records.set(this.key(record.tenantId, record.idempotencyKey), record);
  }
}
