import type { BusinessDate, Money } from "@/domain/shared/types";

export type PackageTierCode = "TEMEL" | "PRO" | "KURUMSAL";

export type PilotPhaseStatus = "BASELINE" | "PARALLEL_RUN" | "LIVE" | "ROLLED_BACK";

export type OnboardingRoleCode =
  | "TENANT_ADMIN"
  | "PROPERTY_MANAGER"
  | "FRONT_DESK"
  | "HOUSEKEEPING"
  | "POS_CASHIER"
  | "ACCOUNTANT";

export interface PackageTier {
  readonly code: PackageTierCode;
  readonly nameTr: string;
  readonly nameEn: string;
  readonly taglineTr: string;
  readonly taglineEn: string;
  readonly monthlyPricePerRoomMinor: number;
  readonly minMonthlyMinor: number;
  readonly currency: "TRY";
  readonly maxProperties: number | null;
  readonly includedModules: readonly string[];
  readonly highlightsTr: readonly string[];
  readonly highlightsEn: readonly string[];
}

export interface ModuleShowcaseItem {
  readonly id: string;
  readonly order: number;
  readonly nameTr: string;
  readonly nameEn: string;
  readonly accentHex: string;
  readonly summaryTr: string;
  readonly summaryEn: string;
  readonly heroComponentTr: string;
  readonly heroComponentEn: string;
  readonly route: string;
  readonly screenshotCaptionTr: string;
  readonly screenshotCaptionEn: string;
}

export interface DemoLeadRequest {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly hotelName: string;
  readonly contactName: string;
  readonly contactEmail: string;
  readonly contactPhone: string;
  readonly roomCount: number;
  readonly interestedPackage: PackageTierCode;
  readonly notes: string;
  readonly status: "NEW" | "CONTACTED" | "DEMO_SCHEDULED";
  readonly createdAtUtc: string;
}

export interface RoiInputs {
  readonly roomCount: number;
  readonly currentOccupancyPct: number;
  readonly currentAdrMinor: number;
  readonly monthlyFbRevenueMinor: number;
  readonly monthlyEnergyCostMinor: number;
  readonly currentFoodWastePct: number;
  readonly monthlyClosingHours: number;
  readonly selectedPackage: PackageTierCode;
}

export interface RoiAssumption {
  readonly key: string;
  readonly labelTr: string;
  readonly labelEn: string;
  readonly valueText: string;
}

export interface RoiResult {
  readonly currency: "TRY";
  readonly monthlySoftwareCostMinor: number;
  readonly monthlyRmsRevParGainMinor: number;
  readonly monthlyFbWasteSavingMinor: number;
  readonly monthlyEnergySavingMinor: number;
  readonly monthlyLaborSavingMinor: number;
  readonly totalMonthlyBenefitMinor: number;
  readonly netMonthlyGainMinor: number;
  readonly annualNetGainMinor: number;
  readonly paybackDays: number;
  readonly roiPercent: number;
  readonly assumptions: readonly RoiAssumption[];
}

export interface MonthlyDemoSnapshot {
  readonly month: string; // YYYY-MM
  readonly occupancyPct: number;
  readonly adrMinor: number;
  readonly revparMinor: number;
  readonly roomRevenueMinor: number;
  readonly fbRevenueMinor: number;
  readonly fbCostPct: number;
  readonly energyCostMinor: number;
  readonly netProfitMinor: number;
}

export interface DemoResetRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly triggeredByUserId: string;
  readonly triggeredAtUtc: string;
  readonly monthsGenerated: number;
  readonly totalReservationsSeeded: number;
  readonly totalFolioEntriesSeeded: number;
  readonly status: "COMPLETED" | "FAILED";
}

export interface RoleTourStep {
  readonly stepNumber: number;
  readonly titleTr: string;
  readonly titleEn: string;
  readonly descriptionTr: string;
  readonly descriptionEn: string;
  readonly targetRoute: string;
}

export interface RoleOnboardingGuide {
  readonly roleCode: OnboardingRoleCode;
  readonly roleNameTr: string;
  readonly roleNameEn: string;
  readonly quickStartMinutes: number;
  readonly steps: readonly RoleTourStep[];
  readonly checklistTr: readonly string[];
  readonly checklistEn: readonly string[];
}

export interface PilotBaselineMeasurement {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly label: string;
  readonly measuredAtDate: BusinessDate;
  readonly pilotStatus: PilotPhaseStatus;
  readonly fbWasteRateBps: number; // 100 bps = 1%
  readonly energyCostPerOccupiedRoomMinor: number;
  readonly adrMinor: number;
  readonly revparMinor: number;
  readonly monthCloseDurationMinutes: number;
  readonly parallelRunMatchRateBps: number; // 10000 = 100%
  readonly rollbackPlanReady: boolean;
  readonly rollbackTriggerNotes: string;
  readonly version: number;
}

export interface PilotDeltaReport {
  readonly fbWasteChangeBps: number;
  readonly energyPerRoomChangeMinor: number;
  readonly adrChangeMinor: number;
  readonly revparChangeMinor: number;
  readonly closeDurationSavedMinutes: number;
  readonly parallelRunReadyForCutover: boolean;
}

export interface PilotFeedbackEntry {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly authorUserId: string;
  readonly roleCode: OnboardingRoleCode;
  readonly moduleCode: string;
  readonly severity: "INFO" | "IMPROVEMENT" | "BLOCKER";
  readonly rating: 1 | 2 | 3 | 4 | 5;
  readonly comment: string;
  readonly status: "OPEN" | "TRIAGED" | "RESOLVED";
  readonly createdAtUtc: string;
}

export interface PresentationScenarioStep {
  readonly step: number;
  readonly minuteMark: string;
  readonly titleTr: string;
  readonly titleEn: string;
  readonly narrativeTr: string;
  readonly narrativeEn: string;
  readonly moduleRoute: string;
  readonly verificationKey: string;
}

export type ReadonlyMoney = Money;
