import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE5_DEMO_DATA } from "@/data/seed";
import type { AuthSubject } from "@/domain/rbac/can";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryFolioGateway } from "@/service/pms/front-desk-service";
import { InMemoryGuestService } from "@/service/pms/guest-service";
import { InMemoryHousekeepingService } from "@/service/pms/housekeeping-service";
import { InMemoryInventoryService } from "@/service/pms/inventory-service";
import { InMemoryNightAuditService } from "@/service/pms/night-audit-service";
import { InMemoryReservationService } from "@/service/pms/reservation-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

describe("Faz 6 — Housekeeping, Teknik Servis, Kayıp Eşya ve Gece Denetimi", () => {
  const tenantId = PHASE2_SEED.tenants[0]!.id;
  const propertyId = PHASE2_SEED.properties[0]!.id;
  const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };

  const managerUser: AuthSubject = {
    userId: "14000000-0000-4000-8000-000000000001",
    tenantId,
    activePropertyId: propertyId,
    departmentId: "dept-hk",
    role: "PROPERTY_MANAGER",
    hasActiveShift: true,
    mfaVerified: true
  };

  const hkUser: AuthSubject = {
    userId: "14000000-0000-4000-8000-000000000003",
    tenantId,
    activePropertyId: propertyId,
    departmentId: "dept-hk",
    role: "HOUSEKEEPING",
    hasActiveShift: true,
    mfaVerified: true
  };

  it("teknik servis iş emri odayı OOO yaptığında satılabilir envanterden düşer, kapanınca DIRTY döner", () => {
    const auditStore = new InMemoryAuditStore();
    const inventoryService = new InMemoryInventoryService(auditStore);
    inventoryService.seed(PHASE5_DEMO_DATA.roomTypes, PHASE5_DEMO_DATA.rooms);
    const hkService = new InMemoryHousekeepingService(inventoryService, auditStore);

    const stdRooms = inventoryService
      .listRooms(managerUser, tenantId, propertyId, { roomTypeCode: "STD" })
      .filter((r) => r.status === "CLEAN");
    const targetRoom = stdRooms[0]!;

    const beforeInv = inventoryService
      .getDailyInventory(managerUser, tenantId, propertyId, "2026-12-27", [])
      .find((i) => i.roomTypeCode === "STD")!;

    const task = hkService.createTask(
      hkUser,
      { tenantId, propertyId, roomId: targetRoom.id, taskType: "STAYOVER_CLEAN", priority: "HIGH" },
      meta
    );

    const fault = hkService.reportPhotoFaultFromTask(
      hkUser,
      {
        tenantId,
        propertyId,
        taskId: task.id,
        photoUrl: "https://example.local/fault-101.jpg",
        caption: "Banyo gideri tıkalı",
        faultTitle: "Banyo gideri tıkanıklığı",
        category: "PLUMBING",
        priority: "URGENT",
        blocksRoomAsOoo: true
      },
      meta
    );

    expect(fault.task.photoAttachments.length).toBe(1);
    expect(fault.workOrder.blocksRoomAsOoo).toBe(true);

    const afterOooInv = inventoryService
      .getDailyInventory(managerUser, tenantId, propertyId, "2026-12-27", [])
      .find((i) => i.roomTypeCode === "STD")!;
    expect(afterOooInv.sellableCount).toBe(beforeInv.sellableCount - 1);

    // İş emri kapatılınca oda DIRTY olarak geri döner
    hkService.updateWorkOrderStatus(
      managerUser,
      tenantId,
      propertyId,
      fault.workOrder.id,
      "RESOLVED",
      fault.workOrder.version,
      meta
    );
    expect(inventoryService.findRoomInternal(tenantId, propertyId, targetRoom.id)!.status).toBe(
      "DIRTY"
    );

    // Kayıp eşya kaydı ve teslimi
    const lost = hkService.recordLostItem(
      hkUser,
      {
        tenantId,
        propertyId,
        roomId: targetRoom.id,
        roomNumber: targetRoom.roomNumber,
        foundLocation: `Oda ${targetRoom.roomNumber}`,
        itemName: "Güneş Gözlüğü"
      },
      meta
    );
    const claimed = hkService.updateLostItemStatus(
      managerUser,
      tenantId,
      propertyId,
      lost.id,
      "CLAIMED",
      lost.version,
      "Ahmet Yılmaz",
      meta
    );
    expect(claimed.status).toBe("CLAIMED");
  });

  it("gece denetimi yarıda kalırsa güvenle devam eder ve iki kez çalışsa da çift kayıt oluşturmaz", async () => {
    const auditStore = new InMemoryAuditStore();
    const idempotencyStore = new InMemoryIdempotencyStore();
    const inventoryService = new InMemoryInventoryService(auditStore);
    const guestService = new InMemoryGuestService(auditStore);
    const reservationService = new InMemoryReservationService(
      inventoryService,
      guestService,
      auditStore,
      idempotencyStore
    );
    const folioGateway = new InMemoryFolioGateway();
    const nightAuditService = new InMemoryNightAuditService(
      reservationService,
      folioGateway,
      auditStore
    );

    inventoryService.seed(PHASE5_DEMO_DATA.roomTypes, PHASE5_DEMO_DATA.rooms);
    guestService.seed(PHASE5_DEMO_DATA.guests);
    reservationService.seed({
      ratePlans: PHASE5_DEMO_DATA.ratePlans
    });
    nightAuditService.seedBusinessDate(tenantId, propertyId, "2026-12-27");

    const guest = PHASE5_DEMO_DATA.guests.find((g) => g.propertyId === propertyId)!;

    // 1 içeride (CHECKED_IN) rezervasyon (2026-12-27 -> 2026-12-29)
    const { reservation: stayRes } = await reservationService.createReservation(
      managerUser,
      {
        tenantId,
        propertyId,
        channel: "DIRECT",
        segment: "LEISURE",
        roomTypeCode: "STD",
        guestId: guest.id,
        checkInDate: "2026-12-27",
        checkOutDate: "2026-12-29",
        adults: 2,
        ratePlanCode: "BAR",
        businessDate: "2026-12-27"
      },
      "na-res-stay",
      meta
    );
    reservationService.applyReservationUpdateInternal(tenantId, propertyId, {
      ...stayRes,
      status: "CHECKED_IN",
      version: stayRes.version + 1
    });

    // 1 gelmeyen (CONFIRMED, checkInDate === 2026-12-27 -> no-show olacak)
    const { reservation: noShowRes } = await reservationService.createReservation(
      managerUser,
      {
        tenantId,
        propertyId,
        channel: "DIRECT",
        segment: "LEISURE",
        roomTypeCode: "DLX",
        guestId: guest.id,
        checkInDate: "2026-12-27",
        checkOutDate: "2026-12-28",
        adults: 1,
        ratePlanCode: "BAR",
        businessDate: "2026-12-27"
      },
      "na-res-noshow",
      meta
    );

    // 1. Çalıştırma: POST_ROOM_CHARGES sonrası simüle kesinti
    expect(() =>
      nightAuditService.runNightAudit(
        managerUser,
        { tenantId, propertyId, businessDate: "2026-12-27" },
        meta,
        { simulateInterruptAfterStep: "POST_ROOM_CHARGES" }
      )
    ).toThrow(/Simüle edilmiş kesinti/);

    const balanceAfterInterrupt = folioGateway.getFolioBalance(tenantId, propertyId, stayRes.id);
    const expectedNightlyMinor = stayRes.nightlyRates[0]!.totalMinor;
    expect(balanceAfterInterrupt.chargesMinor).toBe(expectedNightlyMinor);

    // 2. Çalıştırma (kaldığı yerden devam): Çift oda ücreti yazmadan no-show işler ve günü kapatır
    const resumed = nightAuditService.runNightAudit(
      managerUser,
      { tenantId, propertyId, businessDate: "2026-12-27" },
      meta
    );
    expect(resumed.run.status).toBe("COMPLETED");
    expect(resumed.run.postedRoomChargesCount).toBe(1);
    expect(resumed.run.noShowProcessedCount).toBe(1);
    expect(nightAuditService.getBusinessDate(tenantId, propertyId)).toBe("2026-12-28");

    const updatedNoShow = reservationService.findReservationInternal(
      tenantId,
      propertyId,
      noShowRes.id
    )!;
    expect(updatedNoShow.status).toBe("NO_SHOW");

    // 3. Çalıştırma (aynı iş günü için tekrar çalıştırma): Çift kayıt yok!
    const rerun = nightAuditService.runNightAudit(
      managerUser,
      { tenantId, propertyId, businessDate: "2026-12-27" },
      meta
    );
    expect(rerun.run.status).toBe("COMPLETED");
    expect(
      folioGateway.getFolioBalance(tenantId, propertyId, stayRes.id).chargesMinor
    ).toBe(expectedNightlyMinor);
    expect(nightAuditService.listPostings(managerUser, tenantId, propertyId, "2026-12-27").length).toBe(
      2
    );
  });
});
