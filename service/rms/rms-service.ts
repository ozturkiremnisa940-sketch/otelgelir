import { randomUUID } from "node:crypto";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import {
  assertNoPersonalDataInPricing,
  canEnableFullAutomation,
  computeSnapshotHash,
  createDefaultRmsRules,
  evaluatePriceRecommendation,
  validateCompetitorRateEntry
} from "@/domain/rms/rms-rules";
import type {
  CompetitorRateEntry,
  DailyInventorySnapshot,
  EventCalendarEntry,
  PriceRecommendation,
  RmsCostFloorConfig,
  RmsExperiment,
  RmsPricingRule,
  RmsPropertyGuardrails
} from "@/domain/rms/types";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export interface ApproveRecommendationOutcome {
  readonly outcome: "APPROVED" | "RECALCULATED";
  readonly recommendation: PriceRecommendation;
}

export class InMemoryRmsService {
  private readonly snapshots = new Map<string, DailyInventorySnapshot>();
  private readonly competitorRates: CompetitorRateEntry[] = [];
  private readonly events = new Map<UUID, EventCalendarEntry>();
  private readonly rules = new Map<string, RmsPricingRule[]>();
  private readonly guardrails = new Map<string, RmsPropertyGuardrails>();
  private readonly costFloors = new Map<string, RmsCostFloorConfig>();
  private readonly blackouts = new Set<string>();
  private readonly recommendations = new Map<UUID, PriceRecommendation>();
  private readonly experiments = new Map<UUID, RmsExperiment>();

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  private scopeKey(tenantId: UUID, propertyId: UUID): string {
    return `${tenantId}:${propertyId}`;
  }

  private snapshotKey(
    tenantId: UUID,
    propertyId: UUID,
    businessDate: BusinessDate,
    roomTypeCode: string
  ): string {
    return `${tenantId}:${propertyId}:${businessDate}:${roomTypeCode}`;
  }

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  private getRulesOrDefault(tenantId: UUID, propertyId: UUID): RmsPricingRule[] {
    const key = this.scopeKey(tenantId, propertyId);
    const existing = this.rules.get(key);
    if (existing) return existing;
    const defaults = createDefaultRmsRules(tenantId, propertyId);
    this.rules.set(key, defaults);
    return defaults;
  }

  private getGuardrailsOrDefault(tenantId: UUID, propertyId: UUID): RmsPropertyGuardrails {
    return (
      this.guardrails.get(this.scopeKey(tenantId, propertyId)) ?? {
        minRateMinor: 150_000,
        maxRateMinor: 1_200_000,
        stepIncrementMinor: 5_000,
        maxDailyChangeBps: 2000,
        roundingUnitMinor: 5_000,
        autoPublishAllowed: false,
        currency: "TRY"
      }
    );
  }

  private getCostFloorOrDefault(tenantId: UUID, propertyId: UUID): RmsCostFloorConfig {
    return (
      this.costFloors.get(this.scopeKey(tenantId, propertyId)) ?? {
        variableCostPerRoomMinor: 60_000,
        commissionBps: 1500,
        taxBps: 1000,
        minContributionMinor: 40_000,
        currency: "TRY"
      }
    );
  }

  recordDailySnapshot(
    subject: AuthSubject,
    input: Omit<DailyInventorySnapshot, "id" | "capturedAtUtc">
  ): DailyInventorySnapshot {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.RMS_DATA_READ, { propertyId: input.propertyId });

    const snapshot: DailyInventorySnapshot = {
      ...input,
      id: randomUUID(),
      capturedAtUtc: new Date()
    };
    this.snapshots.set(
      this.snapshotKey(input.tenantId, input.propertyId, input.businessDate, input.roomTypeCode),
      snapshot
    );
    return snapshot;
  }

  recordCompetitorRate(
    subject: AuthSubject,
    input: Omit<CompetitorRateEntry, "id" | "capturedAtUtc">
  ): CompetitorRateEntry {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.RMS_COMPETITOR_WRITE, { propertyId: input.propertyId });

    const entry: CompetitorRateEntry = {
      ...input,
      id: randomUUID(),
      capturedAtUtc: new Date()
    };
    validateCompetitorRateEntry(entry);
    this.competitorRates.push(entry);
    return entry;
  }

  addEventCalendarEntry(
    subject: AuthSubject,
    input: Omit<EventCalendarEntry, "id">
  ): EventCalendarEntry {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.RMS_RULE_MANAGE, { propertyId: input.propertyId });

    const entry: EventCalendarEntry = {
      ...input,
      id: randomUUID()
    };
    this.events.set(entry.id, entry);
    return entry;
  }

  setGuardrails(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    guardrails: RmsPropertyGuardrails
  ): RmsPropertyGuardrails {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.RMS_RULE_MANAGE, { propertyId });

    if (guardrails.autoPublishAllowed) {
      const exps = [...this.experiments.values()].filter(
        (e) => e.tenantId === tenantId && e.propertyId === propertyId
      );
      const check = canEnableFullAutomation(exps);
      if (!check.allowed) {
        throw new Error(check.reason);
      }
    }

    this.guardrails.set(this.scopeKey(tenantId, propertyId), guardrails);
    this.auditStore.append({
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      action: "RMS_GUARDRAILS_UPDATED",
      entityType: "RmsPropertyGuardrails",
      entityId: propertyId,
      after: {
        minRateMinor: guardrails.minRateMinor,
        maxRateMinor: guardrails.maxRateMinor,
        maxDailyChangeBps: guardrails.maxDailyChangeBps
      }
    });
    return guardrails;
  }

  setCostFloor(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    costFloor: RmsCostFloorConfig
  ): RmsCostFloorConfig {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.RMS_RULE_MANAGE, { propertyId });
    this.costFloors.set(this.scopeKey(tenantId, propertyId), costFloor);
    return costFloor;
  }

  upsertPricingRule(subject: AuthSubject, rule: RmsPricingRule): RmsPricingRule {
    this.assertScope(subject, rule.tenantId, rule.propertyId);
    assertCan(subject, PERMISSIONS.RMS_RULE_MANAGE, { propertyId: rule.propertyId });

    const existing = this.getRulesOrDefault(rule.tenantId, rule.propertyId).filter(
      (r) => r.code !== rule.code
    );
    existing.push(rule);
    this.rules.set(this.scopeKey(rule.tenantId, rule.propertyId), existing);
    return rule;
  }

  setManualBlackout(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    businessDate: BusinessDate,
    roomTypeCode: string,
    enabled: boolean
  ): void {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.RMS_RULE_MANAGE, { propertyId });
    const key = this.snapshotKey(tenantId, propertyId, businessDate, roomTypeCode);
    if (enabled) {
      this.blackouts.add(key);
    } else {
      this.blackouts.delete(key);
    }
  }

  generateRecommendation(
    subject: AuthSubject,
    params: {
      tenantId: UUID;
      propertyId: UUID;
      currentBusinessDate: BusinessDate;
      targetBusinessDate: BusinessDate;
      roomTypeCode: string;
      pricingContext?: Record<string, unknown>;
    }
  ): PriceRecommendation {
    this.assertScope(subject, params.tenantId, params.propertyId);
    assertCan(subject, PERMISSIONS.RMS_DATA_READ, { propertyId: params.propertyId });

    if (params.pricingContext) {
      assertNoPersonalDataInPricing(params.pricingContext);
    }

    const sKey = this.snapshotKey(
      params.tenantId,
      params.propertyId,
      params.targetBusinessDate,
      params.roomTypeCode
    );
    const snapshot = this.snapshots.get(sKey);
    if (!snapshot) {
      throw new Error("Hedef tarih ve oda tipi için envanter anlık görüntüsü bulunamadı");
    }

    const rules = this.getRulesOrDefault(params.tenantId, params.propertyId);
    const guardrails = this.getGuardrailsOrDefault(params.tenantId, params.propertyId);
    const costFloor = this.getCostFloorOrDefault(params.tenantId, params.propertyId);
    const isManualBlackout = this.blackouts.has(sKey);

    const evaluated = evaluatePriceRecommendation({
      snapshot,
      currentBusinessDate: params.currentBusinessDate,
      rules,
      guardrails,
      costFloor,
      isManualBlackout
    });

    const recommendation: PriceRecommendation = {
      id: randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      businessDate: params.targetBusinessDate,
      roomTypeCode: params.roomTypeCode,
      currentRateMinor: snapshot.currentRateMinor,
      recommendedRateMinor: evaluated.recommendedRateMinor,
      currency: snapshot.currency,
      snapshotHash: computeSnapshotHash(snapshot),
      status: "PROPOSED",
      explanation: evaluated.explanation,
      approvedByUserId: null,
      approvedAt: null,
      publishedAt: null,
      revertedByUserId: null,
      revertedAt: null,
      revertReason: null,
      createdAt: new Date(),
      version: 1
    };

    this.recommendations.set(recommendation.id, recommendation);
    this.auditStore.append({
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId: subject.userId,
      action: "RMS_RECOMMENDATION_GENERATED",
      entityType: "PriceRecommendation",
      entityId: recommendation.id,
      after: {
        businessDate: recommendation.businessDate,
        roomTypeCode: recommendation.roomTypeCode,
        recommendedRateMinor: recommendation.recommendedRateMinor,
        rule: recommendation.explanation.triggeredRuleCode
      }
    });

    return recommendation;
  }

  /**
   * İlk sürümde yetkili onayı olmadan fiyat gönderilmez.
   * Onay anında veri değiştiyse öneriyi yeniden hesaplatır ve taze onay ister.
   */
  async approveAndPublishRecommendation(
    subject: AuthSubject,
    params: {
      recommendationId: UUID;
      currentBusinessDate: BusinessDate;
      expectedVersion: number;
      idempotencyKey: string;
    }
  ): Promise<ApproveRecommendationOutcome> {
    const existing = this.recommendations.get(params.recommendationId);
    if (!existing) {
      throw new Error("Fiyat önerisi bulunamadı");
    }
    this.assertScope(subject, existing.tenantId, existing.propertyId);
    assertCan(subject, PERMISSIONS.RMS_PRICE_APPROVE, { propertyId: existing.propertyId });

    return executeIdempotent<ApproveRecommendationOutcome>(
      this.idempotencyStore,
      {
        tenantId: existing.tenantId,
        propertyId: existing.propertyId,
        operation: "rms.approve_recommendation",
        idempotencyKey: params.idempotencyKey,
        payload: {
          recommendationId: params.recommendationId,
          expectedVersion: params.expectedVersion
        }
      },
      async () => {
        const current = this.recommendations.get(params.recommendationId)!;
        assertExpectedVersion(current.version, params.expectedVersion);

        if (current.status !== "PROPOSED" && current.status !== "RECALCULATED") {
          throw new Error("Yalnızca bekleyen öneriler onaylanabilir");
        }

        const sKey = this.snapshotKey(
          current.tenantId,
          current.propertyId,
          current.businessDate,
          current.roomTypeCode
        );
        const latestSnapshot = this.snapshots.get(sKey);
        if (!latestSnapshot) {
          throw new Error("Güncel envanter anlık görüntüsü bulunamadı");
        }

        const latestHash = computeSnapshotHash(latestSnapshot);
        if (latestHash !== current.snapshotHash) {
          const evaluated = evaluatePriceRecommendation({
            snapshot: latestSnapshot,
            currentBusinessDate: params.currentBusinessDate,
            rules: this.getRulesOrDefault(current.tenantId, current.propertyId),
            guardrails: this.getGuardrailsOrDefault(current.tenantId, current.propertyId),
            costFloor: this.getCostFloorOrDefault(current.tenantId, current.propertyId),
            isManualBlackout: this.blackouts.has(sKey)
          });

          const recalculated: PriceRecommendation = {
            ...current,
            currentRateMinor: latestSnapshot.currentRateMinor,
            recommendedRateMinor: evaluated.recommendedRateMinor,
            snapshotHash: latestHash,
            status: "RECALCULATED",
            explanation: evaluated.explanation,
            version: current.version + 1
          };
          this.recommendations.set(recalculated.id, recalculated);
          this.auditStore.append({
            tenantId: current.tenantId,
            propertyId: current.propertyId,
            actorUserId: subject.userId,
            action: "RMS_RECOMMENDATION_RECALCULATED",
            entityType: "PriceRecommendation",
            entityId: recalculated.id,
            before: {
              recommendedRateMinor: current.recommendedRateMinor,
              hash: current.snapshotHash
            },
            after: { recommendedRateMinor: recalculated.recommendedRateMinor, hash: latestHash }
          });

          return { outcome: "RECALCULATED", recommendation: recalculated };
        }

        const now = new Date();
        const published: PriceRecommendation = {
          ...current,
          status: "PUBLISHED",
          approvedByUserId: subject.userId,
          approvedAt: now,
          publishedAt: now,
          version: current.version + 1
        };
        this.recommendations.set(published.id, published);

        this.snapshots.set(sKey, {
          ...latestSnapshot,
          currentRateMinor: published.recommendedRateMinor
        });

        this.auditStore.append({
          tenantId: current.tenantId,
          propertyId: current.propertyId,
          actorUserId: subject.userId,
          action: "RMS_RECOMMENDATION_PUBLISHED",
          entityType: "PriceRecommendation",
          entityId: published.id,
          before: { rateMinor: current.currentRateMinor },
          after: { rateMinor: published.recommendedRateMinor }
        });

        return { outcome: "APPROVED", recommendation: published };
      }
    );
  }

  /**
   * Yayınlanmış veya onaylanmış bir fiyat önerisini geri alır ve eski fiyata döndürür.
   */
  async revertRecommendation(
    subject: AuthSubject,
    params: {
      recommendationId: UUID;
      reason: string;
      expectedVersion: number;
      idempotencyKey: string;
    }
  ): Promise<PriceRecommendation> {
    const existing = this.recommendations.get(params.recommendationId);
    if (!existing) {
      throw new Error("Fiyat önerisi bulunamadı");
    }
    this.assertScope(subject, existing.tenantId, existing.propertyId);
    assertCan(subject, PERMISSIONS.RMS_PRICE_APPROVE, { propertyId: existing.propertyId });

    if (!params.reason.trim()) {
      throw new Error("Geri alma gerekçesi zorunludur");
    }

    return executeIdempotent<PriceRecommendation>(
      this.idempotencyStore,
      {
        tenantId: existing.tenantId,
        propertyId: existing.propertyId,
        operation: "rms.revert_recommendation",
        idempotencyKey: params.idempotencyKey,
        payload: { recommendationId: params.recommendationId, reason: params.reason }
      },
      async () => {
        const current = this.recommendations.get(params.recommendationId)!;
        assertExpectedVersion(current.version, params.expectedVersion);

        if (current.status !== "PUBLISHED" && current.status !== "APPROVED") {
          throw new Error("Yalnızca onaylanmış veya yayınlanmış fiyatlar geri alınabilir");
        }

        const reverted: PriceRecommendation = {
          ...current,
          status: "REVERTED",
          revertedByUserId: subject.userId,
          revertedAt: new Date(),
          revertReason: params.reason.trim(),
          version: current.version + 1
        };
        this.recommendations.set(reverted.id, reverted);

        const sKey = this.snapshotKey(
          current.tenantId,
          current.propertyId,
          current.businessDate,
          current.roomTypeCode
        );
        const snap = this.snapshots.get(sKey);
        if (snap) {
          this.snapshots.set(sKey, {
            ...snap,
            currentRateMinor: current.currentRateMinor
          });
        }

        this.auditStore.append({
          tenantId: current.tenantId,
          propertyId: current.propertyId,
          actorUserId: subject.userId,
          action: "RMS_RECOMMENDATION_REVERTED",
          entityType: "PriceRecommendation",
          entityId: reverted.id,
          before: { rateMinor: current.recommendedRateMinor },
          after: { rateMinor: current.currentRateMinor, reason: reverted.revertReason }
        });

        return reverted;
      }
    );
  }

  createExperiment(
    subject: AuthSubject,
    input: Omit<RmsExperiment, "id" | "version" | "measuredUpliftBps">
  ): RmsExperiment {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.RMS_EXPERIMENT_MANAGE, { propertyId: input.propertyId });

    const measuredUpliftBps =
      input.controlRevparMinor > 0
        ? Math.round(
            ((input.treatmentRevparMinor - input.controlRevparMinor) * 10_000) /
              input.controlRevparMinor
          )
        : 0;

    const experiment: RmsExperiment = {
      ...input,
      id: randomUUID(),
      measuredUpliftBps,
      version: 1
    };
    this.experiments.set(experiment.id, experiment);
    return experiment;
  }

  listSnapshots(subject: AuthSubject, tenantId: UUID, propertyId: UUID): DailyInventorySnapshot[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.RMS_DATA_READ, { propertyId });
    return [...this.snapshots.values()].filter(
      (s) => s.tenantId === tenantId && s.propertyId === propertyId
    );
  }

  listCompetitorRates(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): CompetitorRateEntry[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.RMS_DATA_READ, { propertyId });
    return this.competitorRates.filter(
      (c) => c.tenantId === tenantId && c.propertyId === propertyId
    );
  }

  listRecommendations(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): PriceRecommendation[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.RMS_DATA_READ, { propertyId });
    return [...this.recommendations.values()].filter(
      (r) => r.tenantId === tenantId && r.propertyId === propertyId
    );
  }
}
