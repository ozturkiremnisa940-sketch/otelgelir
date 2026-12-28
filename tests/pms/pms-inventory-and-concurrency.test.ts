import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE4_DEMO_DATA, PHASE5_DEMO_DATA } from "@/data/seed";
import {
  computeDailyInventory,
  hasRoomAssignmentOverlap,
  matchesRoomFilter
} from "@/domain/pms/inventory";
import type { AuthSubject } from "@/domain/rbac/can";
import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryGuestService } from "@/service/pms/guest-service";
import { InMemoryInventoryService } from "@/service/pms/inventory-service";
import { InMemoryReservationService } from "@/service/pms/reservation-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

function makeSubject(): AuthSubject {
  return {
    userId: PHASE4_DEMO_DATA.users[0]!.userId,
    tenantId: PHASE2_SEED.tenants[0]!.id,
    propertyId: PHASE2_SEED.properties[0]!.id,
    departmentId: null,
    activeShiftId: "shift-1",
    roleCode: "TENANT_ADMIN",
    grants: ROLE_TEMPLATES.TENANT_ADMIN.grants,
    isActive: true
  };
}

const META = { ipAddress: "127.0.0.1", userAgent: "vitest" };

describe("Faz 5 Envanter, Çakışma Kısıtı ve 100 Eşzamanlı İstek Kabul Testi", () => {
  it("KABUL KRİTERİ: 100 eşzamanlı rezervasyon isteğinde satış sınırı hiç aşılmıyor", async () => {
    const audit = new InMemoryAuditStore();
    const invSvc = new InMemoryInventoryService(audit);
    invSvc.seed(PHASE5_DEMO_DATA.roomTypes, PHASE5_DEMO_DATA.rooms);

    const guestSvc = new InMemoryGuestService(audit);
    guestSvc.seed(PHASE5_DEMO_DATA.guests);

    const resSvc = new InMemoryReservationService(
      invSvc,
      guestSvc,
      audit,
      new InMemoryIdempotencyStore()
    );
    resSvc.seed({
      reservations: PHASE5_DEMO_DATA.reservations,
      ratePlans: PHASE5_DEMO_DATA.ratePlans
    });

    const subject = makeSubject();
    // STD oda tipi: 3 fiziksel, 1 OOO (103) -> 2 satılabilir, +1 overbooking = toplam 3 limit.
    // Seed'de 2026-12-27 için 1 adet STD satılmış (RES-2026-5002). Kalan maksimum kapasite = 2.
    const requests = Array.from({ length: 100 }, (_, i) =>
      resSvc.createReservation(
        subject,
        {
          tenantId: subject.tenantId,
          propertyId: subject.propertyId!,
          confirmationCode: `CONC-${i + 1}`,
          channel: "DIRECT",
          segment: "LEISURE",
          roomTypeCode: "STD",
          guestId: PHASE5_DEMO_DATA.guests[0]!.id,
          checkInDate: "2026-12-27",
          checkOutDate: "2026-12-28",
          adults: 2,
          ratePlanCode: "BAR",
          businessDate: "2026-12-27"
        },
        `idem-conc-${i + 1}`,
        META
      )
    );

    const results = await Promise.allSettled(requests);
    const succeeded = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected");

    expect(succeeded.length).toBe(2);
    expect(failed.length).toBe(98);

    const invAfter = invSvc.getDailyInventory(
      subject,
      subject.tenantId,
      subject.propertyId!,
      "2026-12-27",
      resSvc.listReservations(subject, subject.tenantId, subject.propertyId!)
    );
    const stdInv = invAfter.find((i) => i.roomTypeCode === "STD")!;
    expect(stdInv.soldCount).toBe(3);
    expect(stdInv.availableToSell).toBe(0);
  });

  it("aynı fiziksel odaya çakışan tarihlerde atama engellenir ve DB EXCLUDE kısıtı migrasyonda tanımlıdır", async () => {
    const sql = readFileSync(
      path.resolve(
        process.cwd(),
        "service/db/migrations/0003_phase5_pms_inventory_reservations.sql"
      ),
      "utf8"
    );
    expect(sql).toContain("ex_reservations_no_room_overlap");
    expect(sql).toContain("EXCLUDE USING gist");
    expect(sql).toContain("chk_inventory_sold_within_limit");

    // 201 nolu oda 2026-12-27..2026-12-30 arası dolu
    expect(
      hasRoomAssignmentOverlap(
        {
          assignedRoomId: "62000000-0000-4000-8000-000000000201",
          checkInDate: "2026-12-28",
          checkOutDate: "2026-12-29"
        },
        PHASE5_DEMO_DATA.reservations
      )
    ).toBe(true);

    // Check-out günü (2026-12-30) yeni check-in ile çakışmaz
    expect(
      hasRoomAssignmentOverlap(
        {
          assignedRoomId: "62000000-0000-4000-8000-000000000201",
          checkInDate: "2026-12-30",
          checkOutDate: "2026-12-31"
        },
        PHASE5_DEMO_DATA.reservations
      )
    ).toBe(false);
  });

  it("kat, bölge ve özellik filtreleri ile tarih bazlı envanter hesabı doğru çalışır", () => {
    const denizManzara = PHASE5_DEMO_DATA.rooms.filter((r) =>
      matchesRoomFilter(r, { zone: "BOGAZ", requiredFeatures: ["DENIZ_MANZARA", "BALKON"] })
    );
    expect(denizManzara.map((r) => r.roomNumber)).toEqual(["201", "202"]);

    const stdSnap = computeDailyInventory({
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: PHASE2_SEED.properties[0]!.id,
      businessDate: "2026-12-27",
      roomType: PHASE5_DEMO_DATA.roomTypes[0]!,
      rooms: PHASE5_DEMO_DATA.rooms,
      activeReservations: PHASE5_DEMO_DATA.reservations
    });
    expect(stdSnap.physicalCount).toBe(3);
    expect(stdSnap.outOfOrderCount).toBe(1);
    expect(stdSnap.sellableCount).toBe(2);
    expect(stdSnap.soldCount).toBe(1);
    expect(stdSnap.overbookingLimit).toBe(1);
    expect(stdSnap.availableToSell).toBe(2);
  });
});
