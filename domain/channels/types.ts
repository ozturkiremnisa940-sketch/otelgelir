import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export type ChannelProviderType = "CHANNEL_MANAGER" | "DIRECT_WEB";

export type ChannelCode = "ANATOLIA_CM" | "DIRECT_WEB" | "BOOKING_COM" | "EXPEDIA";

export type ChannelConnectionStatus = "HEALTHY" | "DEGRADED" | "OUTAGE" | "PAUSED";

export interface ChannelConnection {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly channelCode: ChannelCode;
  readonly channelName: string;
  readonly providerType: ChannelProviderType;
  /** Doğrudan OTA sertifikasyonu yerine tek channel manager üzerinden yönlendirme */
  readonly parentConnectionId: UUID | null;
  readonly directCertificationDeferred: boolean;
  readonly status: ChannelConnectionStatus;
  readonly commissionBps: number;
  readonly webhookSecret: string;
  readonly lastSyncAtUtc: Date | null;
  readonly consecutiveFailures: number;
  readonly version: number;
}

export interface ChannelRoomRateMapping {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly connectionId: UUID;
  readonly pmsRoomTypeCode: string;
  readonly pmsRatePlanCode: string;
  readonly externalRoomTypeId: string;
  readonly externalRatePlanId: string;
  readonly externalLabel: string;
  readonly commissionBps: number;
  readonly isActive: boolean;
  readonly version: number;
}

export type OutboundSyncType = "INVENTORY" | "RATE" | "RESTRICTION";

export type OutboundSyncStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "RETRY_WAIT"
  | "DEAD_LETTER";

export interface OutboundSyncPayload {
  readonly availableRooms?: number;
  readonly rateMinor?: number;
  readonly currency?: CurrencyCode;
  readonly stopSell?: boolean;
  readonly minLos?: number;
  readonly maxLos?: number;
  readonly closedToArrival?: boolean;
  readonly closedToDeparture?: boolean;
}

export interface OutboundSyncJob {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly connectionId: UUID;
  readonly syncType: OutboundSyncType;
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly payload: OutboundSyncPayload;
  readonly status: OutboundSyncStatus;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly nextRetryAtUtc: Date;
  readonly lastError: string | null;
  readonly createdAtUtc: Date;
  readonly updatedAtUtc: Date;
  readonly version: number;
}

export type InboundAction = "NEW" | "MODIFY" | "CANCEL";

export type InboundMessageStatus =
  | "PROCESSED"
  | "DUPLICATE_IGNORED"
  | "STALE_IGNORED"
  | "REJECTED_SIGNATURE"
  | "FAILED";

export interface InboundReservationPayload {
  readonly messageId: string;
  readonly channelCode: ChannelCode;
  readonly externalReservationId: string;
  readonly sequenceNumber: number;
  readonly action: InboundAction;
  readonly eventTimestampUtc: string;
  readonly guestFullName: string;
  readonly guestEmail: string;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly adults: number;
  readonly totalAmountMinor: number;
  readonly commissionMinor: number;
  readonly currency: CurrencyCode;
  readonly signature: string;
}

export interface InboundMessageLog {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly connectionId: UUID;
  readonly messageId: string;
  readonly channelCode: ChannelCode;
  readonly externalReservationId: string;
  readonly sequenceNumber: number;
  readonly action: InboundAction;
  readonly payloadHash: string;
  readonly status: InboundMessageStatus;
  readonly pmsReservationId: UUID | null;
  readonly reason: string;
  readonly receivedAtUtc: Date;
}

export type ChannelReservationStatus = "CONFIRMED" | "MODIFIED" | "CANCELLED";

export interface ChannelReservationRecord {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly channelCode: ChannelCode;
  readonly externalReservationId: string;
  readonly lastSequenceNumber: number;
  readonly lastEventTimestampUtc: string;
  readonly status: ChannelReservationStatus;
  readonly guestFullName: string;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly totalAmountMinor: number;
  readonly commissionMinor: number;
  readonly currency: CurrencyCode;
  readonly version: number;
  readonly updatedAtUtc: Date;
}

export type ReconciliationDiscrepancyType =
  | "INVENTORY_MISMATCH"
  | "RATE_MISMATCH"
  | "RESTRICTION_MISMATCH"
  | "MISSING_RESERVATION";

export type ReconciliationStatus = "OPEN" | "AUTO_HEALED" | "RESOLVED";

export interface ReconciliationSnapshotState {
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly availableRooms: number;
  readonly rateMinor: number;
  readonly stopSell: boolean;
  readonly minLos: number;
}

export interface ReconciliationItem {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly connectionId: UUID;
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly discrepancyType: ReconciliationDiscrepancyType;
  readonly pmsValue: string;
  readonly channelValue: string;
  readonly status: ReconciliationStatus;
  readonly detectedAtUtc: Date;
}

export interface ChannelNetRevenueSummary {
  readonly channelCode: ChannelCode;
  readonly channelName: string;
  readonly reservationCount: number;
  readonly grossRevenueMinor: number;
  readonly commissionMinor: number;
  readonly netRevenueMinor: number;
  readonly commissionBps: number;
  readonly currency: CurrencyCode;
}

export interface ChannelHealthSummary {
  readonly connectionId: UUID;
  readonly channelCode: ChannelCode;
  readonly channelName: string;
  readonly providerType: ChannelProviderType;
  readonly directCertificationDeferred: boolean;
  readonly status: ChannelConnectionStatus;
  readonly lastSyncAtUtc: Date | null;
  readonly pendingJobs: number;
  readonly retryWaitJobs: number;
  readonly deadLetterJobs: number;
  readonly openDiscrepancies: number;
}

export interface WebBookingNightlyRate {
  readonly businessDate: BusinessDate;
  readonly baseRateMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
}

export interface WebBookingQuote {
  readonly propertyId: UUID;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly nights: number;
  readonly adults: number;
  readonly nightlyRates: readonly WebBookingNightlyRate[];
  readonly subtotalMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
  readonly currency: CurrencyCode;
  readonly kvkkTextTr: string;
  readonly kvkkTextEn: string;
}

export interface WebBookingSubmitRequest {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly adults: number;
  readonly nightlyBaseRatesMinor: readonly number[];
  readonly taxRateBps: number;
  readonly currency: CurrencyCode;
  readonly guestFullName: string;
  readonly guestEmail: string;
  readonly guestPhone: string;
  readonly kvkkConsentAccepted: boolean;
  readonly locale: "tr" | "en";
  readonly paymentToken: string;
  readonly idempotencyKey: string;
}
