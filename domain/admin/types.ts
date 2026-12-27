import type { BusinessDate, CurrencyCode, UUID } from "@/domain/shared/types";
import type { RoleTemplateCode } from "@/domain/rbac/permissions";

export type ApprovalType =
  | "PRICE_CHANGE"
  | "FOLIO_OVERRIDE"
  | "REFUND"
  | "INVENTORY_VARIANCE"
  | "PAYMENT";

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "APPLIED";

export interface ApprovalRequest {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly type: ApprovalType;
  readonly status: ApprovalStatus;
  readonly title: string;
  readonly description: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly requesterUserId: UUID;
  readonly requesterName: string;
  readonly approverUserId: UUID | null;
  readonly approverName: string | null;
  readonly amountMinor: number | null;
  readonly currency: CurrencyCode;
  readonly payload: Record<string, unknown>;
  readonly decisionReason: string | null;
  readonly expiresAt: Date;
  readonly decidedAt: Date | null;
  readonly appliedAt: Date | null;
  readonly createdAt: Date;
  readonly version: number;
}

export type NotificationChannel = "IN_APP" | "EMAIL" | "BOTH";
export type NotificationPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface NotificationItem {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID | null;
  readonly recipientUserId: UUID;
  readonly channel: NotificationChannel;
  readonly priority: NotificationPriority;
  readonly title: string;
  readonly body: string;
  readonly category: string;
  readonly isRead: boolean;
  readonly emailStatus: "NOT_REQUIRED" | "QUEUED" | "SENT" | "FAILED";
  readonly actionUrl: string | null;
  readonly createdAt: Date;
  readonly readAt: Date | null;
}

export interface RoomTypeConfig {
  readonly code: string;
  readonly name: string;
  readonly baseCapacity: number;
  readonly maxCapacity: number;
  readonly baseRateMinor: number;
  readonly currency: CurrencyCode;
}

export interface RoomConfig {
  readonly roomNumber: string;
  readonly roomTypeCode: string;
  readonly floor: number;
  readonly status: "CLEAN" | "DIRTY" | "OUT_OF_ORDER";
}

export interface DepartmentConfig {
  readonly code: string;
  readonly name: string;
}

export interface TaxConfig {
  readonly code: string;
  readonly name: string;
  readonly rateBps: number;
  readonly effectiveFrom: BusinessDate;
}

export interface PropertyPolicyConfig {
  readonly checkInTime: string;
  readonly checkOutTime: string;
  readonly freeCancellationHours: number;
  readonly noShowPenaltyPercent: number;
  readonly roundingMode: "HALF_UP" | "HALF_EVEN";
  readonly timeZone: string;
  readonly currency: CurrencyCode;
}

export interface PropertyWizardConfig {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly propertyCode: string;
  readonly propertyName: string;
  readonly roomTypes: readonly RoomTypeConfig[];
  readonly rooms: readonly RoomConfig[];
  readonly departments: readonly DepartmentConfig[];
  readonly taxes: readonly TaxConfig[];
  readonly policies: PropertyPolicyConfig;
}

export type CsvImportKind = "ROOM" | "PRODUCT" | "ACCOUNT";

export interface CsvImportRowResult<T = Record<string, unknown>> {
  readonly rowNumber: number;
  readonly raw: Record<string, string>;
  readonly parsed: T | null;
  readonly errors: readonly string[];
  readonly isValid: boolean;
}

export interface CsvImportPreview<T = Record<string, unknown>> {
  readonly kind: CsvImportKind;
  readonly totalRows: number;
  readonly validCount: number;
  readonly errorCount: number;
  readonly rows: readonly CsvImportRowResult<T>[];
}

export type SubscriptionPlan = "STARTER" | "PRO" | "ENTERPRISE";

export type PlatformModuleCode =
  | "pms"
  | "pos"
  | "fb"
  | "finance"
  | "rms"
  | "channels"
  | "energy"
  | "dashboard"
  | "admin";

export interface TenantSubscription {
  readonly tenantId: UUID;
  readonly tenantName: string;
  readonly tenantSlug: string;
  readonly plan: SubscriptionPlan;
  readonly isActive: boolean;
  readonly enabledModules: readonly PlatformModuleCode[];
  readonly usage: {
    readonly propertiesCount: number;
    readonly roomsCount: number;
    readonly activeUsersCount: number;
    readonly monthlyReservations: number;
  };
  readonly updatedAt: Date;
  readonly version: number;
}

export interface UserMembershipSummary {
  readonly userId: UUID;
  readonly tenantId: UUID;
  readonly email: string;
  readonly fullName: string;
  readonly isActive: boolean;
  readonly mfaEnabled: boolean;
  readonly propertyId: UUID;
  readonly propertyName: string;
  readonly roleCode: RoleTemplateCode | string;
  readonly departmentCode: string | null;
  readonly invitedAt: Date;
}
