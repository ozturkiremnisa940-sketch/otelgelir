import type { BusinessDate } from "@/domain/shared/business-date";
import type {
  CompetitorRateEntry,
  DailyInventorySnapshot,
  DailyRmsKpiSummary,
  DemandForecastResult,
  EventCalendarEntry,
  HistoricalPickupPoint,
  NetFloorPriceResult,
  PriceRecommendationExplanation,
  RmsCostFloorConfig,
  RmsExperiment,
  RmsPricingRule,
  RmsPropertyGuardrails
} from "@/domain/rms/types";

const FORBIDDEN_PERSONAL_DATA_KEYS = new Set([
  "guestid",
  "guestname",
  "email",
  "phone",
  "tcno",
  "passportno",
  "nationality",
  "birthdate",
  "gender",
  "loyaltytier",
  "vipstatus",
  "personaldata"
]);

/**
 * Kişisel veya hassas verinin fiyatlama girdilerine sızmasını engeller.
 */
export function assertNoPersonalDataInPricing(input: Record<string, unknown>): void {
  for (const key of Object.keys(input)) {
    if (FORBIDDEN_PERSONAL_DATA_KEYS.has(key.toLowerCase())) {
      throw new Error(`Fiyatlamada kişisel veya hassas veri kullanılamaz: ${key}`);
    }
  }
}

/**
 * İş günü farkını (varışa kalan gün) tamsayı olarak hesaplar.
 */
export function calculateDaysToArrival(
  currentBusinessDate: BusinessDate,
  targetBusinessDate: BusinessDate
): number {
  const start = new Date(`${currentBusinessDate}T00:00:00Z`).getTime();
  const end = new Date(`${targetBusinessDate}T00:00:00Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}

/**
 * Günlük envanter anlık görüntüsünden OCC, ADR, RevPAR, LOS, iptal ve no-show metriklerini üretir.
 * Yüzdeler baz puan (bps), para alanları minor unit tamsayıdır.
 */
export function calculateDailyRmsKpis(snapshot: DailyInventorySnapshot): DailyRmsKpiSummary {
  const sellable = Math.max(0, snapshot.sellableRooms);
  const sold = Math.max(0, snapshot.soldRooms);
  const occupancyBps = sellable > 0 ? Math.round((sold * 10_000) / sellable) : 0;
  const adrMinor = sold > 0 ? Math.round(snapshot.roomRevenueMinor / sold) : 0;
  const revparMinor = sellable > 0 ? Math.round(snapshot.roomRevenueMinor / sellable) : 0;
  const losX100 = sold > 0 ? Math.round((snapshot.totalNightsSold * 100) / sold) : 0;

  const grossBooked = sold + snapshot.cancelledRooms + snapshot.noShowRooms;
  const cancellationRateBps =
    grossBooked > 0 ? Math.round((snapshot.cancelledRooms * 10_000) / grossBooked) : 0;
  const noShowRateBps =
    grossBooked > 0 ? Math.round((snapshot.noShowRooms * 10_000) / grossBooked) : 0;

  return {
    businessDate: snapshot.businessDate,
    roomTypeCode: snapshot.roomTypeCode,
    sellableRooms: sellable,
    soldRooms: sold,
    occupancyBps,
    adrMinor,
    revparMinor,
    losX100,
    cancellationRateBps,
    noShowRateBps,
    netPickup3h: snapshot.netPickup3h,
    netPickup24h: snapshot.netPickup24h,
    paceVsLastYearBps: snapshot.paceVsLastYearBps,
    bookingVelocityPerHourX100: snapshot.bookingVelocityPerHourX100
  };
}

/**
 * Değişken maliyet, komisyon ve vergiden net taban fiyatı (minor unit) hesaplar.
 * Gross * (1 - commissionRate) / (1 + taxRate) >= variableCost + minContribution
 */
export function calculateNetFloorPriceMinor(config: RmsCostFloorConfig): NetFloorPriceResult {
  const netTarget = config.variableCostPerRoomMinor + config.minContributionMinor;
  const commissionFactorBps = Math.max(1, 10_000 - config.commissionBps);
  const taxFactorBps = 10_000 + config.taxBps;

  // netTarget = gross * (commissionFactorBps / 10000) / (taxFactorBps / 10000)
  // => gross = ceil(netTarget * taxFactorBps / commissionFactorBps)
  const grossFloorMinor = Math.ceil((netTarget * taxFactorBps) / commissionFactorBps);
  const commissionAmountMinor = Math.round((grossFloorMinor * config.commissionBps) / 10_000);
  const netExclTax = Math.round((grossFloorMinor * 10_000) / taxFactorBps);
  const taxAmountMinor = grossFloorMinor - netExclTax;

  return {
    netFloorMinor: netTarget,
    grossFloorMinor,
    taxAmountMinor,
    commissionAmountMinor,
    currency: config.currency
  };
}

/**
 * Geçmiş + pickup modeline göre talep tahmini ve MAPE (bps) hesaplar.
 */
export function forecastDemandWithMape(params: {
  businessDate: BusinessDate;
  currentOtbRooms: number;
  sellableRooms: number;
  historicalPoints: readonly HistoricalPickupPoint[];
}): DemandForecastResult {
  const points = params.historicalPoints;
  if (points.length === 0) {
    const occBps =
      params.sellableRooms > 0
        ? Math.round((params.currentOtbRooms * 10_000) / params.sellableRooms)
        : 0;
    return {
      businessDate: params.businessDate,
      currentOtbRooms: params.currentOtbRooms,
      expectedAdditionalPickupRooms: 0,
      forecastedFinalSoldRooms: params.currentOtbRooms,
      forecastedOccupancyBps: occBps,
      mapeBps: 0,
      sampleCount: 0
    };
  }

  const avgPickup = Math.round(
    points.reduce((acc, p) => acc + p.historicalPickupToArrival, 0) / points.length
  );

  let totalAbsPctErrorBps = 0;
  let validCount = 0;
  for (const p of points) {
    if (p.actualFinalSoldRooms > 0) {
      const predicted = p.otbAtSameLeadTime + avgPickup;
      const absErr = Math.abs(p.actualFinalSoldRooms - predicted);
      totalAbsPctErrorBps += Math.round((absErr * 10_000) / p.actualFinalSoldRooms);
      validCount += 1;
    }
  }

  const mapeBps = validCount > 0 ? Math.round(totalAbsPctErrorBps / validCount) : 0;
  const forecastedFinalSoldRooms = Math.min(
    params.sellableRooms,
    Math.max(0, params.currentOtbRooms + avgPickup)
  );
  const forecastedOccupancyBps =
    params.sellableRooms > 0
      ? Math.round((forecastedFinalSoldRooms * 10_000) / params.sellableRooms)
      : 0;

  return {
    businessDate: params.businessDate,
    currentOtbRooms: params.currentOtbRooms,
    expectedAdditionalPickupRooms: avgPickup,
    forecastedFinalSoldRooms,
    forecastedOccupancyBps,
    mapeBps,
    sampleCount: points.length
  };
}

/**
 * Rakip fiyatının izinli kaynaktan veya elle girişten geldiğini doğrular.
 */
export function validateCompetitorRateEntry(entry: CompetitorRateEntry): void {
  if (entry.rateMinor <= 0) {
    throw new Error("Rakip fiyatı sıfırdan büyük olmalıdır");
  }
  if (entry.source === "PERMITTED_FEED" && !entry.isPermittedSource) {
    throw new Error("İzinsiz rakip fiyat kaynağı kullanılamaz");
  }
  if (entry.source === "MANUAL" && !entry.enteredByUserId) {
    throw new Error("Elle girilen rakip fiyatında kullanıcı bilgisi zorunludur");
  }
}

/**
 * Tesis bazlı başlangıç kurallarını döndürür.
 * Öncelik (küçük sayı = yüksek öncelik):
 * 1) Son 3 saatte net pickup >= 5 oda -> Alarm + %20
 * 2) <= 3 gün ve doluluk > %85 -> +%50 (tavan aşılmaz)
 * 3) <= 2 gün ve doluluk < %30 -> -%10 (kontrollü indirim / kahvaltı-minibar paketi)
 * 4) > 10 gün ve doluluk > %60 -> +%15
 */
export function createDefaultRmsRules(tenantId: string, propertyId: string): RmsPricingRule[] {
  return [
    {
      id: `${propertyId}-rule-pickup-3h`,
      tenantId,
      propertyId,
      code: "PICKUP_SURGE_3H",
      name: "Son 3 saatte hızlı pickup (>= 5 oda)",
      priority: 1,
      isActive: true,
      minDaysToArrival: 0,
      maxDaysToArrival: null,
      minOccupancyBps: null,
      maxOccupancyBps: null,
      minNetPickup3h: 5,
      actionType: "PERCENT_CHANGE",
      changeBps: 2000,
      packageSuggestionCode: null,
      triggerAlert: true
    },
    {
      id: `${propertyId}-rule-lastminute-high`,
      tenantId,
      propertyId,
      code: "LAST_MINUTE_HIGH_OCC",
      name: "Son <=3 gün ve doluluk > %85",
      priority: 2,
      isActive: true,
      minDaysToArrival: 0,
      maxDaysToArrival: 3,
      minOccupancyBps: 8501,
      maxOccupancyBps: null,
      minNetPickup3h: null,
      actionType: "PERCENT_CHANGE",
      changeBps: 5000,
      packageSuggestionCode: null,
      triggerAlert: false
    },
    {
      id: `${propertyId}-rule-lastminute-low`,
      tenantId,
      propertyId,
      code: "LAST_MINUTE_LOW_OCC",
      name: "Son <=2 gün ve doluluk < %30",
      priority: 3,
      isActive: true,
      minDaysToArrival: 0,
      maxDaysToArrival: 2,
      minOccupancyBps: null,
      maxOccupancyBps: 2999,
      minNetPickup3h: null,
      actionType: "DISCOUNT_OR_PACKAGE",
      changeBps: -1000,
      packageSuggestionCode: "BREAKFAST_MINIBAR_PKG",
      triggerAlert: false
    },
    {
      id: `${propertyId}-rule-early-high`,
      tenantId,
      propertyId,
      code: "EARLY_HIGH_OCC",
      name: ">10 gün ve doluluk > %60",
      priority: 4,
      isActive: true,
      minDaysToArrival: 11,
      maxDaysToArrival: null,
      minOccupancyBps: 6001,
      maxOccupancyBps: null,
      minNetPickup3h: null,
      actionType: "PERCENT_CHANGE",
      changeBps: 1500,
      packageSuggestionCode: null,
      triggerAlert: false
    }
  ];
}

function matchesRule(
  rule: RmsPricingRule,
  daysToArrival: number,
  occupancyBps: number,
  netPickup3h: number
): boolean {
  if (!rule.isActive) return false;
  if (rule.minDaysToArrival !== null && daysToArrival < rule.minDaysToArrival) return false;
  if (rule.maxDaysToArrival !== null && daysToArrival > rule.maxDaysToArrival) return false;
  if (rule.minOccupancyBps !== null && occupancyBps < rule.minOccupancyBps) return false;
  if (rule.maxOccupancyBps !== null && occupancyBps > rule.maxOccupancyBps) return false;
  if (rule.minNetPickup3h !== null && netPickup3h < rule.minNetPickup3h) return false;
  return true;
}

/**
 * Kural önceliği: aynı tarihe birden çok kural uyarsa oranlar toplanmaz; öncelikli tek kural seçilir.
 * Sıra: manuel kilit/blackout -> kural -> adım ve günlük değişim limiti -> min/max -> yuvarlama.
 */
export function evaluatePriceRecommendation(params: {
  snapshot: DailyInventorySnapshot;
  currentBusinessDate: BusinessDate;
  rules: readonly RmsPricingRule[];
  guardrails: RmsPropertyGuardrails;
  costFloor: RmsCostFloorConfig;
  isManualBlackout: boolean;
  events?: readonly EventCalendarEntry[];
}): {
  recommendedRateMinor: number;
  explanation: PriceRecommendationExplanation;
} {
  const { snapshot, currentBusinessDate, rules, guardrails, costFloor, isManualBlackout } = params;
  const kpi = calculateDailyRmsKpis(snapshot);
  const daysToArrival = calculateDaysToArrival(currentBusinessDate, snapshot.businessDate);
  const netFloor = calculateNetFloorPriceMinor(costFloor);
  const effectiveMinRateMinor = Math.max(guardrails.minRateMinor, netFloor.grossFloorMinor);
  const effectiveMaxRateMinor = Math.max(effectiveMinRateMinor, guardrails.maxRateMinor);

  // 1. Manuel kilit / blackout
  if (isManualBlackout) {
    return {
      recommendedRateMinor: snapshot.currentRateMinor,
      explanation: {
        isManualBlackout: true,
        triggeredRuleCode: null,
        triggeredRuleName: null,
        actionType: "BLACKOUT",
        packageSuggestionCode: null,
        triggerAlert: false,
        rawRuleChangeBps: 0,
        appliedChangeBps: 0,
        wasClippedByDailyLimit: false,
        limitClippedReason: null,
        wasClampedToFloorOrCeiling: false,
        netFloorMinor: netFloor.grossFloorMinor,
        effectiveMinRateMinor,
        effectiveMaxRateMinor,
        estimatedDailyRevenueImpactMinor: 0,
        daysToArrival,
        occupancyBps: kpi.occupancyBps,
        netPickup3h: snapshot.netPickup3h
      }
    };
  }

  // 2. Öncelikli tek kural seçimi (toplanmaz!)
  const sortedRules = [...rules].sort((a, b) => a.priority - b.priority);
  const matchedRule =
    sortedRules.find((r) =>
      matchesRule(r, daysToArrival, kpi.occupancyBps, snapshot.netPickup3h)
    ) ?? null;

  if (!matchedRule) {
    const clampedNoRule = Math.min(
      effectiveMaxRateMinor,
      Math.max(effectiveMinRateMinor, snapshot.currentRateMinor)
    );
    return {
      recommendedRateMinor: clampedNoRule,
      explanation: {
        isManualBlackout: false,
        triggeredRuleCode: null,
        triggeredRuleName: null,
        actionType: "NO_RULE",
        packageSuggestionCode: null,
        triggerAlert: false,
        rawRuleChangeBps: 0,
        appliedChangeBps: 0,
        wasClippedByDailyLimit: false,
        limitClippedReason: null,
        wasClampedToFloorOrCeiling: clampedNoRule !== snapshot.currentRateMinor,
        netFloorMinor: netFloor.grossFloorMinor,
        effectiveMinRateMinor,
        effectiveMaxRateMinor,
        estimatedDailyRevenueImpactMinor: 0,
        daysToArrival,
        occupancyBps: kpi.occupancyBps,
        netPickup3h: snapshot.netPickup3h
      }
    };
  }

  // 3. Günlük değişim limiti kontrolü
  const rawChangeBps = matchedRule.changeBps;
  const maxDailyBps = Math.max(0, guardrails.maxDailyChangeBps);
  let appliedChangeBps = rawChangeBps;
  let wasClippedByDailyLimit = false;
  let limitClippedReason: string | null = null;

  if (Math.abs(rawChangeBps) > maxDailyBps) {
    appliedChangeBps = rawChangeBps >= 0 ? maxDailyBps : -maxDailyBps;
    wasClippedByDailyLimit = true;
    const rawPct = Math.round(rawChangeBps / 100);
    const appliedPct = Math.round(appliedChangeBps / 100);
    limitClippedReason = `öneri %${rawPct}, limit nedeniyle %${appliedPct}`;
  }

  // Ham yeni fiyat + adım (step) hizalama
  const rawTargetRate = Math.round(
    (snapshot.currentRateMinor * (10_000 + appliedChangeBps)) / 10_000
  );
  const step = Math.max(1, guardrails.stepIncrementMinor);
  const steppedRate = Math.round(rawTargetRate / step) * step;

  // 4. Min / Max sınırları
  const clampedRate = Math.min(effectiveMaxRateMinor, Math.max(effectiveMinRateMinor, steppedRate));
  const wasClampedToFloorOrCeiling = clampedRate !== steppedRate;

  // 5. Yuvarlama
  const roundUnit = Math.max(1, guardrails.roundingUnitMinor);
  const roundedRate = Math.round(clampedRate / roundUnit) * roundUnit;
  const finalRate = Math.min(effectiveMaxRateMinor, Math.max(effectiveMinRateMinor, roundedRate));

  const remainingRooms = Math.max(0, snapshot.sellableRooms - snapshot.soldRooms);
  const estimatedDailyRevenueImpactMinor = (finalRate - snapshot.currentRateMinor) * remainingRooms;

  return {
    recommendedRateMinor: finalRate,
    explanation: {
      isManualBlackout: false,
      triggeredRuleCode: matchedRule.code,
      triggeredRuleName: matchedRule.name,
      actionType: matchedRule.actionType,
      packageSuggestionCode: matchedRule.packageSuggestionCode,
      triggerAlert: matchedRule.triggerAlert,
      rawRuleChangeBps: rawChangeBps,
      appliedChangeBps,
      wasClippedByDailyLimit,
      limitClippedReason,
      wasClampedToFloorOrCeiling,
      netFloorMinor: netFloor.grossFloorMinor,
      effectiveMinRateMinor,
      effectiveMaxRateMinor,
      estimatedDailyRevenueImpactMinor,
      daysToArrival,
      occupancyBps: kpi.occupancyBps,
      netPickup3h: snapshot.netPickup3h
    }
  };
}

/**
 * Anlık görüntü parmak izi: onay anında veri değişimini yakalamak için kullanılır.
 */
export function computeSnapshotHash(snapshot: DailyInventorySnapshot): string {
  return [
    snapshot.businessDate,
    snapshot.roomTypeCode,
    snapshot.sellableRooms,
    snapshot.soldRooms,
    snapshot.currentRateMinor,
    snapshot.netPickup3h
  ].join(":");
}

/**
 * A/B veya kontrollü dönem deneyi olmadan tam otomasyonun açılamayacağını doğrular.
 */
export function canEnableFullAutomation(experiments: readonly RmsExperiment[]): {
  allowed: boolean;
  reason: string;
} {
  const completedWithPositiveUplift = experiments.find(
    (exp) => exp.status === "COMPLETED" && exp.sampleNights >= 14 && exp.measuredUpliftBps > 0
  );
  if (!completedWithPositiveUplift) {
    return {
      allowed: false,
      reason: "Etki ölçümü tamamlanmış (>=14 gece, pozitif RevPAR artışı) kontrollü deney yok"
    };
  }
  return {
    allowed: true,
    reason: `Deney doğrulandı: ${completedWithPositiveUplift.name}`
  };
}
