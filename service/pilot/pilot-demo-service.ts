import { randomUUID } from "node:crypto";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import {
  calculateRoi,
  comparePilotMeasurement,
  generateTwelveMonthDemoSeries,
  getRoleGuide,
  NINE_MODULES_SHOWCASE,
  PACKAGE_TIERS,
  SEVEN_MINUTE_SCENARIO
} from "@/domain/pilot/pilot-rules";
import type {
  DemoLeadRequest,
  DemoResetRecord,
  MonthlyDemoSnapshot,
  OnboardingRoleCode,
  PackageTierCode,
  PilotBaselineMeasurement,
  PilotDeltaReport,
  PilotFeedbackEntry,
  PilotPhaseStatus,
  RoiInputs,
  RoiResult
} from "@/domain/pilot/types";
import type { BusinessDate, UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export interface PilotActor extends AuthSubject {
  readonly ipAddress?: string;
  readonly userAgent?: string;
}

export interface PilotServiceSeedInput {
  readonly baselines?: readonly PilotBaselineMeasurement[];
  readonly feedbacks?: readonly PilotFeedbackEntry[];
  readonly resetLogs?: readonly DemoResetRecord[];
  readonly demoLeads?: readonly DemoLeadRequest[];
  readonly monthlySeriesByProperty?: Record<string, readonly MonthlyDemoSnapshot[]>;
}

/**
 * Faz 15: Pilot, 12 aylık demo verisi, tek tuşla sıfırlama, rol rehberi,
 * başlangıç ölçümü, paralel çalışma/geri dönüş planı, ROI ve demo talebi servisi.
 */
export class InMemoryPilotDemoService {
  private readonly baselines: PilotBaselineMeasurement[] = [];
  private readonly feedbacks: PilotFeedbackEntry[] = [];
  private readonly resetLogs: DemoResetRecord[] = [];
  private readonly demoLeads: DemoLeadRequest[] = [];
  private readonly monthlySeriesByProperty = new Map<string, readonly MonthlyDemoSnapshot[]>();

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore,
    seed: PilotServiceSeedInput = {}
  ) {
    if (seed.baselines) this.baselines.push(...seed.baselines);
    if (seed.feedbacks) this.feedbacks.push(...seed.feedbacks);
    if (seed.resetLogs) this.resetLogs.push(...seed.resetLogs);
    if (seed.demoLeads) this.demoLeads.push(...seed.demoLeads);
    if (seed.monthlySeriesByProperty) {
      for (const [propId, series] of Object.entries(seed.monthlySeriesByProperty)) {
        this.monthlySeriesByProperty.set(propId, series);
      }
    }
  }

  getMarketingCatalog() {
    return {
      packages: PACKAGE_TIERS,
      modules: NINE_MODULES_SHOWCASE,
      scenario: SEVEN_MINUTE_SCENARIO
    };
  }

  computeRoiProjection(inputs: RoiInputs): RoiResult {
    return calculateRoi(inputs);
  }

  getRoleOnboarding(actor: PilotActor, roleCode: OnboardingRoleCode) {
    assertCan(actor, PERMISSIONS.PILOT_READ, { propertyId: actor.propertyId });
    return getRoleGuide(roleCode);
  }

  listMonthlyDemoData(actor: PilotActor, propertyId: UUID): readonly MonthlyDemoSnapshot[] {
    assertCan(actor, PERMISSIONS.PILOT_READ, { propertyId });
    const key = `${actor.tenantId}:${propertyId}`;
    return this.monthlySeriesByProperty.get(key) ?? generateTwelveMonthDemoSeries(2026, 60);
  }

  listBaselines(actor: PilotActor, propertyId: UUID): readonly PilotBaselineMeasurement[] {
    assertCan(actor, PERMISSIONS.PILOT_READ, { propertyId });
    return this.baselines.filter(
      (b) => b.tenantId === actor.tenantId && b.propertyId === propertyId
    );
  }

  getPilotDelta(
    actor: PilotActor,
    propertyId: UUID
  ): {
    baseline: PilotBaselineMeasurement;
    current: PilotBaselineMeasurement;
    delta: PilotDeltaReport;
  } | null {
    assertCan(actor, PERMISSIONS.PILOT_READ, { propertyId });
    const items = this.listBaselines(actor, propertyId);
    if (items.length < 2) return null;
    const baseline = items[0]!;
    const current = items[items.length - 1]!;
    return {
      baseline,
      current,
      delta: comparePilotMeasurement(baseline, current)
    };
  }

  listFeedbacks(actor: PilotActor, propertyId: UUID): readonly PilotFeedbackEntry[] {
    assertCan(actor, PERMISSIONS.PILOT_READ, { propertyId });
    return this.feedbacks.filter(
      (f) => f.tenantId === actor.tenantId && f.propertyId === propertyId
    );
  }

  listResetLogs(actor: PilotActor, propertyId: UUID): readonly DemoResetRecord[] {
    assertCan(actor, PERMISSIONS.PILOT_READ, { propertyId });
    return this.resetLogs.filter(
      (r) => r.tenantId === actor.tenantId && r.propertyId === propertyId
    );
  }

  listDemoLeads(actor: PilotActor, propertyId: UUID): readonly DemoLeadRequest[] {
    assertCan(actor, PERMISSIONS.MARKETING_LEAD_MANAGE, { propertyId });
    return this.demoLeads.filter(
      (l) => l.tenantId === actor.tenantId && l.propertyId === propertyId
    );
  }

  async resetDemoData(
    actor: PilotActor,
    input: {
      readonly propertyId: UUID;
      readonly baseYear: number;
      readonly roomCount: number;
      readonly idempotencyKey: string;
    }
  ): Promise<DemoResetRecord> {
    assertCan(actor, PERMISSIONS.PILOT_DEMO_RESET, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: actor.tenantId,
        key: input.idempotencyKey,
        action: "pilot.demo.reset",
        payload: {
          propertyId: input.propertyId,
          baseYear: input.baseYear,
          roomCount: input.roomCount
        }
      },
      async () => {
        const series = generateTwelveMonthDemoSeries(input.baseYear, input.roomCount);
        const key = `${actor.tenantId}:${input.propertyId}`;
        this.monthlySeriesByProperty.set(key, series);

        const totalReservationsSeeded = series.reduce(
          (acc, m) => acc + Math.round((input.roomCount * 30 * m.occupancyPct) / 100 / 2),
          0
        );
        const totalFolioEntriesSeeded = totalReservationsSeeded * 3;

        const record: DemoResetRecord = {
          id: randomUUID(),
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          triggeredByUserId: actor.userId,
          triggeredAtUtc: new Date().toISOString(),
          monthsGenerated: series.length,
          totalReservationsSeeded,
          totalFolioEntriesSeeded,
          status: "COMPLETED"
        };
        this.resetLogs.push(record);

        this.auditStore.append({
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          actorUserId: actor.userId,
          action: "pilot.demo.reset",
          entityType: "demo_reset_logs",
          entityId: record.id,
          beforeState: null,
          afterState: record,
          ipAddress: actor.ipAddress ?? "127.0.0.1",
          userAgent: actor.userAgent ?? "pilot-service"
        });

        return record;
      }
    );
  }

  async recordBaselineMeasurement(
    actor: PilotActor,
    input: {
      readonly propertyId: UUID;
      readonly label: string;
      readonly measuredAtDate: BusinessDate;
      readonly pilotStatus: PilotPhaseStatus;
      readonly fbWasteRateBps: number;
      readonly energyCostPerOccupiedRoomMinor: number;
      readonly adrMinor: number;
      readonly revparMinor: number;
      readonly monthCloseDurationMinutes: number;
      readonly parallelRunMatchRateBps: number;
      readonly rollbackPlanReady: boolean;
      readonly rollbackTriggerNotes: string;
      readonly idempotencyKey: string;
    }
  ): Promise<PilotBaselineMeasurement> {
    assertCan(actor, PERMISSIONS.PILOT_BASELINE_MANAGE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: actor.tenantId,
        key: input.idempotencyKey,
        action: "pilot.baseline.record",
        payload: input
      },
      async () => {
        const created: PilotBaselineMeasurement = {
          id: randomUUID(),
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          label: input.label,
          measuredAtDate: input.measuredAtDate,
          pilotStatus: input.pilotStatus,
          fbWasteRateBps: input.fbWasteRateBps,
          energyCostPerOccupiedRoomMinor: input.energyCostPerOccupiedRoomMinor,
          adrMinor: input.adrMinor,
          revparMinor: input.revparMinor,
          monthCloseDurationMinutes: input.monthCloseDurationMinutes,
          parallelRunMatchRateBps: input.parallelRunMatchRateBps,
          rollbackPlanReady: input.rollbackPlanReady,
          rollbackTriggerNotes: input.rollbackTriggerNotes,
          version: 1
        };
        this.baselines.push(created);

        this.auditStore.append({
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          actorUserId: actor.userId,
          action: "pilot.baseline.recorded",
          entityType: "pilot_baseline_measurements",
          entityId: created.id,
          beforeState: null,
          afterState: created,
          ipAddress: actor.ipAddress ?? "127.0.0.1",
          userAgent: actor.userAgent ?? "pilot-service"
        });

        return created;
      }
    );
  }

  updatePilotStatus(
    actor: PilotActor,
    input: {
      readonly measurementId: UUID;
      readonly expectedVersion: number;
      readonly nextStatus: PilotPhaseStatus;
      readonly parallelRunMatchRateBps?: number;
      readonly rollbackTriggerNotes?: string;
    }
  ): PilotBaselineMeasurement {
    const idx = this.baselines.findIndex((b) => b.id === input.measurementId);
    if (idx === -1) {
      throw new Error("Pilot ölçüm kaydı bulunamadı.");
    }
    const existing = this.baselines[idx]!;
    if (existing.tenantId !== actor.tenantId) {
      throw new Error("Kiracı izolasyonu ihlali: başka kiracının kaydı güncellenemez.");
    }
    assertCan(actor, PERMISSIONS.PILOT_BASELINE_MANAGE, { propertyId: existing.propertyId });
    assertExpectedVersion(existing.version, input.expectedVersion, "PilotBaselineMeasurement");

    const updated: PilotBaselineMeasurement = {
      ...existing,
      pilotStatus: input.nextStatus,
      parallelRunMatchRateBps: input.parallelRunMatchRateBps ?? existing.parallelRunMatchRateBps,
      rollbackTriggerNotes: input.rollbackTriggerNotes ?? existing.rollbackTriggerNotes,
      version: existing.version + 1
    };
    this.baselines[idx] = updated;

    this.auditStore.append({
      tenantId: actor.tenantId,
      propertyId: existing.propertyId,
      actorUserId: actor.userId,
      action: "pilot.status.updated",
      entityType: "pilot_baseline_measurements",
      entityId: updated.id,
      beforeState: existing,
      afterState: updated,
      ipAddress: actor.ipAddress ?? "127.0.0.1",
      userAgent: actor.userAgent ?? "pilot-service"
    });

    return updated;
  }

  async submitFeedback(
    actor: PilotActor,
    input: {
      readonly propertyId: UUID;
      readonly roleCode: OnboardingRoleCode;
      readonly moduleCode: string;
      readonly severity: "INFO" | "IMPROVEMENT" | "BLOCKER";
      readonly rating: 1 | 2 | 3 | 4 | 5;
      readonly comment: string;
      readonly idempotencyKey: string;
    }
  ): Promise<PilotFeedbackEntry> {
    assertCan(actor, PERMISSIONS.PILOT_FEEDBACK_WRITE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: actor.tenantId,
        key: input.idempotencyKey,
        action: "pilot.feedback.submit",
        payload: input
      },
      async () => {
        const entry: PilotFeedbackEntry = {
          id: randomUUID(),
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          authorUserId: actor.userId,
          roleCode: input.roleCode,
          moduleCode: input.moduleCode,
          severity: input.severity,
          rating: input.rating,
          comment: input.comment.trim(),
          status: "OPEN",
          createdAtUtc: new Date().toISOString()
        };
        this.feedbacks.push(entry);

        this.auditStore.append({
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          actorUserId: actor.userId,
          action: "pilot.feedback.submitted",
          entityType: "pilot_feedback_entries",
          entityId: entry.id,
          beforeState: null,
          afterState: entry,
          ipAddress: actor.ipAddress ?? "127.0.0.1",
          userAgent: actor.userAgent ?? "pilot-service"
        });

        return entry;
      }
    );
  }

  async createDemoLead(
    actor: PilotActor,
    input: {
      readonly propertyId: UUID;
      readonly hotelName: string;
      readonly contactName: string;
      readonly contactEmail: string;
      readonly contactPhone: string;
      readonly roomCount: number;
      readonly interestedPackage: PackageTierCode;
      readonly notes: string;
      readonly idempotencyKey: string;
    }
  ): Promise<DemoLeadRequest> {
    assertCan(actor, PERMISSIONS.MARKETING_LEAD_MANAGE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: actor.tenantId,
        key: input.idempotencyKey,
        action: "marketing.lead.create",
        payload: input
      },
      async () => {
        const lead: DemoLeadRequest = {
          id: randomUUID(),
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          hotelName: input.hotelName.trim(),
          contactName: input.contactName.trim(),
          contactEmail: input.contactEmail.trim(),
          contactPhone: input.contactPhone.trim(),
          roomCount: input.roomCount,
          interestedPackage: input.interestedPackage,
          notes: input.notes.trim(),
          status: "NEW",
          createdAtUtc: new Date().toISOString()
        };
        this.demoLeads.push(lead);

        this.auditStore.append({
          tenantId: actor.tenantId,
          propertyId: input.propertyId,
          actorUserId: actor.userId,
          action: "marketing.lead.created",
          entityType: "marketing_demo_leads",
          entityId: lead.id,
          beforeState: null,
          afterState: lead,
          ipAddress: actor.ipAddress ?? "127.0.0.1",
          userAgent: actor.userAgent ?? "pilot-service"
        });

        return lead;
      }
    );
  }
}
