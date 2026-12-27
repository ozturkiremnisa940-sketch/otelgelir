import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export type EnergyUtilityType = "ELECTRICITY" | "WATER" | "GAS";
export type EnergyUnit = "kWh" | "m3";
export type MeterLevel = "MAIN" | "SUB";
export type MeterReadingSource = "MANUAL" | "CSV" | "IOT_API" | "SIMULATOR";
export type MeterQualityFlag = "OK" | "ESTIMATED_GAP" | "METER_RESET" | "MULTIPLIER_APPLIED";
export type EnergySeason = "WINTER" | "SPRING" | "SUMMER" | "AUTUMN";
export type TariffPeriod = "DAY" | "PEAK" | "NIGHT";
export type AnomalyStatus = "OPEN" | "VERIFIED_LEAK" | "FALSE_ALARM";
export type LoadShiftStatus = "PROPOSED" | "ACTIVE" | "COMPLETED";
export type FloorClosureStatus = "PROPOSED" | "APPROVED" | "REJECTED";
export type SavingsSourceType = "LEAK_FIXED" | "LOAD_SHIFT" | "FLOOR_CLOSURE";

export interface EnergyMeter {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly name: string;
  readonly utilityType: EnergyUtilityType;
  readonly level: MeterLevel;
  readonly parentMeterId: UUID | null;
  readonly zoneName: string;
  readonly floorNumber: number | null;
  readonly unit: EnergyUnit;
  readonly multiplier: number;
  readonly rolloverMaxValue: number | null;
  readonly isActive: boolean;
}

export interface EnergyMeterTreeNode {
  readonly meter: EnergyMeter;
  readonly children: readonly EnergyMeterTreeNode[];
}

export interface MeterReading {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly meterId: UUID;
  readonly businessDate: BusinessDate;
  readonly readingTimestampUtc: Date;
  readonly rawIndex: number;
  readonly previousIndex: number | null;
  readonly consumptionUnits: number;
  readonly source: MeterReadingSource;
  readonly qualityFlag: MeterQualityFlag;
  readonly isInterpolated: boolean;
  readonly note: string | null;
  readonly createdByUserId: UUID | null;
}

export interface DailyPropertyEnergyMetrics {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly businessDate: BusinessDate;
  readonly occupiedRooms: number;
  readonly totalRooms: number;
  readonly occupancyRateBps: number;
  readonly avgTempCelsius: number;
  readonly heatingDegreeDays: number;
  readonly coolingDegreeDays: number;
  readonly operatingHours: number;
  readonly season: EnergySeason;
}

export interface BaselineObservation {
  readonly businessDate: BusinessDate;
  readonly actualUnits: number;
  readonly occupiedRooms: number;
  readonly degreeDays: number;
  readonly operatingHours: number;
  readonly season: EnergySeason;
}

export interface BaselineModel {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly meterId: UUID;
  readonly utilityType: EnergyUtilityType;
  readonly intercept: number;
  readonly slopeOccupancy: number;
  readonly slopeDegreeDays: number;
  readonly slopeOperatingHours: number;
  readonly residualStdDev: number;
  readonly rSquared: number;
  readonly sampleCount: number;
  readonly zThreshold: number;
  readonly trainedAt: Date;
}

export interface BaselineEvaluation {
  readonly businessDate: BusinessDate;
  readonly actualUnits: number;
  readonly expectedUnits: number;
  readonly lowerBoundUnits: number;
  readonly upperBoundUnits: number;
  readonly residualUnits: number;
  readonly zScore: number;
  readonly isAnomaly: boolean;
  readonly explanation: string;
}

export interface AnomalyVerificationTask {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly meterId: UUID;
  readonly businessDate: BusinessDate;
  readonly utilityType: EnergyUtilityType;
  readonly actualUnits: number;
  readonly expectedUnits: number;
  readonly upperBoundUnits: number;
  readonly excessUnits: number;
  readonly estimatedLossMinor: number;
  readonly currency: CurrencyCode;
  readonly status: AnomalyStatus;
  readonly assignedToUserId: UUID | null;
  readonly fieldNote: string | null;
  readonly photoUrl: string | null;
  readonly verifiedByUserId: UUID | null;
  readonly verifiedAt: Date | null;
  readonly createdAt: Date;
  readonly version: number;
}

export interface SubmeterReconciliationResult {
  readonly mainMeterId: UUID;
  readonly businessDate: BusinessDate;
  readonly mainConsumptionUnits: number;
  readonly submeterTotalUnits: number;
  readonly differenceUnits: number;
  readonly differenceBps: number;
  readonly isSignificantLoss: boolean;
}

export interface TariffSchedule {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly utilityType: EnergyUtilityType;
  readonly period: TariffPeriod;
  readonly startHour: number;
  readonly endHour: number;
  readonly rateMinorPerUnit: number;
  readonly currency: CurrencyCode;
  readonly effectiveFrom: BusinessDate;
}

export interface LoadShiftPlan {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly meterId: UUID;
  readonly equipmentName: string;
  readonly fromPeriod: TariffPeriod;
  readonly toPeriod: TariffPeriod;
  readonly shiftableUnitsPerDay: number;
  readonly daysPerMonth: number;
  readonly estimatedMonthlySavingsMinor: number;
  readonly currency: CurrencyCode;
  readonly status: LoadShiftStatus;
  readonly createdAt: Date;
  readonly version: number;
}

export interface FloorClosureRecommendation {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly floorNumber: number;
  readonly businessDateStart: BusinessDate;
  readonly businessDateEnd: BusinessDate;
  readonly occupancyRateBps: number;
  readonly existingReservationsOnFloor: number;
  readonly canCloseSafely: boolean;
  readonly estimatedDailySavingsMinor: number;
  readonly estimatedTotalSavingsMinor: number;
  readonly currency: CurrencyCode;
  readonly status: FloorClosureStatus;
  readonly approvedByUserId: UUID | null;
  readonly rejectionReason: string | null;
  readonly createdAt: Date;
  readonly version: number;
}

export interface VerifiedSavingsRecord {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly sourceType: SavingsSourceType;
  readonly sourceId: UUID;
  readonly description: string;
  readonly savedUnits: number;
  readonly unit: EnergyUnit;
  readonly savedAmountMinor: number;
  readonly currency: CurrencyCode;
  readonly verifiedDate: BusinessDate;
  readonly verifiedByUserId: UUID;
}
