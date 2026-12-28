import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode, Money } from "@/domain/shared/money";
import type {
  PropertyScopedRecord as SharedPropertyScopedRecord,
  UUID
} from "@/domain/shared/types";

type PropertyScopedRecord = Omit<
  SharedPropertyScopedRecord,
  "createdAt" | "updatedAt" | "createdBy"
> & {
  readonly createdAt: string | Date;
  readonly updatedAt: string | Date;
  readonly createdBy?: UUID | null;
};

export type StockUnit = "KG" | "G" | "LT" | "ML" | "ADET" | "PORSIYON";

export type BaseStockUnit = "G" | "ML" | "ADET" | "PORSIYON";

export type NegativeStockPolicy = "BLOCK" | "WARN" | "APPROVE";

export type StockMovementType =
  | "PURCHASE_RECEIPT"
  | "SALE_DEDUCTION"
  | "SALE_REVERSAL"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "RETURN_TO_SUPPLIER"
  | "COMPLIMENTARY"
  | "STAFF_MEAL"
  | "WASTE"
  | "COUNT_ADJUSTMENT";

export type PurchaseRequisitionStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "ORDERED";
export type PurchaseOrderStatus = "OPEN" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED";
export type ThreeWayMatchStatus =
  | "MATCHED"
  | "QUANTITY_MISMATCH"
  | "PRICE_MISMATCH"
  | "BOTH_MISMATCH";
export type StockCountStatus = "OPEN" | "SUBMITTED" | "APPROVED" | "REJECTED";
export type VarianceTaskStatus = "OPEN" | "IN_REVIEW" | "RESOLVED";

export type MenuEngineeringCategory = "STAR" | "PLOWHORSE" | "PUZZLE" | "DOG";

export interface Warehouse extends PropertyScopedRecord {
  readonly code: string;
  readonly name: string;
  readonly isMain: boolean;
  readonly isActive: boolean;
}

export interface StockItem extends PropertyScopedRecord {
  readonly sku: string;
  readonly name: string;
  readonly category: string;
  readonly baseUnit: BaseStockUnit;
  readonly displayUnit: StockUnit;
  /** 1 porsiyonun temel birim karşılığı (ör. 1 porsiyon = 250 G) */
  readonly portionBaseQty: number;
  readonly minStockBaseQty: number;
  readonly currency: CurrencyCode;
  readonly isActive: boolean;
}

export interface WarehouseStockBalance {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly warehouseId: UUID;
  readonly stockItemId: UUID;
  readonly quantityBase: number;
  /** Ağırlıklı ortalama maliyet için toplam stok değeri (kuruş tamsayı) */
  readonly totalValueMinor: number;
  readonly currency: CurrencyCode;
  readonly version: number;
  readonly updatedAt: string;
}

export interface StockLot extends PropertyScopedRecord {
  readonly warehouseId: UUID;
  readonly stockItemId: UUID;
  readonly lotCode: string;
  readonly expiryDate: BusinessDate;
  readonly initialBaseQty: number;
  readonly remainingBaseQty: number;
  readonly unitCostTotalMinor: number;
  readonly currency: CurrencyCode;
  readonly receivedAt: string;
}

export interface StockMovement extends PropertyScopedRecord {
  readonly warehouseId: UUID;
  readonly stockItemId: UUID;
  readonly lotId: UUID | null;
  readonly movementType: StockMovementType;
  /** Pozitif: giriş, Negatif: çıkış (temel birim) */
  readonly deltaBaseQty: number;
  readonly totalCostMinor: number;
  readonly currency: CurrencyCode;
  readonly referenceType: string;
  readonly referenceId: UUID;
  readonly reversedMovementId: UUID | null;
  readonly reason: string | null;
  readonly businessDate: BusinessDate;
  readonly createdByUserId: UUID;
}

export interface RecipeAlternative {
  readonly stockItemId: UUID;
  readonly priority: number;
  readonly conversionFactorBps: number; // 10000 = 1:1
}

export interface RecipeIngredient {
  readonly id: UUID;
  readonly stockItemId: UUID | null;
  readonly subRecipeId: UUID | null;
  readonly netQuantity: number;
  readonly unit: StockUnit;
  /** Fire oranı baz puanı (ör. 1000 = %10 fire) */
  readonly wasteBps: number;
  readonly alternatives: readonly RecipeAlternative[];
}

export interface RecipeVersion {
  readonly versionNumber: number;
  readonly yieldPortions: number;
  readonly ingredients: readonly RecipeIngredient[];
  readonly effectiveFrom: string;
  readonly createdByUserId: UUID;
  readonly createdAt: string;
}

export interface Recipe extends PropertyScopedRecord {
  readonly code: string;
  readonly name: string;
  readonly posMenuItemId: UUID | null;
  readonly isSubRecipe: boolean;
  readonly activeVersion: number;
  readonly versions: readonly RecipeVersion[];
  readonly currency: CurrencyCode;
  readonly isActive: boolean;
}

export interface Supplier extends PropertyScopedRecord {
  readonly code: string;
  readonly name: string;
  readonly taxNumber: string;
  readonly isActive: boolean;
}

export interface PurchaseRequisitionLine {
  readonly stockItemId: UUID;
  readonly quantity: number;
  readonly unit: StockUnit;
  readonly estimatedUnitCostMinor: number;
}

export interface PurchaseRequisition extends PropertyScopedRecord {
  readonly requisitionNo: string;
  readonly warehouseId: UUID;
  readonly status: PurchaseRequisitionStatus;
  readonly lines: readonly PurchaseRequisitionLine[];
  readonly requestedByUserId: UUID;
  readonly approvedByUserId: UUID | null;
  readonly notes: string | null;
}

export interface PurchaseOrderLine {
  readonly stockItemId: UUID;
  readonly orderedBaseQty: number;
  readonly receivedBaseQty: number;
  readonly unitCostMinorPerThousandBase: number;
  readonly lineTotalMinor: number;
}

export interface PurchaseOrder extends PropertyScopedRecord {
  readonly orderNo: string;
  readonly supplierId: UUID;
  readonly warehouseId: UUID;
  readonly requisitionId: UUID | null;
  readonly status: PurchaseOrderStatus;
  readonly lines: readonly PurchaseOrderLine[];
  readonly currency: CurrencyCode;
  readonly totalAmountMinor: number;
  readonly createdByUserId: UUID;
  readonly approvedByUserId: UUID | null;
}

export interface GoodsReceiptLine {
  readonly stockItemId: UUID;
  readonly orderedBaseQty: number;
  readonly receivedBaseQty: number;
  readonly invoicedUnitTotalMinor: number;
  readonly lotCode: string;
  readonly expiryDate: BusinessDate;
  readonly quantityDiffBase: number;
  readonly priceDiffMinor: number;
}

export interface GoodsReceipt extends PropertyScopedRecord {
  readonly receiptNo: string;
  readonly purchaseOrderId: UUID;
  readonly warehouseId: UUID;
  readonly lines: readonly GoodsReceiptLine[];
  readonly currency: CurrencyCode;
  readonly receivedByUserId: UUID;
  readonly receivedAt: string;
}

export interface SupplierInvoice extends PropertyScopedRecord {
  readonly invoiceNo: string;
  readonly purchaseOrderId: UUID;
  readonly goodsReceiptId: UUID;
  readonly totalAmountMinor: number;
  readonly currency: CurrencyCode;
  readonly matchStatus: ThreeWayMatchStatus;
  readonly quantityVarianceBase: number;
  readonly priceVarianceMinor: number;
}

export interface StockCountLine {
  readonly stockItemId: UUID;
  readonly systemBaseQty: number | null; // Kör sayımda gizlenir
  readonly countedBaseQty: number;
  readonly varianceBaseQty: number;
  readonly varianceCostMinor: number;
}

export interface StockCount extends PropertyScopedRecord {
  readonly countNo: string;
  readonly warehouseId: UUID;
  readonly isBlind: boolean;
  readonly status: StockCountStatus;
  readonly lines: readonly StockCountLine[];
  readonly currency: CurrencyCode;
  readonly countedByUserId: UUID;
  readonly approvedByUserId: UUID | null;
  readonly businessDate: BusinessDate;
}

export interface TheoreticalVsActualVariance {
  readonly stockItemId: UUID;
  readonly stockItemName: string;
  readonly baseUnit: BaseStockUnit;
  readonly openingBaseQty: number;
  readonly purchasesBaseQty: number;
  readonly closingBaseQty: number;
  readonly actualConsumptionBaseQty: number;
  readonly theoreticalConsumptionBaseQty: number;
  readonly varianceBaseQty: number;
  readonly varianceCostMinor: number;
  readonly variancePercentBps: number;
  readonly thresholdExceeded: boolean;
  readonly currency: CurrencyCode;
}

export interface VarianceTask extends PropertyScopedRecord {
  readonly stockItemId: UUID;
  readonly warehouseId: UUID;
  readonly businessDate: BusinessDate;
  readonly varianceCostMinor: number;
  readonly currency: CurrencyCode;
  readonly assigneeUserId: UUID | null;
  readonly status: VarianceTaskStatus;
  readonly notes: string | null;
}

export interface MenuEngineeringItemInput {
  readonly posMenuItemId: UUID;
  readonly name: string;
  readonly unitsSold: number;
  readonly sellingPriceMinor: number;
  readonly unitCostMinor: number;
}

export interface MenuEngineeringItemResult extends MenuEngineeringItemInput {
  readonly unitMarginMinor: number;
  readonly totalMarginMinor: number;
  readonly popularityShareBps: number;
  readonly category: MenuEngineeringCategory;
}

export interface PropertyFbConfig {
  readonly negativeStockPolicy: NegativeStockPolicy;
  readonly expiryAlertDays: number;
  readonly varianceThresholdBps: number; // ör. 500 = %5
  readonly varianceThresholdMinor: number; // ör. 50_000 = 500 TL
  readonly defaultCurrency: CurrencyCode;
}

export interface ExpiringLotAlert {
  readonly lotId: UUID;
  readonly warehouseId: UUID;
  readonly stockItemId: UUID;
  readonly lotCode: string;
  readonly expiryDate: BusinessDate;
  readonly daysRemaining: number;
  readonly remainingBaseQty: number;
}

export interface FefoAllocationResult {
  readonly lotId: UUID;
  readonly lotCode: string;
  readonly allocatedBaseQty: number;
}

export interface CostedRecipeResult {
  readonly totalCostMinor: number;
  readonly costPerPortionMinor: number;
  readonly currency: CurrencyCode;
}

export interface MoneySummary {
  readonly total: Money;
}
