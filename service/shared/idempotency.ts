import type { UUID } from "@/domain/shared/types";
import { sha256Hex } from "@/service/shared/sha256";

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
  return sha256Hex(JSON.stringify(body ?? null));
}

export interface IdempotencyParams {
  readonly tenantId: UUID;
  readonly idempotencyKey?: string;
  readonly key?: string;
  readonly operation?: string;
  readonly action?: string;
  readonly route?: string;
  readonly propertyId?: UUID;
  readonly actorId?: UUID;
  readonly payload?: unknown;
  readonly requestBody?: unknown;
  readonly ttlMs?: number;
}

/**
 * Kritik yazma uç noktaları için ortak idempotency ara katmanı.
 * Aynı anahtar + aynı gövde -> önceki yanıtı döndürür.
 * Aynı anahtar + farklı gövde -> 409 Conflict fırlatır.
 */
export function executeIdempotent<T>(
  store: IdempotencyStore,
  params: {
    readonly tenantId: UUID;
    readonly idempotencyKey: string;
    readonly requestBody: unknown;
    readonly ttlMs?: number;
  },
  handler: () => Promise<{ status: number; body: T }>
): Promise<{ status: number; body: T; replayed: boolean }>;
export function executeIdempotent<T>(
  store: IdempotencyStore,
  params: IdempotencyParams,
  handler: () => Promise<T>
): Promise<T>;
export function executeIdempotent<T>(
  store: IdempotencyStore,
  params: IdempotencyParams,
  handler: () => T
): T;
export function executeIdempotent<T>(
  store: IdempotencyStore,
  tenantId: UUID,
  operation: string,
  idempotencyKey: string,
  payload: unknown,
  handler: () => Promise<T>
): Promise<T>;
export function executeIdempotent<T>(
  store: IdempotencyStore,
  tenantId: UUID,
  operation: string,
  idempotencyKey: string,
  payload: unknown,
  handler: () => T
): T;
export function executeIdempotent<T>(
  store: IdempotencyStore,
  paramsOrTenantId: IdempotencyParams | UUID,
  handlerOrOperation: (() => T | Promise<T>) | string,
  maybeKey?: string,
  maybePayload?: unknown,
  maybeHandler?: () => T | Promise<T>
): T | Promise<T> | Promise<{ status: number; body: T; replayed: boolean }> {
  const isPositional = typeof paramsOrTenantId === "string";
  const params: IdempotencyParams = isPositional
    ? {
        tenantId: paramsOrTenantId,
        operation: handlerOrOperation as string,
        idempotencyKey: maybeKey ?? "",
        payload: maybePayload
      }
    : paramsOrTenantId;
  const handler = (isPositional ? maybeHandler : handlerOrOperation) as () => T | Promise<T>;

  const rawKey = params.idempotencyKey ?? params.key ?? "";
  const op = params.operation ?? params.action ?? params.route;
  const effectiveKey = op ? `${op}::${rawKey}` : rawKey;
  const bodyForHash = "requestBody" in params ? params.requestBody : (params.payload ?? null);
  const isRawEnvelopeMode = !isPositional && "requestBody" in params && !op && !params.key;
  const reqHash = hashRequestBody(bodyForHash);

  const memStore = store instanceof InMemoryIdempotencyStore ? store : null;
  if (memStore) {
    const existing = memStore.findSync(params.tenantId, effectiveKey);
    if (existing && existing.expiresAt > new Date()) {
      if (existing.requestHash !== reqHash) {
        const err = new Error(
          "Idempotency anahtarı farklı bir istek gövdesiyle yeniden kullanıldı."
        );
        Object.assign(err, { statusCode: 409, code: "IDEMPOTENCY_CONFLICT" });
        if (isRawEnvelopeMode) {
          return Promise.reject(err) as unknown as Promise<T>;
        }
        throw err;
      }
      if (isRawEnvelopeMode) {
        return Promise.resolve({
          status: existing.responseStatus,
          body: existing.responseBody as T,
          replayed: true
        }) as unknown as Promise<T>;
      }
      return existing.responseBody as T;
    }

    const result = handler();
    if (result instanceof Promise) {
      return result.then((resolved) => {
        const expiresAt = new Date(Date.now() + (params.ttlMs ?? 24 * 60 * 60 * 1000));
        if (isRawEnvelopeMode) {
          const env = resolved as unknown as { status: number; body: T };
          memStore.saveSync({
            tenantId: params.tenantId,
            idempotencyKey: effectiveKey,
            requestHash: reqHash,
            responseStatus: env.status,
            responseBody: env.body,
            expiresAt
          });
          return { ...env, replayed: false } as unknown as T;
        }
        memStore.saveSync({
          tenantId: params.tenantId,
          idempotencyKey: effectiveKey,
          requestHash: reqHash,
          responseStatus: 200,
          responseBody: resolved,
          expiresAt
        });
        return resolved;
      }) as Promise<T>;
    }

    const expiresAt = new Date(Date.now() + (params.ttlMs ?? 24 * 60 * 60 * 1000));
    memStore.saveSync({
      tenantId: params.tenantId,
      idempotencyKey: effectiveKey,
      requestHash: reqHash,
      responseStatus: 200,
      responseBody: result,
      expiresAt
    });
    return result;
  }

  return (async () => {
    const existing = await store.find(params.tenantId, effectiveKey);
    if (existing && existing.expiresAt > new Date()) {
      if (existing.requestHash !== reqHash) {
        const err = new Error(
          "Idempotency anahtarı farklı bir istek gövdesiyle yeniden kullanıldı."
        );
        Object.assign(err, { statusCode: 409, code: "IDEMPOTENCY_CONFLICT" });
        throw err;
      }
      if (isRawEnvelopeMode) {
        return {
          status: existing.responseStatus,
          body: existing.responseBody as T,
          replayed: true
        };
      }
      return existing.responseBody as T;
    }

    const resolved = await handler();
    const expiresAt = new Date(Date.now() + (params.ttlMs ?? 24 * 60 * 60 * 1000));
    if (isRawEnvelopeMode) {
      const env = resolved as unknown as { status: number; body: T };
      await store.save({
        tenantId: params.tenantId,
        idempotencyKey: effectiveKey,
        requestHash: reqHash,
        responseStatus: env.status,
        responseBody: env.body,
        expiresAt
      });
      return { ...env, replayed: false };
    }
    await store.save({
      tenantId: params.tenantId,
      idempotencyKey: effectiveKey,
      requestHash: reqHash,
      responseStatus: 200,
      responseBody: resolved,
      expiresAt
    });
    return resolved;
  })() as Promise<T>;
}

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly records = new Map<string, IdempotencyRecord>();

  private key(tenantId: UUID, idempotencyKey: string): string {
    return `${tenantId}::${idempotencyKey}`;
  }

  findSync(tenantId: UUID, idempotencyKey: string): IdempotencyRecord | null {
    return this.records.get(this.key(tenantId, idempotencyKey)) ?? null;
  }

  saveSync(record: IdempotencyRecord): void {
    this.records.set(this.key(record.tenantId, record.idempotencyKey), record);
  }

  async find(tenantId: UUID, idempotencyKey: string): Promise<IdempotencyRecord | null> {
    return this.findSync(tenantId, idempotencyKey);
  }

  async save(record: IdempotencyRecord): Promise<void> {
    this.saveSync(record);
  }
}
