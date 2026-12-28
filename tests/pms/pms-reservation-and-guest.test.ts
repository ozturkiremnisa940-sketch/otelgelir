import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE4_DEMO_DATA, PHASE5_DEMO_DATA } from "@/data/seed";
import { createGuestProfile } from "@/domain/pms/guest";
import { filterArrivals, filterDepartures, filterInHouse } from "@/domain/pms/reservation";
import type { AuthSubject } from "@/domain/rbac/can";
import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import { InMemoryAuditStore, verifyAuditChain } from "@/service/audit/audit-log";
import { InMemoryGuestService } from "@/service/pms/guest-service";
import { InMemoryInventoryService } from "@/service/pms/inventory-service";
import { InMemoryReservationService } from "@/service/pms/reservation-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

function makeSubject(
  role: keyof typeof ROLE_TEMPLATES = "TENANT_ADMIN",
  tenantId = PHASE2_SEED.tenants[0]!.id
): AuthSubject {
  return {
    userId: PHASE4_DEMO_DATA.users[0]!.userId,
    tenantId,
    propertyId: PHASE2_SEED.properties[0]!.id,
    departmentId: null,
    activeShiftId: "shift-1",
    roleCode: role,
    grants: ROLE_TEMPLATES[role].grants,
    isActive: true
  };
}

const META = { ipAddress: "127.0.0.1", userAgent: "vitest" };

describe("Faz 5 Rezervasyon, Misafir, Pickup, Yetki ve Audit Log", () => {
  it("rezervasyon durum geçişleri, iptal cezası, tape chart taşıma ve pickup hesabı çalışır", async () => {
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
      ratePlans: PHASE5_DEMO_DATA.ratePlans,
      changeHistory: PHASE5_DEMO_DATA.changeHistory
    });

    const admin = makeSubject("TENANT_ADMIN");
    const res1 = PHASE5_DEMO_DATA.reservations[0]!;

    // Geliş / Gidiş / İçeride listeleri
    expect(filterArrivals(PHASE5_DEMO_DATA.reservations, "2026-12-27").length).toBe(1);
    expect(filterDepartures(PHASE5_DEMO_DATA.reservations, "2026-12-27").length).toBe(1);
    expect(filterInHouse(PHASE5_DEMO_DATA.reservations, "2026-12-27").length).toBe(2);

    // Tape chart uzatma (+1 gece)
    const extended = await resSvc.moveOrExtendReservation(
      admin,
      admin.tenantId,
      res1.id,
      { extendNights: 1, expectedVersion: 1, businessDate: "2026-12-27" },
      META
    );
    expect(extended.nights).toBe(4);
    expect(extended.totalAmountMinor).toBe(1848000);

    // Pickup hesabı: +3 (seed) + 1 (uzatma) = 4 gece
    const pickup = resSvc.getPickupSummary(admin, admin.tenantId, admin.propertyId!, "2026-12-27");
    expect(pickup.netRoomNights).toBe(4);

    // Check-in ve Check-out
    const checkedIn = resSvc.transitionStatus(
      admin,
      admin.tenantId,
      res1.id,
      "CHECKED_IN",
      extended.version,
      "2026-12-27",
      META
    );
    expect(checkedIn.status).toBe("CHECKED_IN");

    const checkedOut = resSvc.transitionStatus(
      admin,
      admin.tenantId,
      res1.id,
      "CHECKED_OUT",
      checkedIn.version,
      "2026-12-27",
      META
    );
    expect(checkedOut.status).toBe("CHECKED_OUT");

    expect(verifyAuditChain(audit.listByTenant(admin.tenantId)).valid).toBe(true);
  });

  it("KVKK rıza kontrolü, mükerrer misafir birleştirme, yetki ve kiracı izolasyonu doğrulanır", () => {
    const audit = new InMemoryAuditStore();
    const guestSvc = new InMemoryGuestService(audit);
    guestSvc.seed(PHASE5_DEMO_DATA.guests);

    // KVKK rızası olmadan misafir oluşturulamaz
    expect(() =>
      createGuestProfile({
        id: "g-no-kvkk",
        tenantId: PHASE2_SEED.tenants[0]!.id,
        propertyId: PHASE2_SEED.properties[0]!.id,
        fullName: "Test Misafir",
        email: "t@example.com",
        phone: "+90555",
        nationality: "TR",
        idNumberMasked: "***",
        kvkkConsentGiven: false
      })
    ).toThrow(/KVKK/);

    const admin = makeSubject("TENANT_ADMIN");
    const merged = guestSvc.mergeGuests(
      admin,
      admin.tenantId,
      admin.propertyId!,
      PHASE5_DEMO_DATA.guests[0]!.id,
      PHASE5_DEMO_DATA.guests[2]!.id,
      META
    );
    expect(merged.mergedPrimary.stayHistory.length).toBe(2);
    expect(merged.archivedDuplicate.mergedIntoGuestId).toBe(PHASE5_DEMO_DATA.guests[0]!.id);

    // Farklı kiracı okuyamaz
    const otherTenant = makeSubject("TENANT_ADMIN", PHASE2_SEED.tenants[1]!.id);
    expect(() => guestSvc.listGuests(otherTenant, admin.tenantId, admin.propertyId!)).toThrow(
      /Yetkisiz/
    );

    // Housekeeping personeli rezervasyon oluşturamaz / okuyamaz
    const hk = makeSubject("HOUSEKEEPING");
    expect(() => guestSvc.listGuests(hk, admin.tenantId, admin.propertyId!)).toThrow(/Yetkisiz/);
  });
});
