import { randomUUID } from "node:crypto";
import {
  buildMeterTree,
  calculateLoadShiftSavingsMinor,
  calculateMeterConsumption,
  calculateVerifiedSavingsMinor,
  evaluateBaselineAnomaly,
  evaluateFloorClosureEligibility,
  fitExplainableBaseline,
  interpolateMissingReadings,
  parseEnergyCsv,
  reconcileMainAndSubmeters
} from "@/domain/energy/energy-rules";
import type {
  AnomalyVerificationTask,
  BaselineEvaluation,
  BaselineModel,
  BaselineObservation,
  DailyPropertyEnergyMetrics,
  EnergyMeter,
  EnergyMeterTreeNode,
  FloorClosureRecommendation,
  LoadShiftPlan,
  MeterReading,
  MeterReadingSource,
  SubmeterReconciliationResult,
  TariffPeriod,
  TariffSchedule,
  VerifiedSavingsRecord
} from "@/domain/energy/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export class InMemoryEnergyService {
  private readonly meters = new Map<UUID, EnergyMeter>();
  private readonly readings: MeterReading[] = [];
  private readonly dailyMetrics = new Map<string, DailyPropertyEnergyMetrics>();
  private readonly baselineModels = new Map<UUID, BaselineModel>();
  private readonly anomalyTasks = new Map<UUID, AnomalyVerificationTask>();
  private readonly tariffSchedules = new Map<string, TariffSchedule>();
  private readonly loadShiftPlans = new Map<UUID, LoadShiftPlan>();
  private readonly floorClosures = new Map<UUID, FloorClosureRecommendation>();
  private readonly verifiedSavings: VerifiedSavingsRecord[] = [];

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  upsertMeter(
    subject: AuthSubject,
    input: Omit<EnergyMeter, "id"> & { readonly id?: UUID }
  ): EnergyMeter {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_MANAGE, { propertyId: input.propertyId });

    const id = input.id ?? randomUUID();
    const meter: EnergyMeter = { ...input, id };

    // Ağaç bütünlüğünü doğrula
    const propertyMeters = [
      ...Array.from(this.meters.values()).filter(
        (m) => m.tenantId === input.tenantId && m.propertyId === input.propertyId && m.id !== id
      ),
      meter
    ];
    buildMeterTree(propertyMeters);

    this.meters.set(id, meter);
    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "energy.meter.upserted",
      resourceType: "energy_meter",
      resourceId: id,
      afterState: meter
    });
    return meter;
  }

  getMeterTree(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly EnergyMeterTreeNode[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_READ, { propertyId });

    const propertyMeters = Array.from(this.meters.values()).filter(
      (m) => m.tenantId === tenantId && m.propertyId === propertyId
    );
    return buildMeterTree(propertyMeters);
  }

  recordDailyMetrics(
    subject: AuthSubject,
    input: Omit<DailyPropertyEnergyMetrics, "id" | "occupancyRateBps"> & { readonly id?: UUID }
  ): DailyPropertyEnergyMetrics {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_READING_WRITE, { propertyId: input.propertyId });

    const occupancyRateBps =
      input.totalRooms > 0 ? Math.round((input.occupiedRooms / input.totalRooms) * 10_000) : 0;

    const record: DailyPropertyEnergyMetrics = {
      ...input,
      id: input.id ?? randomUUID(),
      occupancyRateBps
    };
    const key = `${input.tenantId}:${input.propertyId}:${input.businessDate}`;
    this.dailyMetrics.set(key, record);
    return record;
  }

  async recordReading(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly meterId: UUID;
      readonly businessDate: BusinessDate;
      readonly rawIndex: number;
      readonly source: MeterReadingSource;
      readonly isReset?: boolean;
      readonly note?: string | null;
      readonly idempotencyKey: string;
    }
  ): Promise<MeterReading> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_READING_WRITE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        operation: "energy.reading.record",
        key: input.idempotencyKey
      },
      async () => {
        const meter = this.meters.get(input.meterId);
        if (!meter || meter.tenantId !== input.tenantId || meter.propertyId !== input.propertyId) {
          throw new Error("Sayaç bulunamadı");
        }

        const prevReading = [...this.readings]
          .filter(
            (r) =>
              r.tenantId === input.tenantId &&
              r.propertyId === input.propertyId &&
              r.meterId === input.meterId &&
              r.businessDate < input.businessDate
          )
          .sort((a, b) => b.businessDate.localeCompare(a.businessDate))[0];

        const previousIndex = prevReading ? prevReading.rawIndex : null;
        const { consumptionUnits, qualityFlag } = calculateMeterConsumption({
          rawIndex: input.rawIndex,
          previousIndex,
          multiplier: meter.multiplier,
          rolloverMaxValue: meter.rolloverMaxValue,
          isReset: input.isReset
        });

        const reading: MeterReading = {
          id: randomUUID(),
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          meterId: input.meterId,
          businessDate: input.businessDate,
          readingTimestampUtc: new Date(),
          rawIndex: input.rawIndex,
          previousIndex,
          consumptionUnits,
          source: input.source,
          qualityFlag,
          isInterpolated: false,
          note: input.note ?? null,
          createdByUserId: subject.userId
        };

        this.readings.push(reading);
        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "energy.reading.recorded",
          resourceType: "energy_meter_reading",
          resourceId: reading.id,
          afterState: reading
        });
        return reading;
      }
    );
  }

  async importCsvReadings(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly csvText: string;
      readonly idempotencyPrefix: string;
    }
  ): Promise<{
    readonly importedCount: number;
    readonly errors: readonly { readonly rowNumber: number; readonly message: string }[];
  }> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_READING_WRITE, { propertyId: input.propertyId });

    const parsed = parseEnergyCsv(input.csvText);
    const errors = [...parsed.errors];
    let importedCount = 0;

    for (const row of parsed.validRows) {
      const meter = Array.from(this.meters.values()).find(
        (m) =>
          m.tenantId === input.tenantId &&
          m.propertyId === input.propertyId &&
          m.code === row.meterCode
      );
      if (!meter) {
        errors.push({
          rowNumber: row.rowNumber,
          message: `Sayaç kodu bulunamadı: ${row.meterCode}`
        });
        continue;
      }
      await this.recordReading(subject, {
        tenantId: input.tenantId,
        propertyId: input.propertyId,
        meterId: meter.id,
        businessDate: row.businessDate,
        rawIndex: row.rawIndex,
        source: "CSV",
        note: row.note,
        idempotencyKey: `${input.idempotencyPrefix}-row-${row.rowNumber}`
      });
      importedCount++;
    }

    return { importedCount, errors };
  }

  getReadingsWithGapFill(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly meterId: UUID;
      readonly targetDates: readonly BusinessDate[];
    }
  ): readonly MeterReading[] {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_READ, { propertyId: input.propertyId });

    const meterReadings = this.readings.filter(
      (r) =>
        r.tenantId === input.tenantId &&
        r.propertyId === input.propertyId &&
        r.meterId === input.meterId
    );
    return interpolateMissingReadings(meterReadings, input.targetDates);
  }

  trainBaselineModel(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly meterId: UUID;
      readonly zThreshold?: number;
    }
  ): BaselineModel {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_MANAGE, { propertyId: input.propertyId });

    const meter = this.meters.get(input.meterId);
    if (!meter || meter.tenantId !== input.tenantId || meter.propertyId !== input.propertyId) {
      throw new Error("Sayaç bulunamadı");
    }

    const observations: BaselineObservation[] = [];
    const meterReadings = this.readings
      .filter(
        (r) =>
          r.tenantId === input.tenantId &&
          r.propertyId === input.propertyId &&
          r.meterId === input.meterId
      )
      .sort((a, b) => a.businessDate.localeCompare(b.businessDate));

    for (const r of meterReadings) {
      if (r.previousIndex === null && meterReadings.length > 3) continue;
      const m = this.dailyMetrics.get(`${input.tenantId}:${input.propertyId}:${r.businessDate}`);
      if (!m) continue;
      observations.push({
        businessDate: r.businessDate,
        actualUnits: r.consumptionUnits,
        occupiedRooms: m.occupiedRooms,
        degreeDays: m.heatingDegreeDays + m.coolingDegreeDays,
        operatingHours: m.operatingHours,
        season: m.season
      });
    }

    const model = fitExplainableBaseline({
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      meterId: input.meterId,
      utilityType: meter.utilityType,
      observations,
      zThreshold: input.zThreshold
    });

    this.baselineModels.set(input.meterId, model);
    return model;
  }

  evaluateDayAndDetectAnomalies(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly meterId: UUID;
      readonly businessDate: BusinessDate;
      readonly unitRateMinorPerUnit: number;
      readonly currency?: CurrencyCode;
    }
  ): {
    readonly evaluation: BaselineEvaluation;
    readonly openedTask: AnomalyVerificationTask | null;
  } {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_READ, { propertyId: input.propertyId });

    const meter = this.meters.get(input.meterId);
    const model = this.baselineModels.get(input.meterId);
    if (!meter || !model) {
      throw new Error("Sayaç veya baz çizgi modeli bulunamadı");
    }

    const reading = this.readings.find(
      (r) =>
        r.tenantId === input.tenantId &&
        r.propertyId === input.propertyId &&
        r.meterId === input.meterId &&
        r.businessDate === input.businessDate
    );
    const metrics = this.dailyMetrics.get(
      `${input.tenantId}:${input.propertyId}:${input.businessDate}`
    );
    if (!reading || !metrics) {
      throw new Error("Değerlendirilecek gün için okuma veya doluluk/hava verisi eksik");
    }

    const evaluation = evaluateBaselineAnomaly(model, {
      businessDate: input.businessDate,
      actualUnits: reading.consumptionUnits,
      occupiedRooms: metrics.occupiedRooms,
      degreeDays: metrics.heatingDegreeDays + metrics.coolingDegreeDays,
      operatingHours: metrics.operatingHours,
      season: metrics.season
    });

    if (!evaluation.isAnomaly) {
      return { evaluation, openedTask: null };
    }

    const excessUnits = Math.max(0, evaluation.actualUnits - evaluation.expectedUnits);
    const task: AnomalyVerificationTask = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      meterId: input.meterId,
      businessDate: input.businessDate,
      utilityType: meter.utilityType,
      actualUnits: evaluation.actualUnits,
      expectedUnits: evaluation.expectedUnits,
      upperBoundUnits: evaluation.upperBoundUnits,
      excessUnits,
      estimatedLossMinor: calculateVerifiedSavingsMinor(excessUnits, input.unitRateMinorPerUnit),
      currency: input.currency ?? "TRY",
      status: "OPEN",
      assignedToUserId: null,
      fieldNote: null,
      photoUrl: null,
      verifiedByUserId: null,
      verifiedAt: null,
      createdAt: new Date(),
      version: 1
    };

    this.anomalyTasks.set(task.id, task);
    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "energy.anomaly.detected",
      resourceType: "energy_anomaly_task",
      resourceId: task.id,
      afterState: task
    });

    return { evaluation, openedTask: task };
  }

  verifyAnomalyTask(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly taskId: UUID;
      readonly expectedVersion: number;
      readonly resolution: "VERIFIED_LEAK" | "FALSE_ALARM";
      readonly fieldNote: string;
      readonly photoUrl: string | null;
      readonly verifiedSavingsUnits?: number;
      readonly unitRateMinorPerUnit?: number;
    }
  ): {
    readonly task: AnomalyVerificationTask;
    readonly savingsRecord: VerifiedSavingsRecord | null;
  } {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_ANOMALY_VERIFY, { propertyId: input.propertyId });

    const existing = this.anomalyTasks.get(input.taskId);
    if (
      !existing ||
      existing.tenantId !== input.tenantId ||
      existing.propertyId !== input.propertyId
    ) {
      throw new Error("Anomali doğrulama görevi bulunamadı");
    }
    assertExpectedVersion(existing.version, input.expectedVersion, "energy_anomaly_task");

    if (!input.fieldNote.trim()) {
      throw new Error("Doğrulama için saha notu zorunludur");
    }

    const updated: AnomalyVerificationTask = {
      ...existing,
      status: input.resolution,
      fieldNote: input.fieldNote.trim(),
      photoUrl: input.photoUrl,
      verifiedByUserId: subject.userId,
      verifiedAt: new Date(),
      version: existing.version + 1
    };
    this.anomalyTasks.set(updated.id, updated);

    let savingsRecord: VerifiedSavingsRecord | null = null;
    if (
      input.resolution === "VERIFIED_LEAK" &&
      input.verifiedSavingsUnits &&
      input.verifiedSavingsUnits > 0
    ) {
      const meter = this.meters.get(existing.meterId);
      const rate = input.unitRateMinorPerUnit ?? 0;
      savingsRecord = {
        id: randomUUID(),
        tenantId: input.tenantId,
        propertyId: input.propertyId,
        sourceType: "LEAK_FIXED",
        sourceId: updated.id,
        description: `Kaçak giderimi (${meter?.name ?? existing.utilityType}): ${input.fieldNote.trim()}`,
        savedUnits: input.verifiedSavingsUnits,
        unit: meter?.unit ?? "m3",
        savedAmountMinor: calculateVerifiedSavingsMinor(input.verifiedSavingsUnits, rate),
        currency: existing.currency,
        verifiedDate: existing.businessDate,
        verifiedByUserId: subject.userId
      };
      this.verifiedSavings.push(savingsRecord);
    }

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "energy.anomaly.verified",
      resourceType: "energy_anomaly_task",
      resourceId: updated.id,
      beforeState: existing,
      afterState: updated
    });

    return { task: updated, savingsRecord };
  }

  reconcileMainAndSubmeters(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly mainMeterId: UUID;
      readonly businessDate: BusinessDate;
      readonly thresholdBps?: number;
    }
  ): SubmeterReconciliationResult {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_READ, { propertyId: input.propertyId });

    const mainReading = this.readings.find(
      (r) =>
        r.tenantId === input.tenantId &&
        r.propertyId === input.propertyId &&
        r.meterId === input.mainMeterId &&
        r.businessDate === input.businessDate
    );
    if (!mainReading) {
      throw new Error("Ana sayaç okuması bulunamadı");
    }

    const subMeters = Array.from(this.meters.values()).filter(
      (m) =>
        m.tenantId === input.tenantId &&
        m.propertyId === input.propertyId &&
        m.parentMeterId === input.mainMeterId
    );
    const subConsumptions = subMeters.map((sm) => {
      const r = this.readings.find(
        (rd) =>
          rd.tenantId === input.tenantId &&
          rd.propertyId === input.propertyId &&
          rd.meterId === sm.id &&
          rd.businessDate === input.businessDate
      );
      return r?.consumptionUnits ?? 0;
    });

    return reconcileMainAndSubmeters({
      mainMeterId: input.mainMeterId,
      businessDate: input.businessDate,
      mainConsumptionUnits: mainReading.consumptionUnits,
      submeterConsumptionsUnits: subConsumptions,
      thresholdBps: input.thresholdBps
    });
  }

  upsertTariffSchedule(
    subject: AuthSubject,
    input: Omit<TariffSchedule, "id"> & { readonly id?: UUID }
  ): TariffSchedule {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_MANAGE, { propertyId: input.propertyId });

    const schedule: TariffSchedule = {
      ...input,
      id: input.id ?? randomUUID()
    };
    const key = `${input.tenantId}:${input.propertyId}:${input.utilityType}:${input.period}`;
    this.tariffSchedules.set(key, schedule);
    return schedule;
  }

  createLoadShiftPlan(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly meterId: UUID;
      readonly equipmentName: string;
      readonly fromPeriod: TariffPeriod;
      readonly toPeriod: TariffPeriod;
      readonly shiftableUnitsPerDay: number;
      readonly daysPerMonth: number;
    }
  ): LoadShiftPlan {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_PLAN_APPROVE, { propertyId: input.propertyId });

    const meter = this.meters.get(input.meterId);
    if (!meter) throw new Error("Sayaç bulunamadı");

    const fromTariff = this.tariffSchedules.get(
      `${input.tenantId}:${input.propertyId}:${meter.utilityType}:${input.fromPeriod}`
    );
    const toTariff = this.tariffSchedules.get(
      `${input.tenantId}:${input.propertyId}:${meter.utilityType}:${input.toPeriod}`
    );
    if (!fromTariff || !toTariff) {
      throw new Error("Tarife çizelgesi bulunamadı");
    }

    const estimatedMonthlySavingsMinor = calculateLoadShiftSavingsMinor({
      shiftableUnitsPerDay: input.shiftableUnitsPerDay,
      daysPerMonth: input.daysPerMonth,
      fromRateMinorPerUnit: fromTariff.rateMinorPerUnit,
      toRateMinorPerUnit: toTariff.rateMinorPerUnit
    });

    const plan: LoadShiftPlan = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      meterId: input.meterId,
      equipmentName: input.equipmentName,
      fromPeriod: input.fromPeriod,
      toPeriod: input.toPeriod,
      shiftableUnitsPerDay: input.shiftableUnitsPerDay,
      daysPerMonth: input.daysPerMonth,
      estimatedMonthlySavingsMinor,
      currency: fromTariff.currency,
      status: "PROPOSED",
      createdAt: new Date(),
      version: 1
    };

    this.loadShiftPlans.set(plan.id, plan);
    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "energy.load_shift.created",
      resourceType: "energy_load_shift_plan",
      resourceId: plan.id,
      afterState: plan
    });

    return plan;
  }

  proposeFloorClosure(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly floorNumber: number;
      readonly businessDateStart: BusinessDate;
      readonly businessDateEnd: BusinessDate;
      readonly occupancyRateBps: number;
      readonly maxOccupancyBpsThreshold: number;
      readonly existingReservationsOnFloor: number;
      readonly estimatedDailySavingsMinor: number;
      readonly daysCount: number;
      readonly currency?: CurrencyCode;
    }
  ): FloorClosureRecommendation {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_READ, { propertyId: input.propertyId });

    const eligibility = evaluateFloorClosureEligibility({
      occupancyRateBps: input.occupancyRateBps,
      maxOccupancyBpsThreshold: input.maxOccupancyBpsThreshold,
      existingReservationsOnFloor: input.existingReservationsOnFloor,
      estimatedDailySavingsMinor: input.estimatedDailySavingsMinor,
      daysCount: input.daysCount
    });

    const rec: FloorClosureRecommendation = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      floorNumber: input.floorNumber,
      businessDateStart: input.businessDateStart,
      businessDateEnd: input.businessDateEnd,
      occupancyRateBps: input.occupancyRateBps,
      existingReservationsOnFloor: input.existingReservationsOnFloor,
      canCloseSafely: eligibility.canCloseSafely,
      estimatedDailySavingsMinor: input.estimatedDailySavingsMinor,
      estimatedTotalSavingsMinor: eligibility.estimatedTotalSavingsMinor,
      currency: input.currency ?? "TRY",
      status: "PROPOSED",
      approvedByUserId: null,
      rejectionReason: null,
      createdAt: new Date(),
      version: 1
    };

    this.floorClosures.set(rec.id, rec);
    return rec;
  }

  decideFloorClosure(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly recommendationId: UUID;
      readonly expectedVersion: number;
      readonly decision: "APPROVED" | "REJECTED";
      readonly reason?: string;
    }
  ): {
    readonly recommendation: FloorClosureRecommendation;
    readonly savingsRecord: VerifiedSavingsRecord | null;
  } {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_PLAN_APPROVE, { propertyId: input.propertyId });

    const existing = this.floorClosures.get(input.recommendationId);
    if (
      !existing ||
      existing.tenantId !== input.tenantId ||
      existing.propertyId !== input.propertyId
    ) {
      throw new Error("Kat kapatma önerisi bulunamadı");
    }
    assertExpectedVersion(existing.version, input.expectedVersion, "energy_floor_closure");

    if (input.decision === "APPROVED" && !existing.canCloseSafely) {
      throw new Error(
        "Katta mevcut rezervasyon bulunduğu veya eşik aşıldığı için kapatma onaylanamaz"
      );
    }

    const updated: FloorClosureRecommendation = {
      ...existing,
      status: input.decision,
      approvedByUserId: input.decision === "APPROVED" ? subject.userId : null,
      rejectionReason: input.decision === "REJECTED" ? (input.reason ?? "Reddedildi") : null,
      version: existing.version + 1
    };
    this.floorClosures.set(updated.id, updated);

    let savingsRecord: VerifiedSavingsRecord | null = null;
    if (input.decision === "APPROVED" && updated.estimatedTotalSavingsMinor > 0) {
      savingsRecord = {
        id: randomUUID(),
        tenantId: input.tenantId,
        propertyId: input.propertyId,
        sourceType: "FLOOR_CLOSURE",
        sourceId: updated.id,
        description: `${updated.floorNumber}. Kat kapatma onaylandı (${updated.businessDateStart} - ${updated.businessDateEnd})`,
        savedUnits: 0,
        unit: "kWh",
        savedAmountMinor: updated.estimatedTotalSavingsMinor,
        currency: updated.currency,
        verifiedDate: updated.businessDateStart,
        verifiedByUserId: subject.userId
      };
      this.verifiedSavings.push(savingsRecord);
    }

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action:
        input.decision === "APPROVED"
          ? "energy.floor_closure.approved"
          : "energy.floor_closure.rejected",
      resourceType: "energy_floor_closure",
      resourceId: updated.id,
      beforeState: existing,
      afterState: updated
    });

    return { recommendation: updated, savingsRecord };
  }

  listVerifiedSavings(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): {
    readonly items: readonly VerifiedSavingsRecord[];
    readonly totalSavedMinor: number;
  } {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_READ, { propertyId });

    const items = this.verifiedSavings.filter(
      (s) => s.tenantId === tenantId && s.propertyId === propertyId
    );
    const totalSavedMinor = items.reduce((sum, s) => sum + s.savedAmountMinor, 0);
    return { items, totalSavedMinor };
  }

  listAnomalyTasks(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly AnomalyVerificationTask[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.ENERGY_METER_READ, { propertyId });

    return Array.from(this.anomalyTasks.values()).filter(
      (t) => t.tenantId === tenantId && t.propertyId === propertyId
    );
  }
}
