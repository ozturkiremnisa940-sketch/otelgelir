import {
  createMoney,
  multiplyMoneyBps,
  type CurrencyCode,
  type RoundingMode
} from "@/domain/shared/money";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { UUID } from "@/domain/shared/types";
import type {
  FolioEntry,
  KitchenTicketStatus,
  PosOrderItem,
  TaxGroup
} from "@/domain/pos/types";

/**
 * Tek bir POS satırının (birim fiyat + seçenekler) adet, indirim ve vergi dahil tutarını hesaplar.
 * Tüm hesaplamalar kuruş (minor unit) tamsayı ile yapılır; float yasaktır.
 */
export function computePosLineAmounts(params: {
  readonly unitPriceMinor: number;
  readonly optionsTotalMinor: number;
  readonly quantity: number;
  readonly discountMinor: number;
  readonly taxRateBps: number;
  readonly currency: CurrencyCode;
  readonly rounding?: RoundingMode;
}): {
  readonly lineSubtotalMinor: number;
  readonly netAfterDiscountMinor: number;
  readonly taxMinor: number;
  readonly lineTotalMinor: number;
} {
  if (!Number.isSafeInteger(params.quantity) || params.quantity <= 0) {
    throw new Error(`Geçersiz ürün adedi: ${params.quantity}`);
  }
  if (!Number.isSafeInteger(params.discountMinor) || params.discountMinor < 0) {
    throw new Error(`Geçersiz indirim tutarı: ${params.discountMinor}`);
  }

  const perUnitMinor = params.unitPriceMinor + params.optionsTotalMinor;
  const lineSubtotalMinor = perUnitMinor * params.quantity;
  if (params.discountMinor > lineSubtotalMinor) {
    throw new Error("Satır indirimi satır ara toplamını aşamaz");
  }

  const netAfterDiscountMinor = lineSubtotalMinor - params.discountMinor;
  const taxMoney = multiplyMoneyBps(
    createMoney(netAfterDiscountMinor, params.currency),
    params.taxRateBps,
    params.rounding ?? "HALF_UP"
  );
  const taxMinor = taxMoney.amountMinor;
  const lineTotalMinor = netAfterDiscountMinor + taxMinor;

  return {
    lineSubtotalMinor,
    netAfterDiscountMinor,
    taxMinor,
    lineTotalMinor
  };
}

/**
 * Sipariş toplamlarını satırlardan deterministik olarak hesaplar.
 */
export function computePosOrderTotals(items: readonly PosOrderItem[]): {
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
} {
  let subtotalMinor = 0;
  let discountMinor = 0;
  let taxMinor = 0;
  let totalMinor = 0;

  for (const item of items) {
    subtotalMinor += item.lineSubtotalMinor;
    discountMinor += item.discountMinor;
    taxMinor += item.taxMinor;
    totalMinor += item.lineTotalMinor;
  }

  return {
    subtotalMinor,
    discountMinor,
    taxMinor,
    totalMinor
  };
}

/**
 * Geçerli tarihteki vergi grubunu tesis yapılandırmasından çözer (kod içine vergi oranı gömülmez).
 */
export function resolveTaxRateBps(
  taxGroups: readonly TaxGroup[],
  taxGroupCode: string,
  businessDate: BusinessDate
): number {
  const candidates = taxGroups
    .filter((g) => g.code === taxGroupCode && g.effectiveFrom <= businessDate)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

  if (candidates.length === 0) {
    const fallback = taxGroups.find((g) => g.code === taxGroupCode);
    if (!fallback) {
      throw new Error(`Vergi grubu bulunamadı: ${taxGroupCode}`);
    }
    return fallback.rateBps;
  }

  return candidates[0]!.rateBps;
}

/**
 * İndirim / override kuralı:
 * - İndirim > 0 ise gerekçe zorunludur.
 * - Limit üstü indirimde onaylayan yönetici zorunludur.
 */
export function assertValidDiscountOrOverride(params: {
  readonly amountMinor: number;
  readonly reason?: string;
  readonly approvalLimitMinor: number;
  readonly approvedBy?: UUID;
  readonly requestedBy: UUID;
}): void {
  if (params.amountMinor <= 0) return;

  if (!params.reason || params.reason.trim().length < 3) {
    throw new Error("İndirim veya fiyat override işlemi için gerekçe zorunludur");
  }

  if (params.amountMinor > params.approvalLimitMinor) {
    if (!params.approvedBy) {
      throw new Error(
        `Limit üstü indirim (${params.amountMinor} > ${params.approvalLimitMinor}) için yönetici onayı gereklidir`
      );
    }
    if (params.approvedBy === params.requestedBy) {
      throw new Error("Kullanıcı kendi limit üstü indirim talebini onaylayamaz");
    }
  }
}

/**
 * Odaya yazma (Room Charge) doğrulaması:
 * - Konaklama aktif (CHECKED_IN) olmalıdır.
 * - Mevcut folio bakiyesi + yeni tutar oda kredi limitini aşmamalıdır.
 */
export function assertRoomChargeAllowed(params: {
  readonly reservationStatus: string;
  readonly currentFolioBalanceMinor: number;
  readonly chargeAmountMinor: number;
  readonly roomChargeLimitMinor: number;
}): void {
  if (params.reservationStatus !== "CHECKED_IN") {
    throw new Error(
      `Odaya yazma yalnızca aktif (CHECKED_IN) konaklamalar için yapılabilir. Mevcut durum: ${params.reservationStatus}`
    );
  }
  if (!Number.isSafeInteger(params.chargeAmountMinor) || params.chargeAmountMinor <= 0) {
    throw new Error("Odaya yazılacak tutar pozitif tam sayı olmalıdır");
  }
  const projectedBalance = params.currentFolioBalanceMinor + params.chargeAmountMinor;
  if (projectedBalance > params.roomChargeLimitMinor) {
    throw new Error(
      `Oda harcama limiti aşılıyor: ${projectedBalance} > ${params.roomChargeLimitMinor}`
    );
  }
}

/**
 * İptal ve iade yalnızca ters kayıtla yapılır; orijinal kayıt asla değiştirilmez veya silinmez.
 */
export function buildFolioReversalEntry(params: {
  readonly id: UUID;
  readonly originalEntry: FolioEntry;
  readonly reason: string;
  readonly createdBy: UUID;
  readonly businessDate: BusinessDate;
  readonly createdAt: string;
}): FolioEntry {
  if (!params.reason || params.reason.trim().length < 3) {
    throw new Error("Ters kayıt (iptal/iade) için gerekçe zorunludur");
  }
  if (params.originalEntry.entryType === "REVERSAL") {
    throw new Error("Ters kaydın tekrar ters kaydı oluşturulamaz");
  }

  return {
    id: params.id,
    tenantId: params.originalEntry.tenantId,
    propertyId: params.originalEntry.propertyId,
    folioId: params.originalEntry.folioId,
    windowId: params.originalEntry.windowId,
    entryType: "REVERSAL",
    sourceModule: params.originalEntry.sourceModule,
    sourceRefId: params.originalEntry.sourceRefId,
    reversedEntryId: params.originalEntry.id,
    description: `TERS KAYIT: ${params.originalEntry.description} (${params.reason.trim()})`,
    signedAmountMinor: -params.originalEntry.signedAmountMinor,
    currency: params.originalEntry.currency,
    businessDate: params.businessDate,
    reason: params.reason.trim(),
    createdBy: params.createdBy,
    createdAt: params.createdAt
  };
}

/**
 * Folio toplamı her zaman hareketlerin toplamına eşittir.
 */
export function computeFolioBalances(entries: readonly FolioEntry[]): {
  readonly totalBalanceMinor: number;
  readonly totalChargesMinor: number;
  readonly totalPaymentsMinor: number;
  readonly byWindow: Record<string, number>;
} {
  let totalBalanceMinor = 0;
  let totalChargesMinor = 0;
  let totalPaymentsMinor = 0;
  const byWindow: Record<string, number> = {};

  for (const entry of entries) {
    totalBalanceMinor += entry.signedAmountMinor;
    byWindow[entry.windowId] = (byWindow[entry.windowId] ?? 0) + entry.signedAmountMinor;

    if (entry.signedAmountMinor >= 0) {
      totalChargesMinor += entry.signedAmountMinor;
    } else {
      totalPaymentsMinor += Math.abs(entry.signedAmountMinor);
    }
  }

  return {
    totalBalanceMinor,
    totalChargesMinor,
    totalPaymentsMinor,
    byWindow
  };
}

/**
 * Dövizli tahsilatta kur çarpanı (10000 = 1.0000) ile temel para birimine çevrim.
 */
export function convertCurrencyMinor(params: {
  readonly amountMinor: number;
  readonly fromCurrency: CurrencyCode;
  readonly toCurrency: CurrencyCode;
  readonly exchangeRateScaled: number;
  readonly rounding?: RoundingMode;
}): number {
  if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor < 0) {
    throw new Error(`Geçersiz tutar: ${params.amountMinor}`);
  }
  if (params.fromCurrency === params.toCurrency) {
    return params.amountMinor;
  }
  if (!Number.isSafeInteger(params.exchangeRateScaled) || params.exchangeRateScaled <= 0) {
    throw new Error(`Geçersiz kur çarpanı: ${params.exchangeRateScaled}`);
  }

  return multiplyMoneyBps(
    createMoney(params.amountMinor, params.toCurrency),
    params.exchangeRateScaled,
    params.rounding ?? "HALF_UP"
  ).amountMinor;
}

/**
 * Vardiya kasa sayımı ve fark hesabı.
 */
export function computeShiftCashVariance(params: {
  readonly openingFloatMinor: number;
  readonly cashPaymentsInMinor: number;
  readonly cashRefundsOutMinor: number;
  readonly countedCashMinor: number;
}): {
  readonly expectedCashMinor: number;
  readonly varianceMinor: number;
} {
  const expectedCashMinor =
    params.openingFloatMinor + params.cashPaymentsInMinor - params.cashRefundsOutMinor;
  const varianceMinor = params.countedCashMinor - expectedCashMinor;
  return { expectedCashMinor, varianceMinor };
}

const KITCHEN_TRANSITIONS: Record<KitchenTicketStatus, readonly KitchenTicketStatus[]> = {
  NEW: ["PREPARING"],
  PREPARING: ["READY"],
  READY: ["SERVED"],
  SERVED: []
};

export function canTransitionKitchenStatus(
  from: KitchenTicketStatus,
  to: KitchenTicketStatus
): boolean {
  return KITCHEN_TRANSITIONS[from].includes(to);
}
