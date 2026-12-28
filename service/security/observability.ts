import { randomUUID } from "node:crypto";
import type { AlertEvent, AlertRule, SloMeasurement } from "@/domain/security/types";
import { evaluateAlerts, evaluateSloCompliance } from "@/domain/security/security-rules";

export interface TraceSpan {
  readonly traceId: string;
  readonly spanId: string;
  readonly operationName: string;
  readonly tenantId: string;
  readonly startedAtUtc: string;
  readonly durationMs: number;
  readonly status: "OK" | "ERROR";
}

export interface TrackedError {
  readonly id: string;
  readonly traceId: string;
  readonly operationName: string;
  readonly message: string;
  readonly occurredAtUtc: string;
}

export const DEFAULT_ALERT_RULES: readonly AlertRule[] = [
  {
    id: "alert-api-p95",
    name: "Kritik API p95 Gecikme > 500 ms",
    metric: "API_P95_MS",
    threshold: 500,
    comparator: "GT",
    severity: "CRITICAL"
  },
  {
    id: "alert-availability",
    name: "Erişilebilirlik < %99,9",
    metric: "AVAILABILITY_PCT",
    threshold: 99.9,
    comparator: "LT",
    severity: "CRITICAL"
  },
  {
    id: "alert-backup-rpo",
    name: "Yedekleme RPO > 15 dk",
    metric: "BACKUP_RPO_MIN",
    threshold: 15,
    comparator: "GT",
    severity: "CRITICAL"
  }
];

/**
 * Yapılandırılmış metrik, trace span, hata takibi ve alarm değerlendiricisi.
 */
export class ObservabilityCollector {
  private readonly latenciesByGroup = new Map<string, number[]>();
  private readonly failuresByGroup = new Map<string, number>();
  private readonly traces: TraceSpan[] = [];
  private readonly errors: TrackedError[] = [];

  recordApiCall(params: {
    readonly endpointGroup: string;
    readonly durationMs: number;
    readonly failed?: boolean;
    readonly tenantId: string;
    readonly operationName: string;
    readonly nowUtc: string;
    readonly errorMessage?: string;
  }): TraceSpan {
    const list = this.latenciesByGroup.get(params.endpointGroup) ?? [];
    list.push(params.durationMs);
    this.latenciesByGroup.set(params.endpointGroup, list);

    if (params.failed) {
      this.failuresByGroup.set(
        params.endpointGroup,
        (this.failuresByGroup.get(params.endpointGroup) ?? 0) + 1
      );
    }

    const span: TraceSpan = {
      traceId: randomUUID(),
      spanId: randomUUID().slice(0, 16),
      operationName: params.operationName,
      tenantId: params.tenantId,
      startedAtUtc: params.nowUtc,
      durationMs: params.durationMs,
      status: params.failed ? "ERROR" : "OK"
    };
    this.traces.push(span);

    if (params.failed && params.errorMessage) {
      this.errors.push({
        id: randomUUID(),
        traceId: span.traceId,
        operationName: params.operationName,
        message: params.errorMessage,
        occurredAtUtc: params.nowUtc
      });
    }

    return span;
  }

  getSloSummary(endpointGroup: string): SloMeasurement {
    const latencies = this.latenciesByGroup.get(endpointGroup) ?? [];
    const failed = this.failuresByGroup.get(endpointGroup) ?? 0;
    return evaluateSloCompliance(endpointGroup, latencies, failed);
  }

  evaluateSystemAlerts(
    endpointGroup: string,
    currentRpoMinutes: number,
    nowUtc: string
  ): readonly AlertEvent[] {
    const slo = this.getSloSummary(endpointGroup);
    return evaluateAlerts(
      DEFAULT_ALERT_RULES,
      {
        API_P95_MS: slo.p95Ms,
        AVAILABILITY_PCT: slo.availabilityPct,
        BACKUP_RPO_MIN: currentRpoMinutes
      },
      nowUtc
    );
  }

  getRecentTraces(): readonly TraceSpan[] {
    return this.traces;
  }

  getTrackedErrors(): readonly TrackedError[] {
    return this.errors;
  }
}

/**
 * Yatay ölçekleme ve düşük gecikme için TTL destekli okuma önbelleği.
 */
export class TtlReadCache<T> {
  private readonly store = new Map<string, { value: T; expiresAtMs: number }>();

  set(key: string, value: T, ttlMs: number, nowMs = Date.now()): void {
    this.store.set(key, { value, expiresAtMs: nowMs + ttlMs });
  }

  get(key: string, nowMs = Date.now()): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (nowMs > entry.expiresAtMs) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  invalidatePrefix(prefix: string): number {
    let count = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        count++;
      }
    }
    return count;
  }
}
