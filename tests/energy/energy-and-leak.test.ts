import { describe, expect, it } from "vitest";
import { PHASE2_SEED } from "@/data/seed";
import {
  buildMeterTree,
  calculateMeterConsumption,
  parseEnergyCsv
} from "@/domain/energy/energy-rules";
import type { AuthSubject } from "@/domain/rbac/can";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { InMemoryEnergyService } from "@/service/energy/energy-service";
import { SimulatedEnergyIoTAdapter } from "@/service/energy/iot-adapter";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const PROP_A1 = PHASE2_SEED.properties[0]!.id;
const PROP_A2 = PHASE2_SEED.properties[1]!.id;

function createManagerSubject(propertyId = PROP_A1): AuthSubject {
  return {
    userId: PHASE2_SEED.users[0]!.id,
    tenantId: TENANT_A,
    activePropertyId: propertyId,
    roleCode: "PROPERTY_MANAGER",
    departmentId: null,
    activeShiftId: null,
    mfaVerified: true
  };
}

function createFrontDeskSubject(): AuthSubject {
  return {
    userId: PHASE2_SEED.users[1]!.id,
    tenantId: TENANT_A,
    activePropertyId: PROP_A1,
    roleCode: "FRONT_DESK",
    departmentId: null,
    activeShiftId: "shift-1",
    mfaVerified: false
  };
}

describe("Faz 10 — Enerji ve Kayıp/Kaçak", () => {
  it("KABUL: simüle su kaçağı yakalanır ve doğrulama görevi açılır; yüksek dolulukta yanlış alarm üretmez", async () => {
    const auditStore = new InMemoryAuditStore();
    const service = new InMemoryEnergyService(auditStore, new InMemoryIdempotencyStore());
    const simulator = new SimulatedEnergyIoTAdapter();
    const mgr = createManagerSubject();

    const waterMain = service.upsertMeter(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "SU-ANA",
      name: "Ana Su Sayacı",
      utilityType: "WATER",
      level: "MAIN",
      parentMeterId: null,
      zoneName: "Tesis Geneli",
      floorNumber: null,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: 99999,
      isActive: true
    });

    // 7 günlük normal doluluk-tüketim geçmişi oluştur
    const history: Array<{ date: `2026-12-${number}`; occ: number }> = [
      { date: "2026-12-18", occ: 20 },
      { date: "2026-12-19", occ: 25 },
      { date: "2026-12-20", occ: 32 },
      { date: "2026-12-21", occ: 40 },
      { date: "2026-12-22", occ: 45 },
      { date: "2026-12-23", occ: 50 },
      { date: "2026-12-24", occ: 28 }
    ];

    let currentIndex = 1000;
    for (const day of history) {
      service.recordDailyMetrics(mgr, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        businessDate: day.date,
        occupiedRooms: day.occ,
        totalRooms: 60,
        avgTempCelsius: 8,
        heatingDegreeDays: 10,
        coolingDegreeDays: 0,
        operatingHours: 24,
        season: "WINTER"
      });
      const payload = await simulator.readMeter({
        meter: waterMain,
        businessDate: day.date,
        previousIndex: currentIndex,
        occupiedRooms: day.occ,
        degreeDays: 10,
        operatingHours: 24,
        scenario: "NORMAL"
      });
      currentIndex = payload.rawIndex;
      await service.recordReading(mgr, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        meterId: waterMain.id,
        businessDate: day.date,
        rawIndex: payload.rawIndex,
        source: payload.source,
        note: payload.note,
        idempotencyKey: `hist-${day.date}`
      });
    }

    const model = service.trainBaselineModel(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: waterMain.id
    });
    expect(model.slopeOccupancy).toBeGreaterThan(0);

    // 1) Yüksek doluluk (%97 -> 58 oda) senaryosu: yanlış alarm üretmemeli
    service.recordDailyMetrics(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-25",
      occupiedRooms: 58,
      totalRooms: 60,
      avgTempCelsius: 8,
      heatingDegreeDays: 10,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    });
    const highOccPayload = await simulator.readMeter({
      meter: waterMain,
      businessDate: "2026-12-25",
      previousIndex: currentIndex,
      occupiedRooms: 58,
      degreeDays: 10,
      operatingHours: 24,
      scenario: "HIGH_OCCUPANCY"
    });
    currentIndex = highOccPayload.rawIndex;
    await service.recordReading(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: waterMain.id,
      businessDate: "2026-12-25",
      rawIndex: highOccPayload.rawIndex,
      source: highOccPayload.source,
      idempotencyKey: "high-occ-25"
    });

    const highOccEval = service.evaluateDayAndDetectAnomalies(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: waterMain.id,
      businessDate: "2026-12-25",
      unitRateMinorPerUnit: 4500
    });
    expect(highOccEval.evaluation.isAnomaly).toBe(false);
    expect(highOccEval.openedTask).toBeNull();

    // 2) Simüle su kaçağı senaryosu (22 oda dolulukta ani +42 m3 kaçak): anomali yakalanmalı ve görev açılmalı
    service.recordDailyMetrics(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-26",
      occupiedRooms: 22,
      totalRooms: 60,
      avgTempCelsius: 8,
      heatingDegreeDays: 10,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    });
    const leakPayload = await simulator.readMeter({
      meter: waterMain,
      businessDate: "2026-12-26",
      previousIndex: currentIndex,
      occupiedRooms: 22,
      degreeDays: 10,
      operatingHours: 24,
      scenario: "WATER_LEAK"
    });
    await service.recordReading(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: waterMain.id,
      businessDate: "2026-12-26",
      rawIndex: leakPayload.rawIndex,
      source: leakPayload.source,
      idempotencyKey: "leak-26"
    });

    const leakEval = service.evaluateDayAndDetectAnomalies(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: waterMain.id,
      businessDate: "2026-12-26",
      unitRateMinorPerUnit: 4500
    });
    expect(leakEval.evaluation.isAnomaly).toBe(true);
    expect(leakEval.openedTask).not.toBeNull();
    expect(leakEval.openedTask?.status).toBe("OPEN");

    // 3) Doğrulama görevi: saha notu + fotoğraf ile gerçek kaçak olarak kapatılır ve TL tasarruf yazılır
    const verified = service.verifyAnomalyTask(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      taskId: leakEval.openedTask!.id,
      expectedVersion: 1,
      resolution: "VERIFIED_LEAK",
      fieldNote: "Bahçe sulama ana vanasında patlak giderildi",
      photoUrl: "/uploads/leak-1.jpg",
      verifiedSavingsUnits: 42,
      unitRateMinorPerUnit: 4500
    });
    expect(verified.task.status).toBe("VERIFIED_LEAK");
    expect(verified.savingsRecord?.savedAmountMinor).toBe(189_000);
    expect(auditStore.verifyChain(TENANT_A).valid).toBe(true);
  });

  it("sayaç ağacı, çarpan, sayaç sıfırlanması (rollover) ve eksik veri enterpolasyonu çalışır", async () => {
    const service = new InMemoryEnergyService(
      new InMemoryAuditStore(),
      new InMemoryIdempotencyStore()
    );
    const mgr = createManagerSubject();

    const mainElec = service.upsertMeter(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "ELK-ANA",
      name: "Ana Elektrik",
      utilityType: "ELECTRICITY",
      level: "MAIN",
      parentMeterId: null,
      zoneName: "Genel",
      floorNumber: null,
      unit: "kWh",
      multiplier: 10,
      rolloverMaxValue: 9999,
      isActive: true
    });
    const subElec = service.upsertMeter(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "ELK-K1",
      name: "1. Kat Elektrik",
      utilityType: "ELECTRICITY",
      level: "SUB",
      parentMeterId: mainElec.id,
      zoneName: "1. Kat",
      floorNumber: 1,
      unit: "kWh",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    });

    const tree = buildMeterTree([mainElec, subElec]);
    expect(tree).toHaveLength(1);
    expect(tree[0]!.children).toHaveLength(1);

    // Çarpan ve devir (rollover) hesabı: 9980 -> 0020 (max 9999) => (9999 - 9980 + 20) * 10 = 390
    const rollover = calculateMeterConsumption({
      rawIndex: 20,
      previousIndex: 9980,
      multiplier: 10,
      rolloverMaxValue: 9999
    });
    expect(rollover.consumptionUnits).toBe(390);
    expect(rollover.qualityFlag).toBe("METER_RESET");

    // Eksik gün enterpolasyonu
    await service.recordReading(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: subElec.id,
      businessDate: "2026-12-20",
      rawIndex: 100,
      source: "MANUAL",
      idempotencyKey: "sub-20"
    });
    await service.recordReading(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: subElec.id,
      businessDate: "2026-12-22",
      rawIndex: 140,
      source: "MANUAL",
      idempotencyKey: "sub-22"
    });
    const filled = service.getReadingsWithGapFill(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: subElec.id,
      targetDates: ["2026-12-20", "2026-12-21", "2026-12-22"]
    });
    expect(filled).toHaveLength(3);
    expect(filled[1]!.qualityFlag).toBe("ESTIMATED_GAP");
    expect(filled[1]!.isInterpolated).toBe(true);
  });

  it("CSV ayrıştırma, ana-alt sayaç farkı, gece tarifesi yük kaydırma ve boş kat kapatma kuralları çalışır", async () => {
    const service = new InMemoryEnergyService(
      new InMemoryAuditStore(),
      new InMemoryIdempotencyStore()
    );
    const mgr = createManagerSubject();

    const csv = parseEnergyCsv(
      "meterCode,businessDate,rawIndex,note\nSU-ANA,2026-12-27,1250,Test\n,2026-12-27,100,Hata"
    );
    expect(csv.validRows).toHaveLength(1);
    expect(csv.errors).toHaveLength(1);

    const mainW = service.upsertMeter(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "SU-ANA",
      name: "Ana Su",
      utilityType: "WATER",
      level: "MAIN",
      parentMeterId: null,
      zoneName: "Genel",
      floorNumber: null,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    });
    const subW = service.upsertMeter(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "SU-K1",
      name: "1. Kat Su",
      utilityType: "WATER",
      level: "SUB",
      parentMeterId: mainW.id,
      zoneName: "1. Kat",
      floorNumber: 1,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    });

    await service.recordReading(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: mainW.id,
      businessDate: "2026-12-27",
      rawIndex: 100,
      source: "MANUAL",
      idempotencyKey: "recon-m"
    });
    await service.recordReading(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: subW.id,
      businessDate: "2026-12-27",
      rawIndex: 75,
      source: "MANUAL",
      idempotencyKey: "recon-s"
    });

    const recon = service.reconcileMainAndSubmeters(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      mainMeterId: mainW.id,
      businessDate: "2026-12-27"
    });
    expect(recon.differenceUnits).toBe(25);
    expect(recon.isSignificantLoss).toBe(true);

    // Gece tarifesine yük kaydırma
    const mainE = service.upsertMeter(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "ELK-ANA",
      name: "Ana Elektrik",
      utilityType: "ELECTRICITY",
      level: "MAIN",
      parentMeterId: null,
      zoneName: "Genel",
      floorNumber: null,
      unit: "kWh",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    });
    service.upsertTariffSchedule(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      utilityType: "ELECTRICITY",
      period: "PEAK",
      startHour: 17,
      endHour: 22,
      rateMinorPerUnit: 680,
      currency: "TRY",
      effectiveFrom: "2026-01-01"
    });
    service.upsertTariffSchedule(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      utilityType: "ELECTRICITY",
      period: "NIGHT",
      startHour: 22,
      endHour: 6,
      rateMinorPerUnit: 240,
      currency: "TRY",
      effectiveFrom: "2026-01-01"
    });
    const shiftPlan = service.createLoadShiftPlan(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: mainE.id,
      equipmentName: "Havuz Pompası",
      fromPeriod: "PEAK",
      toPeriod: "NIGHT",
      shiftableUnitsPerDay: 50,
      daysPerMonth: 30
    });
    expect(shiftPlan.estimatedMonthlySavingsMinor).toBe(50 * 30 * (680 - 240));

    // Boş kat kapatma: mevcut rezervasyon varsa reddedilmeli
    const unsafeFloor = service.proposeFloorClosure(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      floorNumber: 2,
      businessDateStart: "2026-12-28",
      businessDateEnd: "2026-12-30",
      occupancyRateBps: 2500,
      maxOccupancyBpsThreshold: 3500,
      existingReservationsOnFloor: 3,
      estimatedDailySavingsMinor: 80_000,
      daysCount: 3
    });
    expect(unsafeFloor.canCloseSafely).toBe(false);
    expect(() =>
      service.decideFloorClosure(mgr, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        recommendationId: unsafeFloor.id,
        expectedVersion: 1,
        decision: "APPROVED"
      })
    ).toThrow();

    // Boş kat: rezervasyon 0 iken onaylanabilir ve TL tasarruf yazar
    const safeFloor = service.proposeFloorClosure(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      floorNumber: 4,
      businessDateStart: "2026-12-28",
      businessDateEnd: "2026-12-30",
      occupancyRateBps: 2500,
      maxOccupancyBpsThreshold: 3500,
      existingReservationsOnFloor: 0,
      estimatedDailySavingsMinor: 80_000,
      daysCount: 3
    });
    expect(safeFloor.canCloseSafely).toBe(true);
    const approved = service.decideFloorClosure(mgr, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      recommendationId: safeFloor.id,
      expectedVersion: 1,
      decision: "APPROVED"
    });
    expect(approved.recommendation.status).toBe("APPROVED");
    expect(approved.savingsRecord?.savedAmountMinor).toBe(240_000);
  });

  it("yetkisiz rol veya farklı tesis kapsamı enerji işlemlerini gerçekleştiremez", () => {
    const service = new InMemoryEnergyService(
      new InMemoryAuditStore(),
      new InMemoryIdempotencyStore()
    );
    const frontDesk = createFrontDeskSubject();
    const otherPropMgr = createManagerSubject(PROP_A2);

    expect(() =>
      service.upsertMeter(frontDesk, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        code: "SU-TEST",
        name: "Test",
        utilityType: "WATER",
        level: "MAIN",
        parentMeterId: null,
        zoneName: "Genel",
        floorNumber: null,
        unit: "m3",
        multiplier: 1,
        rolloverMaxValue: null,
        isActive: true
      })
    ).toThrow();

    expect(() =>
      service.upsertMeter(otherPropMgr, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        code: "SU-TEST",
        name: "Test",
        utilityType: "WATER",
        level: "MAIN",
        parentMeterId: null,
        zoneName: "Genel",
        floorNumber: null,
        unit: "m3",
        multiplier: 1,
        rolloverMaxValue: null,
        isActive: true
      })
    ).toThrow();
  });
});
