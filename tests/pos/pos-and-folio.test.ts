import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE7_DEMO_DATA } from "@/data/seed";
import { computeFolioBalances } from "@/domain/pos/pos-rules";
import type { AuthSubject } from "@/domain/rbac/can";
import type { BusinessDate } from "@/domain/shared/business-date";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryFolioService } from "@/service/pos/folio-service";
import { SimulatedPaymentAdapter } from "@/service/pos/payment-adapter";
import { InMemoryOutboxStore, InMemoryPosService } from "@/service/pos/pos-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const TENANT_ID = PHASE2_SEED.tenants[0]!.id;
const PROPERTY_ID = PHASE2_SEED.properties[0]!.id;
const BIZ_DATE = "2026-12-27" as BusinessDate;

const MANAGER_SUBJECT: AuthSubject = {
  userId: PHASE2_SEED.users[0]!.id,
  tenantId: TENANT_ID,
  activePropertyId: PROPERTY_ID,
  roleCode: "PROPERTY_MANAGER",
  departmentId: null,
  hasActiveShift: true
};

const CASHIER_SUBJECT: AuthSubject = {
  userId: "14000000-0000-4000-8000-000000000099",
  tenantId: TENANT_ID,
  activePropertyId: PROPERTY_ID,
  roleCode: "POS_CASHIER",
  departmentId: null,
  hasActiveShift: true
};

function setupPosSuite() {
  const auditStore = new InMemoryAuditStore();
  const idempotencyStore = new InMemoryIdempotencyStore();
  const outboxStore = new InMemoryOutboxStore();
  const paymentAdapter = new SimulatedPaymentAdapter();
  const folioService = new InMemoryFolioService(auditStore, idempotencyStore, paymentAdapter);
  const posService = new InMemoryPosService(
    auditStore,
    idempotencyStore,
    outboxStore,
    folioService
  );

  posService.seedCatalog({
    outlets: PHASE7_DEMO_DATA.outlets,
    categories: PHASE7_DEMO_DATA.categories,
    menuItems: PHASE7_DEMO_DATA.menuItems,
    tables: PHASE7_DEMO_DATA.tables
  });

  const shift = posService.openShift({
    subject: CASHIER_SUBJECT,
    tenantId: TENANT_ID,
    propertyId: PROPERTY_ID,
    outletId: PHASE7_DEMO_DATA.outlets[0]!.id,
    businessDate: BIZ_DATE,
    openingFloatMinor: 100_000,
    currency: "TRY"
  });

  return { auditStore, outboxStore, folioService, posService, shift };
}

describe("Faz 7: POS ve Dijital Folio İş Kuralları & Kabul Testleri", () => {
  it("dokunmatik satış, mutfak fişi ve adisyon bölme/birleştirme çalışır", () => {
    const { posService, shift } = setupPosSuite();

    const { order, kitchenTicket } = posService.createOrder({
      subject: CASHIER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      outletId: PHASE7_DEMO_DATA.outlets[0]!.id,
      shiftId: shift.id,
      businessDate: BIZ_DATE,
      tableId: PHASE7_DEMO_DATA.tables[0]!.id,
      items: [
        {
          menuItemId: PHASE7_DEMO_DATA.menuItems[0]!.id,
          quantity: 1,
          selectedOptionIds: ["opt-side-salad"]
        },
        {
          menuItemId: PHASE7_DEMO_DATA.menuItems[1]!.id,
          quantity: 1
        }
      ],
      idempotencyKey: "ord-split-1"
    });

    expect(kitchenTicket?.status).toBe("NEW");
    const ready = posService.advanceKitchenTicket({
      subject: CASHIER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      ticketId: kitchenTicket!.id,
      nextStatus: "PREPARING"
    });
    expect(ready.status).toBe("PREPARING");

    const { sourceOrder, newOrder } = posService.splitOrder({
      subject: CASHIER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      sourceOrderId: order.id,
      itemIdsToMove: [order.items[1]!.id]
    });
    expect(sourceOrder.items.length).toBe(1);
    expect(newOrder.items.length).toBe(1);

    const merged = posService.mergeOrders({
      subject: CASHIER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      targetOrderId: sourceOrder.id,
      sourceOrderId: newOrder.id
    });
    expect(merged.items.length).toBe(2);
    expect(merged.totalMinor).toBe(order.totalMinor);
  });

  it("indirimde gerekçe zorunludur; limit üstünde yönetici onayı gerekir", () => {
    const { posService, shift } = setupPosSuite();

    expect(() =>
      posService.createOrder({
        subject: MANAGER_SUBJECT,
        tenantId: TENANT_ID,
        propertyId: PROPERTY_ID,
        outletId: PHASE7_DEMO_DATA.outlets[0]!.id,
        shiftId: shift.id,
        businessDate: BIZ_DATE,
        items: [
          {
            menuItemId: PHASE7_DEMO_DATA.menuItems[0]!.id,
            quantity: 1,
            discountMinor: 5_000
          }
        ],
        idempotencyKey: "disc-no-reason"
      })
    ).toThrow(/gerekçe/i);

    expect(() =>
      posService.createOrder({
        subject: MANAGER_SUBJECT,
        tenantId: TENANT_ID,
        propertyId: PROPERTY_ID,
        outletId: PHASE7_DEMO_DATA.outlets[0]!.id,
        shiftId: shift.id,
        businessDate: BIZ_DATE,
        items: [
          {
            menuItemId: PHASE7_DEMO_DATA.menuItems[1]!.id,
            quantity: 1,
            discountMinor: 30_000
          }
        ],
        orderDiscountReason: "VIP misafir ikramı",
        idempotencyKey: "disc-over-limit"
      })
    ).toThrow(/onayı gereklidir/i);
  });

  it("odaya yazma aktif konaklama + limit doğrular, folio toplamı her zaman hareketlerin toplamına eşittir ve ters kayıt orijinali korur", () => {
    const { posService, folioService, outboxStore, auditStore, shift } = setupPosSuite();
    const resId = "55000000-0000-4000-8000-000000000001";

    const { order } = posService.createOrder({
      subject: MANAGER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      outletId: PHASE7_DEMO_DATA.outlets[0]!.id,
      shiftId: shift.id,
      businessDate: BIZ_DATE,
      items: [{ menuItemId: PHASE7_DEMO_DATA.menuItems[0]!.id, quantity: 1 }],
      idempotencyKey: "ord-room-1"
    });

    // Limit aşımı reddedilir
    expect(() =>
      posService.postOrderToRoom({
        subject: MANAGER_SUBJECT,
        tenantId: TENANT_ID,
        propertyId: PROPERTY_ID,
        orderId: order.id,
        reservationId: resId,
        roomChargeLimitMinor: 10_000,
        idempotencyKey: "room-limit-fail"
      })
    ).toThrow(/limiti aşılıyor/i);

    const posted = posService.postOrderToRoom({
      subject: MANAGER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      orderId: order.id,
      reservationId: resId,
      roomChargeLimitMinor: 500_000,
      idempotencyKey: "room-post-ok"
    });
    expect(posted.status).toBe("POSTED");

    const folio = folioService.getFolio(TENANT_ID, PROPERTY_ID, posted.folioId!);
    const companyWin = folioService.addWindow({
      subject: MANAGER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      folioId: folio.id,
      windowType: "COMPANY",
      label: "Firma Cari",
      companyName: "Pilot A.Ş."
    });

    folioService.transferBetweenWindows({
      subject: MANAGER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      folioId: folio.id,
      fromWindowId: folio.windows[0]!.id,
      toWindowId: companyWin.id,
      amountMinor: 20_000,
      description: "Kahvaltı aktarımı",
      businessDate: BIZ_DATE
    });

    // Kısmi dövizli tahsilat (EUR -> TRY, kur: 35.0000)
    folioService.recordFolioPayment({
      subject: MANAGER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      folioId: folio.id,
      windowId: folio.windows[0]!.id,
      method: "CARD",
      originalAmountMinor: 1_000,
      originalCurrency: "EUR",
      exchangeRateScaled: 350_000,
      providerTokenInput: "tok_vpos_98765",
      businessDate: BIZ_DATE,
      idempotencyKey: "pay-eur-1"
    });

    // Ters kayıt (iptal): orijinal kayıt silinmez
    const chargeEntry = folio.entries[0]!;
    posService.reversePostedOrder({
      subject: MANAGER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      orderId: posted.id,
      reason: "Misafir şikayeti nedeniyle iptal",
      idempotencyKey: "rev-order-1"
    });

    const latestFolio = folioService.getFolio(TENANT_ID, PROPERTY_ID, folio.id);
    expect(latestFolio.entries.some((e) => e.id === chargeEntry.id)).toBe(true);
    expect(latestFolio.entries.some((e) => e.reversedEntryId === chargeEntry.id)).toBe(true);

    // Kabul kriteri: Folio toplamı her zaman hareketlerin toplamına eşit
    const computed = computeFolioBalances(latestFolio.entries);
    const manualSum = latestFolio.entries.reduce((acc, e) => acc + e.signedAmountMinor, 0);
    expect(computed.totalBalanceMinor).toBe(manualSum);

    // Outbox olayları: sale.posted ve sale.reversed
    const events = outboxStore.listByTenant(TENANT_ID, PROPERTY_ID);
    expect(events.some((e) => e.eventType === "sale.posted")).toBe(true);
    expect(events.some((e) => e.eventType === "sale.reversed")).toBe(true);
    expect(auditStore.listByTenant(TENANT_ID).length).toBeGreaterThan(0);
  });

  it("kart numarası saklanmaz, çevrimdışı kuyruk idempotent eşitlenir ve vardiya kasa farkı hesaplanır", () => {
    const { posService, folioService, shift } = setupPosSuite();
    const folio = folioService.createWalkInFolio({
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      currency: "TRY"
    });

    expect(() =>
      folioService.recordFolioPayment({
        subject: CASHIER_SUBJECT,
        tenantId: TENANT_ID,
        propertyId: PROPERTY_ID,
        folioId: folio.id,
        method: "CARD",
        originalAmountMinor: 10_000,
        originalCurrency: "TRY",
        providerTokenInput: "4111222233334444",
        businessDate: BIZ_DATE,
        idempotencyKey: "pan-reject-1"
      })
    ).toThrow(/Ham kart numarası/i);

    posService.enqueueOfflineSale({
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      idempotencyKey: "offline-sale-1",
      outletId: PHASE7_DEMO_DATA.outlets[1]!.id,
      shiftId: shift.id,
      items: [{ menuItemId: PHASE7_DEMO_DATA.menuItems[2]!.id, quantity: 2 }],
      paymentMethod: "CASH"
    });

    const synced = posService.syncOfflineQueue({
      subject: CASHIER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      businessDate: BIZ_DATE
    });
    expect(synced.length).toBe(1);
    expect(synced[0]!.status).toBe("SYNCED");

    const closed = posService.closeShift({
      subject: CASHIER_SUBJECT,
      tenantId: TENANT_ID,
      propertyId: PROPERTY_ID,
      shiftId: shift.id,
      countedCashMinor: 125_000,
      expectedVersion: 1
    });
    expect(closed.status).toBe("CLOSED");
    expect(closed.varianceMinor).toBe(125_000 - closed.expectedCashMinor);
  });
});
