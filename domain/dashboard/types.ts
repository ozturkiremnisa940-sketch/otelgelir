import type { CurrencyCode } from "@/domain/shared/money";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { UUID } from "@/domain/shared/types";

export type DashboardTimeframe = "TODAY" | "MTD" | "YTD";
export type DataFinalityStatus = "FINALIZED" | "ESTIMATED";

export interface ExecutiveKpiSnapshot {
  readonly sellableRooms: number;
  readonly soldRooms: number;
  readonly occBps: number;
  readonly adrMinor: number;
  readonly revParMinor: number;
  readonly tRevParMinor: number;
  readonly roomsRevenueMinor: number;
  readonly totalRevenueMinor: number;
  readonly gopMinor: number;
  readonly gopParMinor: number;
  readonly gopMarginBps: number;
  readonly netProfitMinor: number;
  readonly currency: CurrencyCode;
}

export interface KpiComparisonMetric {
  readonly metricCode:
    | "OCC"
    | "ADR"
    | "REVPAR"
    | "TREVPAR"
    | "GOP"
    | "GOPPAR"
    | "TOTAL_REVENUE"
    | "NET_PROFIT";
  readonly actualValue: number;
  readonly budgetValue: number;
  readonly priorYearValue: number;
  readonly vsBudgetDelta: number;
  readonly vsBudgetBps: number;
  readonly vsPriorYearDelta: number;
  readonly vsPriorYearBps: number;
  readonly isBpsMetric: boolean;
  readonly currency: CurrencyCode;
}

export interface PeriodComparisonReport {
  readonly timeframe: DashboardTimeframe;
  readonly asOfDate: BusinessDate;
  readonly metrics: readonly KpiComparisonMetric[];
}

export type BridgeStepCode =
  | "REVENUE"
  | "DEPARTMENTAL_EXPENSE"
  | "UNDISTRIBUTED_EXPENSE"
  | "GOP"
  | "MANAGEMENT_FEE"
  | "RENT"
  | "INSURANCE"
  | "EBITDA"
  | "DEPRECIATION"
  | "INTEREST"
  | "TAX"
  | "NET_PROFIT";

export interface NonOperatingBridgeInputs {
  readonly managementFeeMinor: number;
  readonly managementFeeAccountCodes?: readonly string[];
  readonly managementFeeEntryIds?: readonly UUID[];
  readonly rentMinor: number;
  readonly rentAccountCodes?: readonly string[];
  readonly rentEntryIds?: readonly UUID[];
  readonly insuranceMinor: number;
  readonly insuranceAccountCodes?: readonly string[];
  readonly insuranceEntryIds?: readonly UUID[];
  readonly depreciationMinor: number;
  readonly depreciationAccountCodes?: readonly string[];
  readonly depreciationEntryIds?: readonly UUID[];
  readonly interestMinor: number;
  readonly interestAccountCodes?: readonly string[];
  readonly interestEntryIds?: readonly UUID[];
  readonly taxMinor: number;
  readonly taxAccountCodes?: readonly string[];
  readonly taxEntryIds?: readonly UUID[];
}

export interface NetProfitBridgeStep {
  readonly stepCode: BridgeStepCode;
  readonly labelTr: string;
  readonly labelEn: string;
  readonly deltaMinor: number;
  readonly runningTotalMinor: number;
  readonly isSubtotal: boolean;
  readonly includedDescriptionTr: string;
  readonly includedDescriptionEn: string;
  readonly accountCodes: readonly string[];
  readonly sourceJournalEntryIds: readonly UUID[];
  readonly currency: CurrencyCode;
}

export interface NetProfitBridgeReport {
  readonly steps: readonly NetProfitBridgeStep[];
  readonly totalRevenueMinor: number;
  readonly departmentalExpenseMinor: number;
  readonly undistributedExpenseMinor: number;
  readonly gopMinor: number;
  readonly ebitdaMinor: number;
  readonly netProfitMinor: number;
  readonly currency: CurrencyCode;
}

export interface DataFinalityBreakdown {
  readonly status: DataFinalityStatus;
  readonly isPeriodClosed: boolean;
  readonly openPeriodCodes: readonly string[];
  readonly unclosedBusinessDates: readonly BusinessDate[];
  readonly finalizedRevenueMinor: number;
  readonly estimatedRevenueMinor: number;
  readonly finalizedGopMinor: number;
  readonly estimatedGopMinor: number;
  readonly finalizedNetProfitMinor: number;
  readonly estimatedNetProfitMinor: number;
  readonly warningTr: string | null;
  readonly warningEn: string | null;
  readonly currency: CurrencyCode;
}

export type LeakRadarCategory =
  | "STOCK_VARIANCE"
  | "ENERGY_ANOMALY"
  | "CANCELLATION_OVERRIDE"
  | "CASH_VARIANCE";

export type LeakSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface LeakRadarSignalInput {
  readonly id: UUID;
  readonly category: LeakRadarCategory;
  readonly titleTr: string;
  readonly titleEn: string;
  readonly descriptionTr: string;
  readonly descriptionEn: string;
  readonly impactMinor: number;
  readonly currency: CurrencyCode;
  readonly eventCount: number;
  readonly thresholdCount: number;
  readonly sourceModuleRoute: string;
  readonly sourceRecordId: string;
  readonly detectedAtUtc: Date;
}

export interface LeakRadarAlert extends LeakRadarSignalInput {
  readonly severity: LeakSeverity;
  readonly exceedsThreshold: boolean;
}

export interface LeakRadarSummary {
  readonly totalEstimatedImpactMinor: number;
  readonly criticalCount: number;
  readonly highCount: number;
  readonly alerts: readonly LeakRadarAlert[];
  readonly currency: CurrencyCode;
}

export interface DashboardFxRate {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId?: UUID;
  readonly fromCurrency: CurrencyCode;
  readonly toCurrency: CurrencyCode;
  /** 10_000 = 1.0000 (ör. 1 EUR = 36.50 TRY => 365_000) */
  readonly rateScaled10000: number;
  readonly effectiveDate: BusinessDate;
  readonly version: number;
}

export interface PropertyComparisonInput {
  readonly propertyId: UUID;
  readonly propertyCode: string;
  readonly propertyName: string;
  readonly kpis: ExecutiveKpiSnapshot;
  readonly leakImpactMinor: number;
  readonly finalityStatus: DataFinalityStatus;
}

export interface MultiPropertyComparisonRow {
  readonly propertyId: UUID;
  readonly propertyCode: string;
  readonly propertyName: string;
  readonly originalCurrency: CurrencyCode;
  readonly reportingCurrency: CurrencyCode;
  readonly fxRateScaled10000: number;
  readonly occBps: number;
  readonly adrMinor: number;
  readonly revParMinor: number;
  readonly tRevParMinor: number;
  readonly totalRevenueMinor: number;
  readonly gopMinor: number;
  readonly gopParMinor: number;
  readonly netProfitMinor: number;
  readonly leakImpactMinor: number;
  readonly finalityStatus: DataFinalityStatus;
}

export type ExecutiveReportFormat = "PDF" | "EXCEL";
export type ExecutiveScheduleFrequency = "DAILY" | "WEEKLY" | "MONTHLY";

export interface ExecutiveEmailSchedule {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly recipientEmails: readonly string[];
  readonly frequency: ExecutiveScheduleFrequency;
  readonly format: ExecutiveReportFormat;
  readonly includeLeakRadar: boolean;
  readonly includeMultiProperty: boolean;
  readonly sendHourUtc: number;
  readonly isActive: boolean;
  readonly lastSentAtUtc: Date | null;
  readonly version: number;
}
