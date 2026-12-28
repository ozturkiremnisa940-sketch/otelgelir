import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE5_DEMO_DATA } from "@/data/seed";
import type { AuthSubject } from "@/domain/rbac/can";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryFolioGateway, InMemoryFrontDeskService } from "@/service/pms/front-desk-service";
import { InMemoryGuestService } from "@/service/pms/guest-service";
import { InMemoryHousekeepingService } from "@/service/pms/housekeeping-service";
import { InMemoryInventoryService } from "@/service/pms/inventory-service";
import { InMemoryKbsService, SimulatedKbsAdapter } from "@/service/pms/kbs-service";
import { InMemoryReservationService } from "@/service/pms/reservation-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

function createTestContext() {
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
  const hkService = new InMemoryHousekeepingService(inventoryService, auditStore);
  const kbsAdapter = new SimulatedKbsAdapter();
  const kbsService = new InMemoryKbsService(kbsAdapter, auditStore);
  const folioGateway = new InMemoryFolioGateway();
  const frontDeskService = new InMemoryFrontDeskService(
    reservationService,
    inventoryService,
    guestService,
    hkService,
    kbsService,
    folioGateway,
    auditStore,
    idempotencyStore
  );

  const tenantId = PHASE2_SEED.tenants[0]!.id;
  const propertyId = PHASE2_SEED.properties[0]!.id;
  inventoryService.seed(PHASE5_DEMO_DATA.roomTypes, PHASE5_DEMO_DATA.rooms);
  guestService.seed(PHASE5_DEMO_DATA.guests);
  reservationService.seed({
    ratePlans: PHASE5_DEMO_DATA.ratePlans
  });

  const frontDeskUser: AuthSubject = {
    userId: "14000000-0000-4000-8000-000000000002",
    tenantId,
    activePropertyId: propertyId,
    departmentId: "dept-fo",
    role: "FRONT_DESK",
    hasActiveShift: true,
    mfaVerified: true
  };

  const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };

  return {
    tenantId,
    propertyId,
    frontDeskUser,
    meta,
    auditStore,
    inventoryService,
    guestService,
    reservationService,
    hkService,
    kbsService,
    folioGateway,
    frontDeskService
  };
}

describe("Faz 6 — Ön Büro Uçtan Uca (Rezervasyon -> Check-in -> Oda Değiştirme -> Uzatma -> Check-out)", () => {
  it("rezervasyondan çıkışa tüm ön büro akışını, KBS bildirimini ve folio bakiye kontrolünü doğrular", async () => {
    const ctx = createTestContext();
    const guest = PHASE5_DEMO_DATA.guests.find((g) => g.propertyId === ctx.propertyId)!;
    const cleanRooms = ctx.inventoryService
      .listRooms(ctx.frontDeskUser, ctx.tenantId, ctx.propertyId)
      .filter(
        (r) => r.roomTypeCode === "STD" && (r.status === "CLEAN" || r.status === "INSPECTED")
      );
    expect(cleanRooms.length).toBeGreaterThanOrEqual(2);

    const room1 = cleanRooms[0]!;
    const room2 = cleanRooms[1]!;

    // 1. Rezervasyon oluştur
    const { reservation: created } = await ctx.reservationService.createReservation(
      ctx.frontDeskUser,
      {
        tenantId: ctx.tenantId,
        propertyId: ctx.propertyId,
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
      "e2e-create-1",
      ctx.meta
    );

    // 2. Check-in (kimlik maskeleme + depozito + erken giriş + KBS)
    const checkedIn = await ctx.frontDeskService.checkIn(
      ctx.frontDeskUser,
      {
        tenantId: ctx.tenantId,
        propertyId: ctx.propertyId,
        propertyCode: "IST-BOS",
        reservationId: created.id,
        roomId: room1.id,
        identity: {
          idType: "TCKN",
          idNumberMasked: "12345678901",
          nationality: "TR"
        },
        depositCollectedMinor: 100000,
        earlyCheckIn: true,
        earlyCheckInFeeBps: 2500,
        businessDate: "2026-12-27",
        expectedVersion: created.version
      },
      "e2e-checkin-1",
      ctx.meta
    );

    expect(checkedIn.reservation.status).toBe("CHECKED_IN");
    expect(checkedIn.reservation.assignedRoomId).toBe(room1.id);
    expect(checkedIn.kbsSubmission.status).toBe("ACKNOWLEDGED");
    expect(checkedIn.kbsSubmission.idNumberMasked).toBe("*******8901");

    // 3. Oda değiştirme (room1 -> DIRTY + HK görevi, room2 -> atanmış)
    const moved = await ctx.frontDeskService.moveRoom(
      ctx.frontDeskUser,
      {
        tenantId: ctx.tenantId,
        propertyId: ctx.propertyId,
        propertyCode: "IST-BOS",
        reservationId: checkedIn.reservation.id,
        targetRoomId: room2.id,
        reason: "Misafir manzara talebi",
        businessDate: "2026-12-27",
        expectedVersion: checkedIn.reservation.version
      },
      ctx.meta
    );
    expect(moved.assignedRoomId).toBe(room2.id);
    const oldRoomAfterMove = ctx.inventoryService.findRoomInternal(
      ctx.tenantId,
      ctx.propertyId,
      room1.id
    )!;
    expect(oldRoomAfterMove.status).toBe("DIRTY");

    // 4. Konaklama uzatma (+1 gece)
    const extended = await ctx.frontDeskService.extendStay(
      ctx.frontDeskUser,
      {
        tenantId: ctx.tenantId,
        propertyId: ctx.propertyId,
        reservationId: moved.id,
        additionalNights: 1,
        businessDate: "2026-12-27",
        expectedVersion: moved.version
      },
      ctx.meta
    );
    expect(extended.nights).toBe(3);
    expect(extended.checkOutDate).toBe("2026-12-30");

    // 5. Açık folio bakiyesi varken check-out engellenir
    ctx.folioGateway.postCharge({
      tenantId: ctx.tenantId,
      propertyId: ctx.propertyId,
      reservationId: extended.id,
      amountMinor: 300000,
      currency: "TRY",
      description: "Konaklama bakiyesi",
      idempotencyKey: "e2e-charge-1"
    });

    await expect(
      ctx.frontDeskService.checkOut(
        ctx.frontDeskUser,
        {
          tenantId: ctx.tenantId,
          propertyId: ctx.propertyId,
          propertyCode: "IST-BOS",
          reservationId: extended.id,
          businessDate: "2026-12-30",
          expectedVersion: extended.version
        },
        "e2e-checkout-blocked",
        ctx.meta
      )
    ).rejects.toThrow(/açık bakiye/i);

    // 6. Bakiye tahsil edilince check-out tamamlanır ve oda kirli + HK görevi açılır
    const folioBeforePay = ctx.folioGateway.getFolioBalance(
      ctx.tenantId,
      ctx.propertyId,
      extended.id
    );
    ctx.folioGateway.recordPayment({
      tenantId: ctx.tenantId,
      propertyId: ctx.propertyId,
      reservationId: extended.id,
      amountMinor: folioBeforePay.balanceMinor,
      currency: "TRY",
      description: "Kredi kartı tahsilatı",
      idempotencyKey: "e2e-pay-1"
    });

    const checkedOut = await ctx.frontDeskService.checkOut(
      ctx.frontDeskUser,
      {
        tenantId: ctx.tenantId,
        propertyId: ctx.propertyId,
        propertyCode: "IST-BOS",
        reservationId: extended.id,
        businessDate: "2026-12-30",
        expectedVersion: extended.version
      },
      "e2e-checkout-ok",
      ctx.meta
    );

    expect(checkedOut.status).toBe("CHECKED_OUT");
    const room2After = ctx.inventoryService.findRoomInternal(
      ctx.tenantId,
      ctx.propertyId,
      room2.id
    )!;
    expect(room2After.status).toBe("DIRTY");

    const hkTasks = ctx.hkService.listTasks(ctx.frontDeskUser, ctx.tenantId, ctx.propertyId);
    expect(hkTasks.some((t) => t.roomId === room2.id && t.taskType === "CHECKOUT_CLEAN")).toBe(
      true
    );

    // Audit log doğrulaması
    const logs = ctx.auditStore.listByTenant(ctx.tenantId);
    expect(logs.some((l) => l.action === "pms.frontdesk.checked_in")).toBe(true);
    expect(logs.some((l) => l.action === "pms.frontdesk.room_moved")).toBe(true);
    expect(logs.some((l) => l.action === "pms.frontdesk.checked_out")).toBe(true);
  });

  it("walk-in giriş ve kiracı/yetki izolasyonunu doğrular", async () => {
    const ctx = createTestContext();
    const guest = PHASE5_DEMO_DATA.guests.find((g) => g.propertyId === ctx.propertyId)!;
    const cleanRoom = ctx.inventoryService
      .listRooms(ctx.frontDeskUser, ctx.tenantId, ctx.propertyId)
      .find((r) => r.roomTypeCode === "STD" && r.status === "CLEAN")!;

    const walkInResult = await ctx.frontDeskService.walkIn(
      ctx.frontDeskUser,
      {
        tenantId: ctx.tenantId,
        propertyId: ctx.propertyId,
        propertyCode: "IST-BOS",
        guestId: guest.id,
        roomTypeCode: "STD",
        roomId: cleanRoom.id,
        checkInDate: "2026-12-27",
        checkOutDate: "2026-12-28",
        adults: 1,
        ratePlanCode: "BAR",
        identity: {
          idType: "PASSPORT",
          idNumberMasked: "U12345678",
          nationality: "DE"
        }
      },
      "walkin-1",
      ctx.meta
    );
    expect(walkInResult.reservation.status).toBe("CHECKED_IN");

    // Farklı kiracı kullanıcısı check-in yapamaz
    const otherTenantUser: AuthSubject = {
      userId: "99000000-0000-4000-8000-000000000001",
      tenantId: PHASE2_SEED.tenants[1]!.id,
      activePropertyId: PHASE2_SEED.properties[2]!.id,
      departmentId: "dept-fo",
      role: "FRONT_DESK",
      hasActiveShift: true,
      mfaVerified: true
    };

    await expect(
      ctx.frontDeskService.checkIn(
        otherTenantUser,
        {
          tenantId: ctx.tenantId,
          propertyId: ctx.propertyId,
          propertyCode: "IST-BOS",
          reservationId: walkInResult.reservation.id,
          roomId: cleanRoom.id,
          identity: { idType: "TCKN", idNumberMasked: "12345678901", nationality: "TR" },
          businessDate: "2026-12-27",
          expectedVersion: walkInResult.reservation.version
        },
        "cross-tenant-checkin",
        ctx.meta
      )
    ).rejects.toThrow();
  });
});
