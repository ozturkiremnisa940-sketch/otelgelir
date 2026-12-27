import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export type RmsChannel = "DIRECT" | "OTA" | "CORPORATE" | "TOUR_OPERATOR";
export type RmsSegment = "LEISURE" | "CORPORATE" | "GROUP" | "GOVERNMENT";
export type RmsCompetitorSource = "PERMITTED_FEED" | "MANUAL";
export type RmsEventImpactLevel = "LOW" | "MEDIUM" | "HIGH";
export type RmsRuleActionType = "PERCENT_CHANGE" | "DISCOUNT_OR_PACKAGE";
export type RmsRecommendationStatus =
  | "PROPOSED"
  | "RECALCULATED"
  | "APPROVED"
  | "PUBLISHED"
  | "REJECTED"
  | "REVERTED";
export type RmsExperimentStatus = "DRAFT" | "RUNNING" | "COMPLETED" | "CANCELLED";

export interface RmsBreakdownMetric {
  readonly key: string;
  readonly soldRooms: number;
  readonly roomRevenueMinor: number;
  readonly adrMinor: number;
  readonly cancelledRooms: number;
  readonly noShowRooms: number;
  readonly losX100: number;
}

export interface DailyInventorySnapshot {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly totalPhysicalRooms: number;
  readonly oooRooms: number;
  readonly sellableRooms: number;
  readonly soldRooms: number;
  readonly cancelledRooms: number;
  readonly noShowRooms: number;
  readonly totalNightsSold: number;
  readonly roomRevenueMinor: number;
  readonly currentRateMinor: number;
  readonly currency: CurrencyCode;
  readonly netPickup3h: number;
  readonly netPickup24h: number;
  readonly paceVsLastYearBps: number;
  readonly bookingVelocityPerHourX100: number;
  readonly channelBreakdown: readonly RmsBreakdownMetric[];
  readonly segmentBreakdown: readonly RmsBreakdownMetric[];
  readonly capturedAtUtc: Date;
}

export interface DailyRmsKpiSummary {
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly sellableRooms: number;
  readonly soldRooms: number;
  readonly occupancyBps: number;
  readonly adrMinor: number;
  readonly revparMinor: number;
  readonly losX100: number;
  readonly cancellationRateBps: number;
  readonly noShowRateBps: number;
  readonly netPickup3h: number;
  readonly netPickup24h: number;
  readonly paceVsLastYearBps: number;
  readonly bookingVelocityPerHourX100: number;
}

export interface CompetitorRateEntry {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly competitorName: string;
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly rateMinor: number;
  readonly currency: CurrencyCode;
  readonly source: RmsCompetitorSource;
  readonly isPermittedSource: boolean;
  readonly enteredByUserId: UUID | null;
  readonly capturedAtUtc: Date;
}

export interface EventCalendarEntry {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly title: string;
  readonly startDate: BusinessDate;
  readonly endDate: BusinessDate;
  readonly impactLevel: RmsEventImpactLevel;
  readonly isHoliday: boolean;
  readonly expectedDemandLiftBps: number;
}

export interface RmsCostFloorConfig {
  readonly variableCostPerRoomMinor: number;
  readonly commissionBps: number;
  readonly taxBps: number;
  readonly minContributionMinor: number;
  readonly currency: CurrencyCode;
}

export interface NetFloorPriceResult {
  readonly netFloorMinor: number;
  readonly grossFloorMinor: number;
  readonly taxAmountMinor: number;
  readonly commissionAmountMinor: number;
  readonly currency: CurrencyCode;
}

export interface HistoricalPickupPoint {
  readonly businessDate: BusinessDate;
  readonly actualFinalSoldRooms: number;
  readonly otbAtSameLeadTime: number;
  readonly historicalPickupToArrival: number;
}

export interface DemandForecastResult {
  readonly businessDate: BusinessDate;
  readonly currentOtbRooms: number;
  readonly expectedAdditionalPickupRooms: number;
  readonly forecastedFinalSoldRooms: number;
  readonly forecastedOccupancyBps: number;
  readonly mapeBps: number;
  readonly sampleCount: number;
}

export interface RmsPricingRule {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly name: string;
  readonly priority: number;
  readonly isActive: boolean;
  readonly minDaysToArrival: number | null;
  readonly maxDaysToArrival: number | null;
  readonly minOccupancyBps: number | null;
  readonly maxOccupancyBps: number | null;
  readonly minNetPickup3h: number | null;
  readonly actionType: RmsRuleActionType;
  readonly changeBps: number;
  readonly packageSuggestionCode: string | null;
  readonly triggerAlert: boolean;
}

export interface RmsPropertyGuardrails {
  readonly minRateMinor: number;
  readonly maxRateMinor: number;
  readonly stepIncrementMinor: number;
  readonly maxDailyChangeBps: number;
  readonly roundingUnitMinor: number;
  readonly autoPublishAllowed: boolean;
  readonly currency: CurrencyCode;
}

export interface PriceRecommendationExplanation {
  readonly isManualBlackout: boolean;
  readonly triggeredRuleCode: string | null;
  readonly triggeredRuleName: string | null;
  readonly actionType: RmsRuleActionType | "BLACKOUT" | "NO_RULE";
  readonly packageSuggestionCode: string | null;
  readonly triggerAlert: boolean;
  readonly rawRuleChangeBps: number;
  readonly appliedChangeBps: number;
  readonly wasClippedByDailyLimit: boolean;
  readonly limitClippedReason: string | null;
  readonly wasClampedToFloorOrCeiling: boolean;
  readonly netFloorMinor: number;
  readonly effectiveMinRateMinor: number;
  readonly effectiveMaxRateMinor: number;
  readonly estimatedDailyRevenueImpactMinor: number;
  readonly daysToArrival: number;
  readonly occupancyBps: number;
  readonly netPickup3h: number;
}

export interface PriceRecommendation {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly currentRateMinor: number;
  readonly recommendedRateMinor: number;
  readonly currency: CurrencyCode;
  readonly snapshotHash: string;
  readonly status: RmsRecommendationStatus;
  readonly explanation: PriceRecommendationExplanation;
  readonly approvedByUserId: UUID | null;
  readonly approvedAt: Date | null;
  readonly publishedAt: Date | null;
  readonly revertedByUserId: UUID | null;
  readonly revertedAt: Date | null;
  readonly revertReason: string | null;
  readonly createdAt: Date;
  readonly version: number;
}

export interface RmsExperiment {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly name: string;
  readonly startDate: BusinessDate;
  readonly endDate: BusinessDate;
  readonly status: RmsExperimentStatus;
  readonly controlRevparMinor: number;
  readonly treatmentRevparMinor: number;
  readonly measuredUpliftBps: number;
  readonly sampleNights: number;
  readonly currency: CurrencyCode;
  readonly version: number;
}
