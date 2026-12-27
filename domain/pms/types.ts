import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export type PhysicalRoomStatus = "CLEAN" | "DIRTY" | "INSPECTED" | "OOO" | "OOS";

export interface PmsRoomType {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly name: string;
  readonly baseCapacity: number;
  readonly maxCapacity: number;
  readonly baseRateMinor: number;
  readonly currency: CurrencyCode;
  readonly features: readonly string[];
  readonly defaultOverbookingLimit: number;
  readonly version: number;
}

export interface PmsPhysicalRoom {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly roomNumber: string;
  readonly roomTypeCode: string;
  readonly floor: number;
  readonly zone: string;
  readonly features: readonly string[];
  readonly status: PhysicalRoomStatus;
  readonly version: number;
}

export interface DailyInventoryRecord {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly physicalCount: number;
  readonly outOfOrderCount: number;
  readonly sellableCount: number;
  readonly soldCount: number;
  readonly overbookingLimit: number;
  readonly availableToSell: number;
  readonly version: number;
}

export type ReservationStatus =
  | "OPTION"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "CANCELLED"
  | "NO_SHOW";

export type SalesChannel =
  | "DIRECT"
  | "BOOKING_COM"
  | "EXPEDIA"
  | "CORPORATE"
  | "AGENCY"
  | "PHONE";

export type MarketSegment = "LEISURE" | "CORPORATE" | "GROUP" | "VIP" | "CREW";

export interface CancellationPolicy {
  readonly freeCancelUntilHoursBeforeCheckIn: number;
  readonly penaltyType: "FIRST_NIGHT" | "PERCENTAGE" | "FIXED";
  /** PERCENTAGE için basis points (10000 = %100), FIXED için minor unit */
  readonly penaltyValue: number;
  readonly noShowPenaltyBps: number;
}

export interface RatePlan {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly name: string;
  readonly baseRateMinor: number;
  readonly currency: CurrencyCode;
  readonly depositRequiredBps: number;
  readonly taxRateBps: number;
  readonly cancellationPolicy: CancellationPolicy;
  readonly isActive: boolean;
}

export interface NightlyRateBreakdown {
  readonly businessDate: BusinessDate;
  readonly ratePlanCode: string;
  readonly baseRateMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
  readonly currency: CurrencyCode;
}

export type DepositStatus = "NOT_REQUIRED" | "PENDING" | "PAID" | "REFUNDED" | "FORFEITED";

export interface DepositInfo {
  readonly requiredMinor: number;
  readonly paidMinor: number;
  readonly currency: CurrencyCode;
  readonly status: DepositStatus;
  readonly paidAt?: Date | null;
}

export interface GuestStaySummary {
  readonly reservationId: UUID;
  readonly confirmationCode: string;
  readonly propertyId: UUID;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly totalAmountMinor: number;
  readonly currency: CurrencyCode;
  readonly status: ReservationStatus;
}

export interface GuestProfile {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly nationality: string;
  readonly idNumberMasked: string;
  readonly vipLevel: "NONE" | "SILVER" | "GOLD" | "PLATINUM";
  readonly kvkkConsentGiven: boolean;
  readonly kvkkConsentAt: Date | null;
  readonly kvkkConsentVersion: string | null;
  readonly mergedIntoGuestId: UUID | null;
  readonly stayHistory: readonly GuestStaySummary[];
  readonly notes?: string | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface GroupBlockAllocation {
  readonly roomTypeCode: string;
  readonly blockedCount: number;
  readonly pickedUpCount: number;
}

export interface GroupBlock {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly groupName: string;
  readonly contactName: string;
  readonly contactEmail: string;
  readonly segment: MarketSegment;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly allocations: readonly GroupBlockAllocation[];
  readonly status: "TENTATIVE" | "DEFINITE" | "CANCELLED";
  readonly version: number;
  readonly createdAt: Date;
}

export interface Reservation {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly confirmationCode: string;
  readonly status: ReservationStatus;
  readonly channel: SalesChannel;
  readonly segment: MarketSegment;
  readonly roomTypeCode: string;
  readonly assignedRoomId: UUID | null;
  readonly assignedRoomNumber: string | null;
  readonly guestId: UUID;
  readonly guestName: string;
  readonly groupBlockId: UUID | null;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly nights: number;
  readonly adults: number;
  readonly children: number;
  readonly ratePlanCode: string;
  readonly nightlyRates: readonly NightlyRateBreakdown[];
  readonly totalAmountMinor: number;
  readonly currency: CurrencyCode;
  readonly deposit: DepositInfo;
  readonly cancellationPolicy: CancellationPolicy;
  readonly penaltyAppliedMinor: number;
  readonly optionExpiresAt: Date | null;
  readonly notes: string | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type ReservationChangeType =
  | "CREATED"
  | "MODIFIED"
  | "STATUS_CHANGED"
  | "ROOM_ASSIGNED"
  | "CANCELLED"
  | "NO_SHOW";

export interface ReservationChangeHistoryEntry {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly reservationId: UUID;
  readonly changeType: ReservationChangeType;
  readonly changedAt: Date;
  readonly businessDate: BusinessDate;
  readonly previousStatus: ReservationStatus | null;
  readonly newStatus: ReservationStatus;
  readonly previousNights: number;
  readonly newNights: number;
  readonly previousAmountMinor: number;
  readonly newAmountMinor: number;
  /** Pickup hesabı için net gece farkı */
  readonly nightsDelta: number;
  /** Pickup hesabı için net tutar farkı (minor unit) */
  readonly amountDeltaMinor: number;
  readonly actorUserId: UUID;
  readonly reason: string | null;
}

// --- Faz 6: Ön Büro, Housekeeping, Teknik Servis, Kayıp Eşya, KBS ve Gece Denetimi ---

export type IdDocumentType = "TCKN" | "PASSPORT" | "DRIVING_LICENSE";

export interface CheckInIdentityInfo {
  readonly idType: IdDocumentType;
  readonly idNumberMasked: string;
  readonly nationality: string;
  readonly dateOfBirth?: string | null;
  readonly documentExpiry?: string | null;
}

export type KbsSubmissionType = "CHECK_IN" | "CHECK_OUT" | "ROOM_MOVE";
export type KbsSubmissionStatus = "PENDING" | "SENT" | "ACKNOWLEDGED" | "FAILED";

export interface KbsSubmission {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly reservationId: UUID;
  readonly guestId: UUID;
  readonly roomNumber: string;
  readonly submissionType: KbsSubmissionType;
  readonly status: KbsSubmissionStatus;
  readonly idType: IdDocumentType;
  readonly idNumberMasked: string;
  readonly payloadSummary: Readonly<Record<string, unknown>>;
  readonly externalReference: string | null;
  readonly errorMessage: string | null;
  readonly submittedAt: Date | null;
  readonly createdAt: Date;
  readonly version: number;
}

export interface FolioBalanceSummary {
  readonly reservationId: UUID;
  readonly chargesMinor: number;
  readonly paymentsMinor: number;
  readonly balanceMinor: number;
  readonly currency: CurrencyCode;
  readonly hasOpenItems: boolean;
}

export type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type HousekeepingTaskType =
  | "CHECKOUT_CLEAN"
  | "STAYOVER_CLEAN"
  | "DEEP_CLEAN"
  | "INSPECTION"
  | "TURN_DOWN";

export type HousekeepingTaskStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "INSPECTED"
  | "CANCELLED";

export interface PhotoAttachment {
  readonly id: string;
  readonly url: string;
  readonly caption: string;
  readonly uploadedAt: Date;
}

export interface HousekeepingTask {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly roomId: UUID;
  readonly roomNumber: string;
  readonly floor: number;
  readonly zone: string;
  readonly taskType: HousekeepingTaskType;
  readonly priority: TaskPriority;
  readonly status: HousekeepingTaskStatus;
  readonly assignedToUserId: UUID | null;
  readonly assignedToName: string | null;
  readonly notes: string | null;
  readonly photoAttachments: readonly PhotoAttachment[];
  readonly createdAt: Date;
  readonly completedAt: Date | null;
  readonly inspectedBy: UUID | null;
  readonly version: number;
}

export type MaintenanceCategory = "PLUMBING" | "ELECTRICAL" | "HVAC" | "FURNITURE" | "OTHER";
export type MaintenanceStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export interface MaintenanceWorkOrder {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly roomId: UUID;
  readonly roomNumber: string;
  readonly title: string;
  readonly description: string;
  readonly category: MaintenanceCategory;
  readonly priority: TaskPriority;
  readonly status: MaintenanceStatus;
  readonly blocksRoomAsOoo: boolean;
  readonly photoUrls: readonly string[];
  readonly reportedBy: UUID;
  readonly assignedTo: string | null;
  readonly createdAt: Date;
  readonly resolvedAt: Date | null;
  readonly version: number;
}

export type LostAndFoundStatus = "FOUND" | "CLAIMED" | "DISPOSED";

export interface LostAndFoundItem {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly roomId: UUID | null;
  readonly roomNumber: string | null;
  readonly foundLocation: string;
  readonly itemName: string;
  readonly description: string;
  readonly category: string;
  readonly status: LostAndFoundStatus;
  readonly foundBy: UUID;
  readonly foundAt: Date;
  readonly claimedByGuestName: string | null;
  readonly claimedAt: Date | null;
  readonly notes: string | null;
  readonly version: number;
}

export type NightAuditStep =
  | "CHECK_OPEN_ITEMS"
  | "POST_ROOM_CHARGES"
  | "PROCESS_NO_SHOWS"
  | "CLOSE_BUSINESS_DATE";

export type NightAuditRunStatus = "RUNNING" | "FAILED" | "COMPLETED";

export interface NightAuditRun {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly businessDate: BusinessDate;
  readonly status: NightAuditRunStatus;
  readonly currentStep: NightAuditStep;
  readonly completedStepKeys: readonly string[];
  readonly postedRoomChargesCount: number;
  readonly postedRoomChargesMinor: number;
  readonly noShowProcessedCount: number;
  readonly currency: CurrencyCode;
  readonly startedBy: UUID;
  readonly startedAt: Date;
  readonly completedAt: Date | null;
  readonly lastError: string | null;
  readonly version: number;
}

export interface NightAuditPosting {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly nightAuditRunId: UUID;
  readonly businessDate: BusinessDate;
  readonly reservationId: UUID;
  readonly postingType: "ROOM_CHARGE" | "NO_SHOW_PENALTY";
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
  readonly idempotencyKey: string;
  readonly createdAt: Date;
}
