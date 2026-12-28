import type {
  BaseStockUnit,
  ExpiringLotAlert,
  FefoAllocationResult,
  MenuEngineeringCategory,
  MenuEngineeringItemInput,
  MenuEngineeringItemResult,
  NegativeStockPolicy,
  Recipe,
  StockItem,
  StockLot,
  StockUnit,
  TheoreticalVsActualVariance,
  ThreeWayMatchStatus
} from "@/domain/fb/types";
import { diffBusinessDays, type BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

/**
 * Tamsayı HALF_UP yuvarlama: round(numerator / divisor).
 */
export function divideRoundHalfUp(numerator: number, divisor: number): number {
  if (divisor <= 0) {
    throw new Error(`Bölen sıfırdan büyük olmalıdır: ${divisor}`);
  }
  const quotient = Math.trunc(numerator / divisor);
  const remainder = Math.abs(numerator % divisor);
  const sign = numerator < 0 ? -1 : 1;
  if (remainder * 2 >= divisor) {
    return quotient + sign;
  }
  return quotient;
}

/**
 * Birimi stok kartının temel birimine (G, ML, ADET, PORSIYON) dönüştürür.
 * Tüm stok hareketleri temel birimde tamsayı olarak saklanır.
 */
export function convertToBaseUnit(
  quantity: number,
  fromUnit: StockUnit,
  item: Pick<StockItem, "baseUnit" | "portionBaseQty">
): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error(`Geçersiz miktar: ${quantity}`);
  }

  if (fromUnit === item.baseUnit) {
    return Math.round(quantity);
  }

  if (fromUnit === "KG" && item.baseUnit === "G") {
    return Math.round(quantity * 1000);
  }
  if (fromUnit === "G" && item.baseUnit === "G") {
    return Math.round(quantity);
  }
  if (fromUnit === "LT" && item.baseUnit === "ML") {
    return Math.round(quantity * 1000);
  }
  if (fromUnit === "ML" && item.baseUnit === "ML") {
    return Math.round(quantity);
  }
  if (fromUnit === "PORSIYON") {
    if (item.baseUnit === "PORSIYON") {
      return Math.round(quantity);
    }
    if (item.portionBaseQty <= 0) {
      throw new Error("Porsiyon dönüşümü için portionBaseQty sıfırdan büyük olmalıdır");
    }
    return Math.round(quantity * item.portionBaseQty);
  }

  throw new Error(`Uyumsuz birim dönüşümü: ${fromUnit} -> ${item.baseUnit}`);
}

/**
 * Fire oranını (wasteBps: 1000 = %10) ekleyerek brüt tüketim miktarını hesaplar.
 * Formül: net + roundHalfUp(net * wasteBps / 10000)
 */
export function computeGrossBaseQty(netBaseQty: number, wasteBps: number): number {
  if (!Number.isSafeInteger(netBaseQty) || netBaseQty < 0) {
    throw new Error(`Net miktar negatif olmayan tamsayı olmalıdır: ${netBaseQty}`);
  }
  if (!Number.isSafeInteger(wasteBps) || wasteBps < 0 || wasteBps >= 10_000) {
    throw new Error(`Fire oranı 0..9999 bps aralığında olmalıdır: ${wasteBps}`);
  }
  if (wasteBps === 0 || netBaseQty === 0) {
    return netBaseQty;
  }
  return netBaseQty + divideRoundHalfUp(netBaseQty * wasteBps, 10_000);
}

/**
 * Hareketli ağırlıklı ortalama maliyet:
 * Mevcut toplam stok değerini (kuruş) ve miktarını kullanarak tüketilen miktarın maliyetini kuruş cinsinden hesaplar.
 */
export function computeWeightedAverageConsumeCostMinor(params: {
  readonly currentTotalValueMinor: number;
  readonly currentBaseQty: number;
  readonly consumeBaseQty: number;
}): number {
  const { currentTotalValueMinor, currentBaseQty, consumeBaseQty } = params;
  if (consumeBaseQty <= 0) {
    return 0;
  }
  if (currentBaseQty <= 0 || currentTotalValueMinor <= 0) {
    return 0;
  }
  if (consumeBaseQty >= currentBaseQty) {
    return currentTotalValueMinor;
  }
  return divideRoundHalfUp(currentTotalValueMinor * consumeBaseQty, currentBaseQty);
}

/**
 * Negatif stok politikası kontrolü.
 */
export function assertNegativeStockAllowed(params: {
  readonly policy: NegativeStockPolicy;
  readonly currentBaseQty: number;
  readonly deltaBaseQty: number; // negatif çıkış miktarı
  readonly managerApproved?: boolean;
}): { readonly warning: string | null } {
  const projected = params.currentBaseQty + params.deltaBaseQty;
  if (projected >= 0) {
    return { warning: null };
  }

  switch (params.policy) {
    case "BLOCK":
      throw new Error(
        `Negatif stok engellendi: mevcut=${params.currentBaseQty}, talep=${Math.abs(params.deltaBaseQty)}`
      );
    case "APPROVE":
      if (!params.managerApproved) {
        throw new Error(
          `Negatif stok için yönetici onayı gerekli: mevcut=${params.currentBaseQty}, proje=${projected}`
        );
      }
      return { warning: `Yönetici onayı ile negatif stok: ${projected}` };
    case "WARN":
      return { warning: `Negatif stok uyarısı: ${projected}` };
  }
}

/**
 * FEFO (First Expired, First Out): SKT'si en yakın olan lottan başlayarak tüketim dağıtımı yapar.
 */
export function allocateLotsFefo(
  lots: readonly StockLot[],
  requiredBaseQty: number
): readonly FefoAllocationResult[] {
  if (requiredBaseQty <= 0) {
    return [];
  }

  const sorted = [...lots]
    .filter((l) => l.remainingBaseQty > 0)
    .sort(
      (a, b) => a.expiryDate.localeCompare(b.expiryDate) || a.receivedAt.localeCompare(b.receivedAt)
    );

  let remaining = requiredBaseQty;
  const allocations: FefoAllocationResult[] = [];

  for (const lot of sorted) {
    if (remaining <= 0) break;
    const take = Math.min(lot.remainingBaseQty, remaining);
    allocations.push({
      lotId: lot.id,
      lotCode: lot.lotCode,
      allocatedBaseQty: take
    });
    remaining -= take;
  }

  return allocations;
}

/**
 * Yaklaşan SKT alarmlarını tespit eder.
 */
export function findExpiringLots(
  lots: readonly StockLot[],
  businessDate: BusinessDate,
  alertDays: number
): readonly ExpiringLotAlert[] {
  return lots
    .filter((l) => l.remainingBaseQty > 0)
    .map((lot) => ({
      lotId: lot.id,
      warehouseId: lot.warehouseId,
      stockItemId: lot.stockItemId,
      lotCode: lot.lotCode,
      expiryDate: lot.expiryDate,
      daysRemaining: diffBusinessDays(businessDate, lot.expiryDate),
      remainingBaseQty: lot.remainingBaseQty
    }))
    .filter((a) => a.daysRemaining <= alertDays)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export interface ExpandedIngredientRequirement {
  readonly stockItemId: UUID;
  readonly grossBaseQty: number;
  readonly usedAlternative: boolean;
}

/**
 * Reçete + alt reçeteleri özyinelemeli olarak açar; ana malzeme stoğu yetersizse öncelik sırasına göre alternatif malzemeye geçer.
 */
export function expandRecipeRequirements(params: {
  readonly recipe: Recipe;
  readonly versionNumber?: number;
  readonly portions: number;
  readonly recipesById: ReadonlyMap<UUID, Recipe>;
  readonly stockItemsById: ReadonlyMap<UUID, StockItem>;
  readonly availableStockByItemId: ReadonlyMap<UUID, number>;
  readonly visitedRecipeIds?: ReadonlySet<UUID>;
}): readonly ExpandedIngredientRequirement[] {
  const { recipe, portions, recipesById, stockItemsById, availableStockByItemId } = params;
  if (portions <= 0) {
    throw new Error(`Porsiyon sayısı pozitif olmalıdır: ${portions}`);
  }

  const visited = new Set(params.visitedRecipeIds ?? []);
  if (visited.has(recipe.id)) {
    throw new Error(`Döngüsel alt reçete tespit edildi: ${recipe.code}`);
  }
  visited.add(recipe.id);

  const targetVersionNumber = params.versionNumber ?? recipe.activeVersion;
  const version = recipe.versions.find((v) => v.versionNumber === targetVersionNumber);
  if (!version) {
    throw new Error(`Reçete versiyonu bulunamadı: ${recipe.code} v${targetVersionNumber}`);
  }

  const totals = new Map<UUID, { qty: number; usedAlternative: boolean }>();

  const addRequirement = (stockItemId: UUID, qty: number, usedAlternative: boolean) => {
    const existing = totals.get(stockItemId);
    totals.set(stockItemId, {
      qty: (existing?.qty ?? 0) + qty,
      usedAlternative: Boolean(existing?.usedAlternative || usedAlternative)
    });
  };

  for (const ing of version.ingredients) {
    // Ölçeklenmiş miktar = (ing.netQuantity * portions) / version.yieldPortions
    const scaledNetQty = (ing.netQuantity * portions) / version.yieldPortions;

    if (ing.subRecipeId) {
      const subRecipe = recipesById.get(ing.subRecipeId);
      if (!subRecipe) {
        throw new Error(`Alt reçete bulunamadı: ${ing.subRecipeId}`);
      }
      const subPortions = scaledNetQty;
      const subReqs = expandRecipeRequirements({
        recipe: subRecipe,
        portions: subPortions,
        recipesById,
        stockItemsById,
        availableStockByItemId,
        visitedRecipeIds: visited
      });
      for (const subReq of subReqs) {
        const withWaste = computeGrossBaseQty(subReq.grossBaseQty, ing.wasteBps);
        addRequirement(subReq.stockItemId, withWaste, subReq.usedAlternative);
      }
      continue;
    }

    if (!ing.stockItemId) {
      throw new Error(`Reçete satırında stockItemId veya subRecipeId olmalıdır: ${ing.id}`);
    }

    const primaryItem = stockItemsById.get(ing.stockItemId);
    if (!primaryItem) {
      throw new Error(`Stok kartı bulunamadı: ${ing.stockItemId}`);
    }

    const netBase = convertToBaseUnit(scaledNetQty, ing.unit, primaryItem);
    const grossBase = computeGrossBaseQty(netBase, ing.wasteBps);
    const primaryAvail = availableStockByItemId.get(primaryItem.id) ?? 0;

    if (primaryAvail >= grossBase || ing.alternatives.length === 0) {
      addRequirement(primaryItem.id, grossBase, false);
      continue;
    }

    // Öncelik sırasına göre alternatif kontrolü
    const sortedAlts = [...ing.alternatives].sort((a, b) => a.priority - b.priority);
    let selectedAltId: UUID | null = null;
    let selectedAltQty = grossBase;

    for (const alt of sortedAlts) {
      const altQty = divideRoundHalfUp(grossBase * alt.conversionFactorBps, 10_000);
      const altAvail = availableStockByItemId.get(alt.stockItemId) ?? 0;
      if (altAvail >= altQty) {
        selectedAltId = alt.stockItemId;
        selectedAltQty = altQty;
        break;
      }
    }

    if (selectedAltId) {
      addRequirement(selectedAltId, selectedAltQty, true);
    } else {
      addRequirement(primaryItem.id, grossBase, false);
    }
  }

  return Array.from(totals.entries()).map(([stockItemId, val]) => ({
    stockItemId,
    grossBaseQty: val.qty,
    usedAlternative: val.usedAlternative
  }));
}

/**
 * Sipariş – Mal Kabul – Fatura üçlü eşleşme (3-way match).
 */
export function evaluateThreeWayMatch(params: {
  readonly orderedBaseQty: number;
  readonly receivedBaseQty: number;
  readonly expectedTotalMinor: number;
  readonly invoicedTotalMinor: number;
}): {
  readonly status: ThreeWayMatchStatus;
  readonly quantityVarianceBase: number;
  readonly priceVarianceMinor: number;
} {
  const quantityVarianceBase = params.receivedBaseQty - params.orderedBaseQty;
  const priceVarianceMinor = params.invoicedTotalMinor - params.expectedTotalMinor;

  const qtyMismatch = quantityVarianceBase !== 0;
  const priceMismatch = priceVarianceMinor !== 0;

  let status: ThreeWayMatchStatus = "MATCHED";
  if (qtyMismatch && priceMismatch) {
    status = "BOTH_MISMATCH";
  } else if (qtyMismatch) {
    status = "QUANTITY_MISMATCH";
  } else if (priceMismatch) {
    status = "PRICE_MISMATCH";
  }

  return {
    status,
    quantityVarianceBase,
    priceVarianceMinor
  };
}

/**
 * Teorik – Fiili tüketim sapması hesabı.
 * Fiili Tüketim = Açılış + Satın Alma/Giriş - Kapanış
 * Sapma Miktarı = Fiili Tüketim - Teorik Tüketim (pozitif = kaçak/fazla tüketim)
 * Sapma Tutarı (kuruş) = roundHalfUp(Sapma Miktarı * Stok Değeri / Birim veya Birim Maliyet)
 */
export function computeTheoreticalVsActualVariance(params: {
  readonly stockItemId: UUID;
  readonly stockItemName: string;
  readonly baseUnit: BaseStockUnit;
  readonly openingBaseQty: number;
  readonly purchasesBaseQty: number;
  readonly closingBaseQty: number;
  readonly theoreticalConsumptionBaseQty: number;
  readonly totalPoolValueMinor: number;
  readonly totalPoolBaseQty: number;
  readonly thresholdBps: number;
  readonly thresholdMinor: number;
  readonly currency: CurrencyCode;
}): TheoreticalVsActualVariance {
  const actualConsumptionBaseQty =
    params.openingBaseQty + params.purchasesBaseQty - params.closingBaseQty;
  const varianceBaseQty = actualConsumptionBaseQty - params.theoreticalConsumptionBaseQty;

  const varianceCostMinor =
    params.totalPoolBaseQty > 0
      ? divideRoundHalfUp(params.totalPoolValueMinor * varianceBaseQty, params.totalPoolBaseQty)
      : 0;

  const variancePercentBps =
    params.theoreticalConsumptionBaseQty > 0
      ? divideRoundHalfUp(varianceBaseQty * 10_000, params.theoreticalConsumptionBaseQty)
      : varianceBaseQty === 0
        ? 0
        : 10_000;

  const thresholdExceeded =
    Math.abs(variancePercentBps) >= params.thresholdBps ||
    Math.abs(varianceCostMinor) >= params.thresholdMinor;

  return {
    stockItemId: params.stockItemId,
    stockItemName: params.stockItemName,
    baseUnit: params.baseUnit,
    openingBaseQty: params.openingBaseQty,
    purchasesBaseQty: params.purchasesBaseQty,
    closingBaseQty: params.closingBaseQty,
    actualConsumptionBaseQty,
    theoreticalConsumptionBaseQty: params.theoreticalConsumptionBaseQty,
    varianceBaseQty,
    varianceCostMinor,
    variancePercentBps,
    thresholdExceeded,
    currency: params.currency
  };
}

/**
 * Menü mühendisliği matrisi (Kasavana-Smith):
 * - Popülerlik eşiği: toplam satışların (%100 / ürün sayısı) * %70'i (7000 bps)
 * - Kârlılık eşiği: ağırlıklı ortalama birim katkı payı
 */
export function computeMenuEngineeringMatrix(
  items: readonly MenuEngineeringItemInput[]
): readonly MenuEngineeringItemResult[] {
  if (items.length === 0) {
    return [];
  }

  const totalUnitsSold = items.reduce((sum, i) => sum + i.unitsSold, 0);
  const totalMarginAll = items.reduce(
    (sum, i) => sum + (i.sellingPriceMinor - i.unitCostMinor) * i.unitsSold,
    0
  );

  const avgUnitMarginMinor =
    totalUnitsSold > 0 ? divideRoundHalfUp(totalMarginAll, totalUnitsSold) : 0;

  // Popülerlik eşiği (bps): (10000 / itemCount) * 0.70
  const popularityThresholdBps = divideRoundHalfUp(10_000 * 7_000, items.length * 10_000);

  return items.map((item) => {
    const unitMarginMinor = item.sellingPriceMinor - item.unitCostMinor;
    const totalMarginMinor = unitMarginMinor * item.unitsSold;
    const popularityShareBps =
      totalUnitsSold > 0 ? divideRoundHalfUp(item.unitsSold * 10_000, totalUnitsSold) : 0;

    const highProfit = unitMarginMinor >= avgUnitMarginMinor;
    const highPopularity = popularityShareBps >= popularityThresholdBps;

    let category: MenuEngineeringCategory;
    if (highProfit && highPopularity) {
      category = "STAR";
    } else if (!highProfit && highPopularity) {
      category = "PLOWHORSE";
    } else if (highProfit && !highPopularity) {
      category = "PUZZLE";
    } else {
      category = "DOG";
    }

    return {
      ...item,
      unitMarginMinor,
      totalMarginMinor,
      popularityShareBps,
      category
    };
  });
}
