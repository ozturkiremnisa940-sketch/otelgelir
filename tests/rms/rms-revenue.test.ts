import { describe, expect, it } from "vitest";
import { PHASE2_SEED } from "@/data/seed";
import type { AuthSubject } from "@/domain/rbac/can";
import {
  assertNoPersonalDataInPricing,
  calculateDailyRmsKpis,
  calculateNetFloorPriceMinor,
  canEnableFullAutomation,
  createDefaultRmsRules,
  evaluatePriceRecommendation,
  forecastDemandWithMape
} from "@/domain/rms/rms-rules";
import type { DailyInventorySnapshot, RmsPropertyGuardrails } from "@/domain/rms/types";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryRmsService } from "@/service/rms/rms-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const PROP_A1 = PHASE2_SEED.properties[0]!.id;
const PROP_A2 = PHASE2_SEED.properties[1]!.id;

function createManagerSubject(propertyId = PROP_A1): AuthSubject {
  return {
    userId: PHASE2_SEED.users[0]!.id,
    tenantId: TENANT_A,
    activePropertyId: propertyId,
    roleCode: "PROPERTY_MANAGER",
    departmentId: null,
    activeShiftId: null,
    mfaVerified: true
  };
}

function createFrontDeskSubject(): AuthSubject {
  return {
    userId: PHASE2_SEED.users[1]!.id,
    tenantId: TENANT_A,
    activePropertyId: PROP_A1,
    roleCode: "FRONT_DESK",
    departmentId: null,
    activeShiftId: "shift-1",
    mfaVerified: false
  };
}

function buildSnapshot(overrides: Partial<DailyInventorySnapshot> = {}): DailyInventorySnapshot {
  return {
    id: "snap-1",
    tenantId: TENANT_A,
    propertyId: PROP_A1,
    businessDate: "2026-12-30",
    roomTypeCode: "STD",
    totalPhysicalRooms: 100,
    oooRooms: 0,
    sellableRooms: 100,
    soldRooms: 70,
    cancelledRooms: 5,
    noShowRooms: 2,
    totalNightsSold: 140,
    roomRevenueMinor: 28_000_000,
    currentRateMinor: 400_000,
    currency: "TRY",
    netPickup3h: 1,
    netPickup24h: 4,
    paceVsLastYearBps: 500,
    bookingVelocityPerHourX100: 50,
    channelBreakdown: [],
    segmentBreakdown: [],
    capturedAtUtc: new Date("2026-12-27T10:00:00Z"),
    ...overrides
  };
}

describe("Faz 11 — RMS Gelir Yönetimi", () => {
  const defaultGuardrails: RmsPropertyGuardrails = {
    minRateMinor: 200_000,
    maxRateMinor: 1_000_000,
    stepIncrementMinor: 5_000,
    maxDailyChangeBps: 2000,
    roundingUnitMinor: 5_000,
    autoPublishAllowed: false,
    currency: "TRY"
  };

  const defaultCostFloor = {
    variableCostPerRoomMinor: 60_000,
    commissionBps: 1500,
    taxBps: 1000,
    minContributionMinor: 40_000,
    currency: "TRY" as const
  };

  it("KABUL: her öneri açıklanabilir, geri alınabilir ve min/max/taban sınırları dışına çıkmaz", async () => {
    const auditStore = new InMemoryAuditStore();
    const service = new InMemoryRmsService(auditStore, new InMemoryIdempotencyStore());
    const mgr = createManagerSubject();

    service.recordDailySnapshot(
      mgr,
      buildSnapshot({
        businessDate: "2026-12-29",
        soldRooms: 90,
        currentRateMinor: 450_000,
        netPickup3h: 2
      })
    );

    const rec = service.generateRecommendation(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      currentBusinessDate: "2026-12-27",
      targetBusinessDate: "2026-12-29",
      roomTypeCode: "STD"
    });

    // <=3 gün ve >%85 doluluk -> ham +%50 öneri, günlük %20 limit nedeniyle kırpılır
    expect(rec.explanation.triggeredRuleCode).toBe("LAST_MINUTE_HIGH_OCC");
    expect(rec.explanation.wasClippedByDailyLimit).toBe(true);
    expect(rec.explanation.limitClippedReason).toContain("öneri %50, limit nedeniyle %20");
    expect(rec.recommendedRateMinor).toBe(540_000);
    expect(rec.recommendedRateMinor).toBeGreaterThanOrEqual(rec.explanation.effectiveMinRateMinor);
    expect(rec.recommendedRateMinor).toBeLessThanOrEqual(rec.explanation.effectiveMaxRateMinor);

    // Onay & yayın
    const approved = await service.approveAndPublishRecommendation(mgr, {
      recommendationId: rec.id,
      currentBusinessDate: "2026-12-27",
      expectedVersion: rec.version,
      idempotencyKey: "rms-approve-1"
    });
    expect(approved.outcome).toBe("APPROVED");
    expect(approved.recommendation.status).toBe("PUBLISHED");

    // Geri alma
    const reverted = await service.revertRecommendation(mgr, {
      recommendationId: rec.id,
      reason: "Rakip indirimi nedeniyle geri alındı",
      expectedVersion: approved.recommendation.version,
      idempotencyKey: "rms-revert-1"
    });
    expect(reverted.status).toBe("REVERTED");
    expect(auditStore.getAll().some((a) => a.action === "RMS_RECOMMENDATION_REVERTED")).toBe(true);
  });

  it("eşik sınır değerleri: tam 10 gün ve tam %60 dolulukta >10 ve >%60 kuralı tetiklenmez; 11 gün ve %61'de tetiklenir", () => {
    const rules = createDefaultRmsRules(TENANT_A, PROP_A1);

    // Tam 10 gün (2026-12-27 -> 2027-01-06) ve tam %60 (60/100)
    const exactBoundary = evaluatePriceRecommendation({
      snapshot: buildSnapshot({ businessDate: "2027-01-06", soldRooms: 60 }),
      currentBusinessDate: "2026-12-27",
      rules,
      guardrails: defaultGuardrails,
      costFloor: defaultCostFloor,
      isManualBlackout: false
    });
    expect(exactBoundary.explanation.triggeredRuleCode).toBeNull();

    // 11 gün ve %61
    const aboveBoundary = evaluatePriceRecommendation({
      snapshot: buildSnapshot({ businessDate: "2027-01-07", soldRooms: 61 }),
      currentBusinessDate: "2026-12-27",
      rules,
      guardrails: defaultGuardrails,
      costFloor: defaultCostFloor,
      isManualBlackout: false
    });
    expect(aboveBoundary.explanation.triggeredRuleCode).toBe("EARLY_HIGH_OCC");
    expect(aboveBoundary.explanation.appliedChangeBps).toBe(1500);
  });

  it("kural önceliği: aynı tarihe birden çok kural uyarsa oranlar toplanmaz, öncelikli kural seçilir", () => {
    const rules = createDefaultRmsRules(TENANT_A, PROP_A1);
    // Hem <=3 gün & >%85 (+%50) hem son 3 saatte >=5 pickup (+%20) uyuyor -> priority 1 seçilmeli (+%20), %70 olmamalı!
    const evaluated = evaluatePriceRecommendation({
      snapshot: buildSnapshot({
        businessDate: "2026-12-29",
        soldRooms: 90,
        netPickup3h: 5
      }),
      currentBusinessDate: "2026-12-27",
      rules,
      guardrails: { ...defaultGuardrails, maxDailyChangeBps: 8000 },
      costFloor: defaultCostFloor,
      isManualBlackout: false
    });

    expect(evaluated.explanation.triggeredRuleCode).toBe("PICKUP_SURGE_3H");
    expect(evaluated.explanation.triggerAlert).toBe(true);
    expect(evaluated.explanation.appliedChangeBps).toBe(2000);
  });

  it("manuel kilit/blackout ve ≤2 gün & <%30 indirim/paket önerisi doğru çalışır", () => {
    const rules = createDefaultRmsRules(TENANT_A, PROP_A1);

    const lowOcc = evaluatePriceRecommendation({
      snapshot: buildSnapshot({ businessDate: "2026-12-29", soldRooms: 29 }),
      currentBusinessDate: "2026-12-27",
      rules,
      guardrails: defaultGuardrails,
      costFloor: defaultCostFloor,
      isManualBlackout: false
    });
    expect(lowOcc.explanation.triggeredRuleCode).toBe("LAST_MINUTE_LOW_OCC");
    expect(lowOcc.explanation.packageSuggestionCode).toBe("BREAKFAST_MINIBAR_PKG");

    const blackout = evaluatePriceRecommendation({
      snapshot: buildSnapshot({ businessDate: "2026-12-29", soldRooms: 29 }),
      currentBusinessDate: "2026-12-27",
      rules,
      guardrails: defaultGuardrails,
      costFloor: defaultCostFloor,
      isManualBlackout: true
    });
    expect(blackout.explanation.isManualBlackout).toBe(true);
    expect(blackout.recommendedRateMinor).toBe(400_000);
  });

  it("onay anında veri değiştiyse öneriyi yeniden hesaplatır ve taze onay ister", async () => {
    const auditStore = new InMemoryAuditStore();
    const service = new InMemoryRmsService(auditStore, new InMemoryIdempotencyStore());
    const mgr = createManagerSubject();

    service.recordDailySnapshot(
      mgr,
      buildSnapshot({ businessDate: "2026-12-29", soldRooms: 88, currentRateMinor: 400_000 })
    );
    const rec = service.generateRecommendation(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      currentBusinessDate: "2026-12-27",
      targetBusinessDate: "2026-12-29",
      roomTypeCode: "STD"
    });

    // Onaydan önce yeni rezervasyonlar geldi ve doluluk arttı
    service.recordDailySnapshot(
      mgr,
      buildSnapshot({
        businessDate: "2026-12-29",
        soldRooms: 95,
        netPickup3h: 7,
        currentRateMinor: 400_000
      })
    );

    const outcome = await service.approveAndPublishRecommendation(mgr, {
      recommendationId: rec.id,
      currentBusinessDate: "2026-12-27",
      expectedVersion: rec.version,
      idempotencyKey: "rms-approve-stale"
    });

    expect(outcome.outcome).toBe("RECALCULATED");
    expect(outcome.recommendation.status).toBe("RECALCULATED");
    expect(outcome.recommendation.explanation.triggeredRuleCode).toBe("PICKUP_SURGE_3H");
  });

  it("KPI, net taban fiyat, MAPE talep tahmini, kişisel veri yasağı ve deney şartını doğrular", () => {
    const kpi = calculateDailyRmsKpis(buildSnapshot());
    expect(kpi.occupancyBps).toBe(7000);
    expect(kpi.adrMinor).toBe(400_000);
    expect(kpi.revparMinor).toBe(280_000);

    const floor = calculateNetFloorPriceMinor(defaultCostFloor);
    expect(floor.netFloorMinor).toBe(100_000);
    expect(floor.grossFloorMinor).toBeGreaterThan(100_000);

    const forecast = forecastDemandWithMape({
      businessDate: "2026-12-30",
      currentOtbRooms: 70,
      sellableRooms: 100,
      historicalPoints: [
        {
          businessDate: "2026-12-20",
          actualFinalSoldRooms: 80,
          otbAtSameLeadTime: 70,
          historicalPickupToArrival: 10
        },
        {
          businessDate: "2026-12-21",
          actualFinalSoldRooms: 82,
          otbAtSameLeadTime: 72,
          historicalPickupToArrival: 10
        }
      ]
    });
    expect(forecast.forecastedFinalSoldRooms).toBe(80);
    expect(forecast.mapeBps).toBe(0);

    expect(() => assertNoPersonalDataInPricing({ guestName: "Ali" })).toThrow();

    const gateBlocked = canEnableFullAutomation([]);
    expect(gateBlocked.allowed).toBe(false);
  });

  it("yetkisiz kullanıcı fiyat onaylayamaz ve rakip kaynağı izinsiz olamaz; tesis izolasyonu korunur", () => {
    const service = new InMemoryRmsService(
      new InMemoryAuditStore(),
      new InMemoryIdempotencyStore()
    );
    const frontDesk = createFrontDeskSubject();
    const mgrProp2 = createManagerSubject(PROP_A2);

    expect(() =>
      service.recordCompetitorRate(createManagerSubject(), {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        competitorName: "Blocked Site",
        businessDate: "2026-12-29",
        roomTypeCode: "STD",
        rateMinor: 400_000,
        currency: "TRY",
        source: "PERMITTED_FEED",
        isPermittedSource: false,
        enteredByUserId: null
      })
    ).toThrow();

    expect(() => service.listRecommendations(frontDesk, TENANT_A, PROP_A1)).toThrow();

    expect(() => service.listRecommendations(mgrProp2, TENANT_A, PROP_A1)).toThrow();
  });
});
