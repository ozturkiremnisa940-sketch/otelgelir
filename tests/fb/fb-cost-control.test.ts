import { describe, expect, it } from "vitest";
import { PHASE2_SEED } from "@/data/seed";
import {
  computeMenuEngineeringMatrix,
  computeTheoreticalVsActualVariance,
  convertToBaseUnit
} from "@/domain/fb/fb-rules";
import type { AuthSubject } from "@/domain/rbac/can";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryFbProcurementService } from "@/service/fb/fb-procurement-service";
import { InMemoryFbRecipeService } from "@/service/fb/fb-recipe-service";
import { InMemoryFbStockService } from "@/service/fb/fb-stock-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const TENANT_B = PHASE2_SEED.tenants[1]!.id;
const PROP_A = PHASE2_SEED.properties[0]!.id;
const PROP_B = PHASE2_SEED.properties[2]!.id;

const managerSubject: AuthSubject = {
  userId: PHASE2_SEED.users[0]!.id,
  tenantId: TENANT_A,
  roleCode: "PROPERTY_MANAGER",
  activePropertyId: PROP_A,
  departmentId: null,
  hasActiveShift: true,
  mfaVerified: true
};

const cashierSubject: AuthSubject = {
  userId: PHASE2_SEED.users[1]!.id,
  tenantId: TENANT_A,
  roleCode: "POS_CASHIER",
  activePropertyId: PROP_A,
  departmentId: null,
  hasActiveShift: true,
  mfaVerified: false
};

const tenantBManager: AuthSubject = {
  userId: "99000000-0000-4000-8000-000000000099",
  tenantId: TENANT_B,
  roleCode: "PROPERTY_MANAGER",
  activePropertyId: PROP_B,
  departmentId: null,
  hasActiveShift: true,
  mfaVerified: true
};

function createFbContext() {
  const audit = new InMemoryAuditStore();
  const idem = new InMemoryIdempotencyStore();
  const stock = new InMemoryFbStockService(audit, idem);
  const recipe = new InMemoryFbRecipeService(stock, audit, idem);
  const procurement = new InMemoryFbProcurementService(stock, audit, idem);
  return { audit, idem, stock, recipe, procurement };
}

describe("Faz 8: F&B Maliyet Kontrol", () => {
  it("kabul kriteri: örnek senaryoda teorik-fiili sapma elle hesapla kuruşu kuruşuna uyuyor", () => {
    // Elle hesap:
    // Açılış: 10.000 g (10 kg) Dana Bonfile = 800.000 kuruş (8.000 TL, yani 80 kuruş/g)
    // Satın alma: 5.000 g (5 kg) = 475.000 kuruş (4.750 TL)
    // Toplam havuz: 15.000 g = 1.275.000 kuruş -> ağırlıklı ort. = 85 kuruş/g
    // Kapanış sayımı: 9.800 g -> Fiili tüketim = 10.000 + 5.000 - 9.800 = 5.200 g
    // Teorik tüketim (25 porsiyon * 200 g): 5.000 g
    // Sapma miktarı: 5.200 - 5.000 = 200 g (kaçak)
    // Sapma tutarı: 200 g * 85 kuruş/g = 17.000 kuruş (170,00 TL)
    // Sapma oranı: 200 / 5.000 = %4 (400 bps)
    const result = computeTheoreticalVsActualVariance({
      stockItemId: "item-bonfile",
      stockItemName: "Dana Bonfile",
      baseUnit: "G",
      openingBaseQty: 10_000,
      purchasesBaseQty: 5_000,
      closingBaseQty: 9_800,
      theoreticalConsumptionBaseQty: 5_000,
      totalPoolValueMinor: 1_275_000,
      totalPoolBaseQty: 15_000,
      thresholdBps: 300,
      thresholdMinor: 20_000,
      currency: "TRY"
    });

    expect(result.actualConsumptionBaseQty).toBe(5_200);
    expect(result.varianceBaseQty).toBe(200);
    expect(result.varianceCostMinor).toBe(17_000);
    expect(result.variancePercentBps).toBe(400);
    expect(result.thresholdExceeded).toBe(true);
  });

  it("birim dönüşümleri (kg, g, lt, ml, adet, porsiyon) doğru çalışır", () => {
    expect(convertToBaseUnit(2.5, "KG", { baseUnit: "G", portionBaseQty: 200 })).toBe(2_500);
    expect(convertToBaseUnit(1.25, "LT", { baseUnit: "ML", portionBaseQty: 50 })).toBe(1_250);
    expect(convertToBaseUnit(3, "PORSIYON", { baseUnit: "G", portionBaseQty: 200 })).toBe(600);
    expect(convertToBaseUnit(12, "ADET", { baseUnit: "ADET", portionBaseQty: 1 })).toBe(12);
  });

  it("reçete + alt reçete + fire oranı + alternatif malzeme + versiyon snapshot + satış iptal ters hareketi", async () => {
    const { stock, recipe, audit } = createFbContext();

    const mainWh = stock.createWarehouse(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "ANA",
      name: "Ana Depo",
      isMain: true
    });

    const et = stock.createStockItem(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      sku: "ET-1",
      name: "Bonfile",
      category: "Et",
      baseUnit: "G",
      displayUnit: "KG",
      portionBaseQty: 200
    });
    const yag = stock.createStockItem(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      sku: "YAG-1",
      name: "Zeytinyağı",
      category: "Yağ",
      baseUnit: "ML",
      displayUnit: "LT",
      portionBaseQty: 20
    });
    const tereyag = stock.createStockItem(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      sku: "TER-1",
      name: "Tereyağı",
      category: "Süt",
      baseUnit: "G",
      displayUnit: "KG",
      portionBaseQty: 20
    });

    // Stok girişi: 1000 g Bonfile = 80.000 kuruş (80 kuruş/g), 500 g Tereyağı = 20.000 kuruş (40 kuruş/g)
    // Zeytinyağı stoğu 0 -> alternatif Tereyağı kullanılmalı!
    stock.receiveStockInternal({
      actorUserId: managerSubject.userId,
      tenantId: TENANT_A,
      propertyId: PROP_A,
      warehouseId: mainWh.id,
      stockItemId: et.id,
      quantityBase: 1_000,
      totalCostMinor: 80_000,
      lotCode: "LOT-1",
      expiryDate: "2026-12-30",
      movementType: "PURCHASE_RECEIPT",
      referenceType: "seed",
      referenceId: "00000000-0000-4000-8000-000000000001",
      businessDate: "2026-12-27"
    });
    stock.receiveStockInternal({
      actorUserId: managerSubject.userId,
      tenantId: TENANT_A,
      propertyId: PROP_A,
      warehouseId: mainWh.id,
      stockItemId: tereyag.id,
      quantityBase: 500,
      totalCostMinor: 20_000,
      lotCode: "LOT-2",
      expiryDate: "2026-12-29",
      movementType: "PURCHASE_RECEIPT",
      referenceType: "seed",
      referenceId: "00000000-0000-4000-8000-000000000002",
      businessDate: "2026-12-27"
    });

    const subSauce = recipe.createRecipe(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "SOS-1",
      name: "Sos",
      posMenuItemId: null,
      isSubRecipe: true,
      yieldPortions: 1,
      ingredients: [
        {
          stockItemId: yag.id,
          subRecipeId: null,
          netQuantity: 20,
          unit: "ML",
          wasteBps: 0,
          alternatives: [{ stockItemId: tereyag.id, priority: 1, conversionFactorBps: 10_000 }]
        }
      ]
    });

    const posMenuId = "83000000-0000-4000-8000-000000000001";
    const mainDish = recipe.createRecipe(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "REC-1",
      name: "Izgara Bonfile",
      posMenuItemId: posMenuId,
      yieldPortions: 1,
      ingredients: [
        {
          stockItemId: et.id,
          subRecipeId: null,
          netQuantity: 200,
          unit: "G",
          wasteBps: 1_000, // %10 fire -> 220 g brüt
          alternatives: []
        },
        {
          stockItemId: null,
          subRecipeId: subSauce.id,
          netQuantity: 1,
          unit: "PORSIYON",
          wasteBps: 0,
          alternatives: []
        }
      ]
    });

    // v1 ile satış düşümü: 220 g Bonfile (17.600 kr) + 20 g Tereyağı (800 kr) = 18.400 kr
    const orderId = "77000000-0000-4000-8000-000000000001";
    const snap1 = await recipe.deductForPosSale(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      warehouseId: mainWh.id,
      orderId,
      posMenuItemId: posMenuId,
      portions: 1,
      businessDate: "2026-12-27",
      idempotencyKey: "sale-1"
    });
    expect(snap1?.recipeVersion).toBe(1);
    expect(snap1?.totalCostMinor).toBe(18_400);
    expect(stock.getBalance(TENANT_A, PROP_A, mainWh.id, et.id).quantityBase).toBe(780);
    expect(stock.getBalance(TENANT_A, PROP_A, mainWh.id, tereyag.id).quantityBase).toBe(480);

    // Yeni versiyon v2 yayınla (gramaj 300 g olsun); geçmiş v1 satışı değişmez
    recipe.publishNewVersion(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      recipeId: mainDish.id,
      yieldPortions: 1,
      ingredients: [
        {
          stockItemId: et.id,
          subRecipeId: null,
          netQuantity: 300,
          unit: "G",
          wasteBps: 0,
          alternatives: []
        }
      ]
    });
    expect(recipe.getSaleSnapshot(orderId, posMenuId)?.recipeVersion).toBe(1);

    // Satış iptalinde ters hareket ile stok geri yüklenir
    await recipe.reverseForPosSale(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      orderId,
      posMenuItemId: posMenuId,
      businessDate: "2026-12-27",
      idempotencyKey: "rev-1"
    });
    expect(stock.getBalance(TENANT_A, PROP_A, mainWh.id, et.id).quantityBase).toBe(1_000);
    expect(stock.getBalance(TENANT_A, PROP_A, mainWh.id, tereyag.id).quantityBase).toBe(500);
    expect(audit.verifyChain().valid).toBe(true);
  });

  it("FEFO lot tüketimi, yaklaşan SKT alarmı, negatif stok politikası ve depo transferi", async () => {
    const { stock } = createFbContext();
    const wh1 = stock.createWarehouse(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "W1",
      name: "Ana Depo"
    });
    const wh2 = stock.createWarehouse(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "W2",
      name: "Mutfak"
    });
    const item = stock.createStockItem(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      sku: "LIM-1",
      name: "Limon",
      category: "Sebze",
      baseUnit: "ADET",
      displayUnit: "ADET"
    });

    // İki lot: LOT-ERKEN (2026-12-29) ve LOT-GEC (2027-01-15)
    stock.receiveStockInternal({
      actorUserId: managerSubject.userId,
      tenantId: TENANT_A,
      propertyId: PROP_A,
      warehouseId: wh1.id,
      stockItemId: item.id,
      quantityBase: 10,
      totalCostMinor: 1_000,
      lotCode: "LOT-GEC",
      expiryDate: "2027-01-15",
      movementType: "PURCHASE_RECEIPT",
      referenceType: "seed",
      referenceId: "00000000-0000-4000-8000-000000000010",
      businessDate: "2026-12-27"
    });
    stock.receiveStockInternal({
      actorUserId: managerSubject.userId,
      tenantId: TENANT_A,
      propertyId: PROP_A,
      warehouseId: wh1.id,
      stockItemId: item.id,
      quantityBase: 5,
      totalCostMinor: 500,
      lotCode: "LOT-ERKEN",
      expiryDate: "2026-12-29",
      movementType: "PURCHASE_RECEIPT",
      referenceType: "seed",
      referenceId: "00000000-0000-4000-8000-000000000011",
      businessDate: "2026-12-27"
    });

    // Yaklaşan SKT alarmı (7 gün eşiği) -> LOT-ERKEN yakalanır
    const alerts = stock.getExpiringLotAlerts(managerSubject, TENANT_A, PROP_A, "2026-12-27");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.lotCode).toBe("LOT-ERKEN");

    // Depolar arası transfer (6 adet): önce LOT-ERKEN (5), sonra LOT-GEC (1) tüketilir
    await stock.transferBetweenWarehouses(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      fromWarehouseId: wh1.id,
      toWarehouseId: wh2.id,
      stockItemId: item.id,
      quantity: 6,
      unit: "ADET",
      businessDate: "2026-12-27",
      idempotencyKey: "trf-1"
    });
    expect(stock.getBalance(TENANT_A, PROP_A, wh1.id, item.id).quantityBase).toBe(9);
    expect(stock.getBalance(TENANT_A, PROP_A, wh2.id, item.id).quantityBase).toBe(6);

    // Negatif stok politikası: BLOCK iken zayi çıkışı reddedilir
    await expect(
      stock.recordSpecialMovement(managerSubject, {
        tenantId: TENANT_A,
        propertyId: PROP_A,
        warehouseId: wh2.id,
        stockItemId: item.id,
        movementType: "WASTE",
        quantity: 20,
        unit: "ADET",
        reason: "Bozulma",
        businessDate: "2026-12-27",
        idempotencyKey: "waste-block"
      })
    ).rejects.toThrow("Negatif stok engellendi");
  });

  it("satın alma akışı, kısmi mal kabul, üçlü eşleşme, kör sayım ve menü mühendisliği", async () => {
    const { stock, procurement } = createFbContext();
    const wh = stock.createWarehouse(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "ANA",
      name: "Ana Depo"
    });
    const item = stock.createStockItem(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      sku: "ET-1",
      name: "Bonfile",
      category: "Et",
      baseUnit: "G",
      displayUnit: "KG"
    });
    const supplier = procurement.createSupplier(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "TED-1",
      name: "Anadolu Gıda",
      taxNumber: "1234567890"
    });

    const req = procurement.createRequisition(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      requisitionNo: "REQ-1",
      warehouseId: wh.id,
      lines: [{ stockItemId: item.id, quantity: 10, unit: "KG", estimatedUnitCostMinor: 80_000 }]
    });

    // Kendi talebini onaylayamaz
    expect(() =>
      procurement.decideRequisition(managerSubject, {
        tenantId: TENANT_A,
        propertyId: PROP_A,
        requisitionId: req.id,
        approve: true
      })
    ).toThrow("Kendi oluşturduğunuz");

    const po = procurement.createPurchaseOrder(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      orderNo: "PO-1",
      supplierId: supplier.id,
      warehouseId: wh.id,
      lines: [{ stockItemId: item.id, quantity: 10, unit: "KG", lineTotalMinor: 800_000 }]
    });

    // Kısmi teslim (6 kg)
    const gr = await procurement.receiveGoods(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      purchaseOrderId: po.id,
      receiptNo: "GR-1",
      businessDate: "2026-12-27",
      idempotencyKey: "gr-1",
      lines: [
        {
          stockItemId: item.id,
          receivedQuantity: 6,
          unit: "KG",
          totalCostMinor: 480_000,
          lotCode: "LOT-PO1",
          expiryDate: "2027-01-10"
        }
      ]
    });
    expect(gr.lines[0]!.quantityDiffBase).toBe(-4_000);

    // 3'lü eşleşme: miktar ve tutar farkı yakalanır
    const inv = procurement.recordSupplierInvoiceAndMatch(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      invoiceNo: "INV-1",
      purchaseOrderId: po.id,
      goodsReceiptId: gr.id,
      invoicedTotalMinor: 490_000
    });
    expect(inv.matchStatus).toBe("BOTH_MISMATCH");

    // Kör sayım başlatma: systemBaseQty gizlidir
    const blindCount = procurement.startStockCount(cashierSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      countNo: "CNT-1",
      warehouseId: wh.id,
      isBlind: true,
      stockItemIds: [item.id],
      businessDate: "2026-12-27"
    });
    expect(blindCount.lines[0]!.systemBaseQty).toBeNull();

    procurement.submitStockCount(cashierSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      countId: blindCount.id,
      countedLines: [{ stockItemId: item.id, countedQuantity: 5.5, unit: "KG" }]
    });

    // Kasiyer sayım farkını onaylayamaz (RBAC)
    expect(() =>
      procurement.approveStockCount(cashierSubject, {
        tenantId: TENANT_A,
        propertyId: PROP_A,
        countId: blindCount.id
      })
    ).toThrow();

    const approvedCount = procurement.approveStockCount(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      countId: blindCount.id
    });
    expect(approvedCount.status).toBe("APPROVED");
    expect(stock.getBalance(TENANT_A, PROP_A, wh.id, item.id).quantityBase).toBe(5_500);

    // Menü mühendisliği matrisi
    const matrix = computeMenuEngineeringMatrix([
      {
        posMenuItemId: "1",
        name: "Star Item",
        unitsSold: 100,
        sellingPriceMinor: 50_000,
        unitCostMinor: 10_000
      },
      {
        posMenuItemId: "2",
        name: "Dog Item",
        unitsSold: 10,
        sellingPriceMinor: 20_000,
        unitCostMinor: 15_000
      }
    ]);
    expect(matrix.find((m) => m.posMenuItemId === "1")?.category).toBe("STAR");
    expect(matrix.find((m) => m.posMenuItemId === "2")?.category).toBe("DOG");
  });

  it("kiracı izolasyonu: Tenant B, Tenant A depolarına ve stoklarına erişemez", () => {
    const { stock } = createFbContext();
    stock.createWarehouse(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A,
      code: "ANA",
      name: "Ana Depo"
    });

    expect(() => stock.listWarehouses(tenantBManager, TENANT_A, PROP_A)).toThrow(
      "Kiracı veya tesis kapsamı uyuşmazlığı"
    );
    expect(stock.listWarehouses(tenantBManager, TENANT_B, PROP_B)).toHaveLength(0);
  });
});
