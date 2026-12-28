import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE15_DEMO_DATA } from "@/data/seed";
import {
  calculateRoi,
  comparePilotMeasurement,
  generateTwelveMonthDemoSeries,
  getRoleGuide,
  NINE_MODULES_SHOWCASE,
  PACKAGE_TIERS,
  SEVEN_MINUTE_SCENARIO
} from "@/domain/pilot/pilot-rules";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryPilotDemoService, type PilotActor } from "@/service/pilot/pilot-demo-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const tenantA = PHASE2_SEED.tenants[0]!.id;
const propA1 = PHASE2_SEED.properties[0]!.id;
const tenantB = PHASE2_SEED.tenants[1]!.id;
const propB1 = PHASE2_SEED.properties[2]!.id;

const adminActorA: PilotActor = {
  userId: PHASE2_SEED.users[0]!.id,
  tenantId: tenantA,
  propertyId: propA1,
  roleCode: "TENANT_ADMIN",
  departmentId: null,
  activeShiftId: "shift-1",
  mfaVerified: true
};

const managerActorA: PilotActor = {
  userId: PHASE2_SEED.users[1]!.id,
  tenantId: tenantA,
  propertyId: propA1,
  roleCode: "PROPERTY_MANAGER",
  departmentId: null,
  activeShiftId: "shift-1",
  mfaVerified: true
};

const deskActorA: PilotActor = {
  userId: PHASE2_SEED.users[2]!.id,
  tenantId: tenantA,
  propertyId: propA1,
  roleCode: "FRONT_DESK",
  departmentId: null,
  activeShiftId: "shift-1",
  mfaVerified: false
};

const adminActorB: PilotActor = {
  userId: PHASE2_SEED.users[5]?.id ?? "user-admin-b",
  tenantId: tenantB,
  propertyId: propB1,
  roleCode: "TENANT_ADMIN",
  departmentId: null,
  activeShiftId: "shift-1",
  mfaVerified: true
};

describe("Faz 15: Pilot, Demo ve Pazarlama", () => {
  it("pazarlama kataloğu 9 modül, 3 paket (Temel/Pro/Kurumsal) ve 8 adımlı 7 dakikalık senaryoyu içerir", () => {
    expect(NINE_MODULES_SHOWCASE).toHaveLength(9);
    expect(PACKAGE_TIERS.map((p) => p.code)).toEqual(["TEMEL", "PRO", "KURUMSAL"]);
    expect(SEVEN_MINUTE_SCENARIO).toHaveLength(8);
    expect(SEVEN_MINUTE_SCENARIO[7]!.verificationKey).toBe("TENANT_ISOLATION_PROOF");
  });

  it("ROI hesaplayıcısı varsayımları açıkça döndürür ve pakete göre kuruş tamsayı hesap yapar", () => {
    const kurumsal = calculateRoi({
      roomCount: 60,
      currentOccupancyPct: 74,
      currentAdrMinor: 320_000,
      monthlyFbRevenueMinor: 115_000_000,
      monthlyEnergyCostMinor: 19_000_000,
      currentFoodWastePct: 8,
      monthlyClosingHours: 24,
      selectedPackage: "KURUMSAL"
    });
    const temel = calculateRoi({
      roomCount: 60,
      currentOccupancyPct: 74,
      currentAdrMinor: 320_000,
      monthlyFbRevenueMinor: 115_000_000,
      monthlyEnergyCostMinor: 19_000_000,
      currentFoodWastePct: 8,
      monthlyClosingHours: 24,
      selectedPackage: "TEMEL"
    });

    expect(Number.isInteger(kurumsal.netMonthlyGainMinor)).toBe(true);
    expect(kurumsal.monthlyRmsRevParGainMinor).toBeGreaterThan(0);
    expect(kurumsal.monthlyEnergySavingMinor).toBeGreaterThan(0);
    expect(temel.monthlyRmsRevParGainMinor).toBe(0);
    expect(temel.monthlyEnergySavingMinor).toBe(0);
    expect(kurumsal.assumptions.length).toBeGreaterThanOrEqual(4);
  });

  it("12 aylık demo verisi üretilir ve tek tuşla sıfırlama idempotent + audit log'ludur", async () => {
    const audit = new InMemoryAuditStore();
    const idem = new InMemoryIdempotencyStore();
    const service = new InMemoryPilotDemoService(audit, idem, PHASE15_DEMO_DATA);

    const series = generateTwelveMonthDemoSeries(2026, 60);
    expect(series).toHaveLength(12);
    expect(series[7]!.occupancyPct).toBeGreaterThan(series[0]!.occupancyPct);

    const r1 = await service.resetDemoData(adminActorA, {
      propertyId: propA1,
      baseYear: 2026,
      roomCount: 60,
      idempotencyKey: "reset-2026-1"
    });
    const r2 = await service.resetDemoData(adminActorA, {
      propertyId: propA1,
      baseYear: 2026,
      roomCount: 60,
      idempotencyKey: "reset-2026-1"
    });

    expect(r1.id).toBe(r2.id);
    expect(r1.monthsGenerated).toBe(12);
    expect(r1.totalReservationsSeeded).toBeGreaterThan(0);
    expect(audit.listForTenant(tenantA).some((e) => e.action === "pilot.demo.reset")).toBe(true);

    // Ön büro rolü demo sıfırlama yetkisine sahip değildir
    await expect(
      service.resetDemoData(deskActorA, {
        propertyId: propA1,
        baseYear: 2026,
        roomCount: 60,
        idempotencyKey: "reset-unauth"
      })
    ).rejects.toThrow();
  });

  it("pilot başlangıç ölçümü, paralel çalışma mutabakatı, geri dönüş planı ve rol rehberi çalışır", async () => {
    const audit = new InMemoryAuditStore();
    const service = new InMemoryPilotDemoService(
      audit,
      new InMemoryIdempotencyStore(),
      PHASE15_DEMO_DATA
    );

    const deltaResult = service.getPilotDelta(managerActorA, propA1);
    expect(deltaResult).not.toBeNull();
    expect(deltaResult!.delta.fbWasteChangeBps).toBeLessThan(0);
    expect(deltaResult!.delta.closeDurationSavedMinutes).toBeGreaterThan(0);
    expect(deltaResult!.delta.parallelRunReadyForCutover).toBe(true);

    const directDelta = comparePilotMeasurement(
      PHASE15_DEMO_DATA.baselines[0]!,
      PHASE15_DEMO_DATA.baselines[1]!
    );
    expect(directDelta.adrChangeMinor).toBeGreaterThan(0);

    const guide = getRoleGuide("FRONT_DESK");
    expect(guide.steps.length).toBeGreaterThanOrEqual(3);
    expect(guide.checklistTr.length).toBeGreaterThanOrEqual(2);

    const updated = service.updatePilotStatus(managerActorA, {
      measurementId: PHASE15_DEMO_DATA.baselines[1]!.id,
      expectedVersion: 2,
      nextStatus: "LIVE",
      parallelRunMatchRateBps: 9990
    });
    expect(updated.pilotStatus).toBe("LIVE");
    expect(updated.version).toBe(3);

    // Optimistic locking çakışması
    expect(() =>
      service.updatePilotStatus(managerActorA, {
        measurementId: PHASE15_DEMO_DATA.baselines[1]!.id,
        expectedVersion: 2,
        nextStatus: "ROLLED_BACK"
      })
    ).toThrow();
  });

  it("pilot geri bildirimi ve demo talebi audit log'a yazılır ve kiracılar arası izole edilir", async () => {
    const audit = new InMemoryAuditStore();
    const service = new InMemoryPilotDemoService(
      audit,
      new InMemoryIdempotencyStore(),
      PHASE15_DEMO_DATA
    );

    const lead = await service.createDemoLead(adminActorA, {
      propertyId: propA1,
      hotelName: "Ege Palas",
      contactName: "Can Demir",
      contactEmail: "can@egepalas.example",
      contactPhone: "+90 533 111 22 33",
      roomCount: 45,
      interestedPackage: "PRO",
      notes: "F&B maliyet kontrolü öncelikli",
      idempotencyKey: "lead-ege-1"
    });
    expect(lead.tenantId).toBe(tenantA);

    const fb = await service.submitFeedback(managerActorA, {
      propertyId: propA1,
      roleCode: "PROPERTY_MANAGER",
      moduleCode: "DASHBOARD",
      severity: "INFO",
      rating: 5,
      comment: "Net kâr köprüsü yönetim toplantısında çok net anlaşıldı.",
      idempotencyKey: "fb-mgr-1"
    });
    expect(fb.tenantId).toBe(tenantA);

    // Kiracı B, Kiracı A'nın geri bildirimlerini ve demo taleplerini göremez / güncelleyemez
    const bLeads = service.listDemoLeads(adminActorB, propB1);
    expect(bLeads.some((l) => l.id === lead.id)).toBe(false);

    expect(() =>
      service.updatePilotStatus(adminActorB, {
        measurementId: PHASE15_DEMO_DATA.baselines[0]!.id,
        expectedVersion: 1,
        nextStatus: "ROLLED_BACK"
      })
    ).toThrow();
  });
});
