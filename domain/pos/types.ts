import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode, RoundingMode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export type OutletType =
  | "RESTAURANT"
  | "BAR"
  | "MINIBAR"
  | "TRANSFER"
  | "SPA"
  | "EXTRA_SERVICE";

export interface TaxGroup {
  readonly code: string;
  readonly name: string;
  /** Baz puan: 1000 = %10, 2000 = %20 */
  readonly rateBps: number;
  readonly effectiveFrom: string;
}

export interface PosOutlet {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly name: string;
  readonly outletType: OutletType;
  readonly defaultTaxGroupCode: string;
  readonly isActive: boolean;
}

export interface PosCategory {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly outletId: UUID;
  readonly name: string;
  readonly sortOrder: number;
}

export interface PosMenuItemOption {
  readonly id: string;
  readonly name: string;
  readonly priceDeltaMinor: number;
  readonly currency: CurrencyCode;
}

export interface PosMenuItem {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly outletId: UUID;
  readonly categoryId: UUID;
  readonly sku: string;
  readonly name: string;
  readonly priceMinor: number;
  readonly currency: CurrencyCode;
  readonly taxGroupCode: string;
  readonly options: readonly PosMenuItemOption[];
  readonly sendToKitchen: boolean;
  readonly isActive: boolean;
}

export type PosTableStatus = "AVAILABLE" | "OCCUPIED" | "BILL_REQUESTED";

export interface PosTable {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly outletId: UUID;
  readonly tableNumber: string;
  readonly capacity: number;
  readonly status: PosTableStatus;
  readonly currentOrderId: UUID | null;
  readonly version?: number;
}

export type KitchenTicketStatus = "NEW" | "PREPARING" | "READY" | "SERVED";

export interface KitchenTicketItem {
  readonly orderItemId: UUID;
  readonly name: string;
  readonly quantity: number;
  readonly notes?: string;
}

export interface KitchenTicket {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly outletId: UUID;
  readonly orderId: UUID;
  readonly tableNumber: string;
  readonly items: readonly KitchenTicketItem[];
  readonly status: KitchenTicketStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type PosOrderStatus = "OPEN" | "POSTED" | "PARTIALLY_REVERSED" | "REVERSED";

export interface PosOrderItem {
  readonly id: UUID;
  readonly menuItemId: UUID;
  readonly name: string;
  readonly quantity: number;
  readonly unitPriceMinor: number;
  readonly optionsTotalMinor: number;
  readonly lineSubtotalMinor: number;
  readonly discountMinor: number;
  readonly taxRateBps: number;
  readonly taxMinor: number;
  readonly lineTotalMinor: number;
  readonly currency: CurrencyCode;
  readonly selectedOptionIds: readonly string[];
  readonly sendToKitchen: boolean;
  readonly notes?: string;
}

export interface PosOrder {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly outletId: UUID;
  readonly tableId: UUID | null;
  readonly tableNumber: string | null;
  readonly shiftId: UUID;
  readonly businessDate: BusinessDate;
  readonly status: PosOrderStatus;
  readonly items: readonly PosOrderItem[];
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
  readonly currency: CurrencyCode;
  readonly discountReason?: string;
  readonly discountApprovedBy?: UUID;
  readonly roomChargeReservationId?: UUID;
  readonly folioId?: UUID;
  readonly createdBy: UUID;
  readonly createdAt: string;
  readonly postedAt?: string;
  readonly version: number;
}

export type FolioWindowType = "GUEST" | "COMPANY" | "AGENCY";

export interface FolioWindow {
  readonly id: UUID;
  readonly folioId: UUID;
  readonly windowNumber: number;
  readonly windowType: FolioWindowType;
  readonly label: string;
  readonly companyName?: string;
  readonly taxId?: string;
}

export type FolioEntryType =
  | "CHARGE"
  | "PAYMENT"
  | "REVERSAL"
  | "TRANSFER_IN"
  | "TRANSFER_OUT";

export type FolioSourceModule = "PMS" | "POS" | "NIGHT_AUDIT";

export interface FolioEntry {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly folioId: UUID;
  readonly windowId: UUID;
  readonly entryType: FolioEntryType;
  readonly sourceModule: FolioSourceModule;
  readonly sourceRefId: string;
  readonly reversedEntryId?: UUID;
  readonly description: string;
  /**
   * İşaretli tutar (minor unit):
   * - CHARGE / TRANSFER_IN: pozitif (+)
   * - PAYMENT / TRANSFER_OUT: negatif (-)
   * - REVERSAL: orijinal kaydın ters işareti (-original.signedAmountMinor)
   * Kural: Folio bakiyesi her zaman tüm kayıtların signedAmountMinor toplamına eşittir.
   */
  readonly signedAmountMinor: number;
  readonly currency: CurrencyCode;
  readonly businessDate: BusinessDate;
  readonly reason?: string;
  readonly createdBy: UUID;
  readonly createdAt: string;
}

export type PaymentMethod = "CASH" | "CARD" | "BANK_TRANSFER" | "CORPORATE_AR" | "ROOM_CHARGE";

/**
 * Kural 9: Kart numarası asla saklanmaz; yalnızca ödeme sağlayıcısının token'ı ve onay kodu tutulur.
 */
export interface PaymentProviderToken {
  readonly providerName: string;
  readonly tokenId: string;
  readonly authCode: string;
  readonly status: "AUTHORIZED" | "CAPTURED" | "VOIDED" | "REFUNDED";
}

export interface FolioPayment {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly folioId: UUID;
  readonly windowId: UUID;
  readonly method: PaymentMethod;
  readonly originalAmountMinor: number;
  readonly originalCurrency: CurrencyCode;
  /** 10000 = 1.0000 kur çarpanı (ör. 350000 = 35.0000) */
  readonly exchangeRateScaled: number;
  readonly baseAmountMinor: number;
  readonly baseCurrency: CurrencyCode;
  readonly providerToken?: PaymentProviderToken;
  readonly receivedBy: UUID;
  readonly businessDate: BusinessDate;
  readonly createdAt: string;
}

export type FolioStatus = "OPEN" | "SETTLED";

export interface Folio {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly reservationId: UUID | null;
  readonly guestId: UUID | null;
  readonly currency: CurrencyCode;
  readonly status: FolioStatus;
  readonly windows: readonly FolioWindow[];
  readonly entries: readonly FolioEntry[];
  readonly payments: readonly FolioPayment[];
  readonly version: number;
}

export type PosShiftStatus = "OPEN" | "CLOSED";

export interface PosShift {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly outletId: UUID;
  readonly cashierUserId: UUID;
  readonly businessDate: BusinessDate;
  readonly openingFloatMinor: number;
  readonly expectedCashMinor: number;
  readonly countedCashMinor: number | null;
  readonly varianceMinor: number | null;
  readonly currency: CurrencyCode;
  readonly status: PosShiftStatus;
  readonly openedAt: string;
  readonly closedAt: string | null;
  readonly closingNotes?: string;
  readonly version: number;
}

export interface OfflinePosQueueItem {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly idempotencyKey: string;
  readonly outletId: UUID;
  readonly shiftId: UUID;
  readonly items: readonly {
    readonly menuItemId: UUID;
    readonly quantity: number;
    readonly selectedOptionIds?: readonly string[];
    readonly notes?: string;
  }[];
  readonly tableId?: UUID | null;
  readonly paymentMethod?: PaymentMethod;
  readonly status: "PENDING" | "SYNCED" | "FAILED";
  readonly createdAt: string;
  readonly syncedAt?: string;
  readonly errorMessage?: string;
}

export interface PropertyPosTaxConfig {
  readonly taxGroups: readonly TaxGroup[];
  readonly roundingMode: RoundingMode;
  readonly discountApprovalLimitMinor: number;
  readonly defaultRoomChargeLimitMinor: number;
}
