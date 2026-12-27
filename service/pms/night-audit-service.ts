import {
  buildNightAuditPostingKey,
  findNightAuditBlockers,
  type NightAuditBlocker
} from "@/domain/pms/night-audit";
import { buildReservationChangeRecord, calculatePenaltyMinor } from "@/domain/pms/reservation";
import type {
  NightAuditPosting,
  NightAuditRun,
  NightAuditStep
} from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import { addDaysToBusinessDate, type BusinessDate } from "@/domain/shared/business-date";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { FolioGateway } from "@/service/pms/front-desk-service";
import type { InMemoryReservationService } from "@/service/pms/reservation-service";

export class InMemoryNightAuditService {
  private readonly businessDateByProperty = new Map<string, BusinessDate>();
  private readonly runsByTenant = new Map<UUID, NightAuditRun[]>();
  private readonly postingsByTenant = new Map<UUID, NightAuditPosting[]>();

  constructor(
    private readonly reservationService: InMemoryReservationService,
    private readonly folioGateway: FolioGateway,
    private readonly auditStore: InMemoryAuditStore
  ) {}

  seedBusinessDate(tenantId: UUID, propertyId: UUID, businessDate: BusinessDate): void {
    this.businessDateByProperty.set(`${tenantId}:${propertyId}`, businessDate);
  }

  getBusinessDate(tenantId: UUID, propertyId: UUID): BusinessDate {
    const date = this.businessDateByProperty.get(`${tenantId}:${propertyId}`);
    if (!date) {
      throw new Error("Tesis iş günü (businessDate) tanımlı değil.");
    }
    return date;
  }

  listRuns(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly NightAuditRun[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.runsByTenant.get(tenantId) ?? []).filter((r) => r.propertyId === propertyId);
  }

  listPostings(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    businessDate?: BusinessDate
  ): readonly NightAuditPosting[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.postingsByTenant.get(tenantId) ?? []).filter(
      (p) => p.propertyId === propertyId && (!businessDate || p.businessDate === businessDate)
    );
  }

  /**
   * Gece denetimini çalıştırır veya yarıda kalmış bir çalışmayı güvenle devam ettirir.
   * Aynı iş günü için iki kez çalışsa da çift tahakkuk veya çift no-show oluşmaz.
   */
  runNightAudit(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly businessDate: BusinessDate;
      readonly ignoreOpenBlockers?: boolean;
    },
    meta: { ipAddress: string; userAgent: string },
    options?: { readonly simulateInterruptAfterStep?: NightAuditStep }
  ): { readonly run: NightAuditRun; readonly blockers: readonly NightAuditBlocker[] } {
    assertCan(subject, PERMISSIONS.PMS_NIGHT_AUDIT_RUN, {
      tenantId: params.tenantId,
      propertyId: params.propertyId
    });

    const runs = this.runsByTenant.get(params.tenantId) ?? [];
    let runIdx = runs.findIndex(
      (r) => r.propertyId === params.propertyId && r.businessDate === params.businessDate
    );

    if (runIdx === -1) {
      const created: NightAuditRun = {
        id: crypto.randomUUID(),
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        businessDate: params.businessDate,
        status: "RUNNING",
        currentStep: "CHECK_OPEN_ITEMS",
        completedStepKeys: [],
        postedRoomChargesCount: 0,
        postedRoomChargesMinor: 0,
        noShowProcessedCount: 0,
        currency: "TRY",
        startedBy: subject.userId,
        startedAt: new Date(),
        completedAt: null,
        lastError: null,
        version: 1
      };
      runs.push(created);
      this.runsByTenant.set(params.tenantId, runs);
      runIdx = runs.length - 1;
    }

    let run = runs[runIdx]!;
    if (run.status === "COMPLETED") {
      return { run, blockers: [] };
    }

    const completedSet = new Set<string>(run.completedStepKeys);
    const reservations = this.reservationService.listReservationsInternal(
      params.tenantId,
      params.propertyId
    );
    const foliosByResId = new Map(
      reservations.map((r) => [
        r.id,
        this.folioGateway.getFolioBalance(params.tenantId, params.propertyId, r.id)
      ])
    );

    // 1. Açık işlemler kontrolü
    let blockers: readonly NightAuditBlocker[] = [];
    if (!completedSet.has("STEP:CHECK_OPEN_ITEMS")) {
      blockers = findNightAuditBlockers({
        businessDate: params.businessDate,
        reservations,
        foliosByReservationId: foliosByResId
      });
      if (blockers.length > 0 && !params.ignoreOpenBlockers) {
        run = {
          ...run,
          status: "FAILED",
          currentStep: "CHECK_OPEN_ITEMS",
          lastError: blockers.map((b) => b.message).join(" | "),
          version: run.version + 1
        };
        runs[runIdx] = run;
        return { run, blockers };
      }
      completedSet.add("STEP:CHECK_OPEN_ITEMS");
      run = {
        ...run,
        status: "RUNNING",
        currentStep: "POST_ROOM_CHARGES",
        completedStepKeys: Array.from(completedSet),
        lastError: null,
        version: run.version + 1
      };
      runs[runIdx] = run;

      if (options?.simulateInterruptAfterStep === "CHECK_OPEN_ITEMS") {
        run = {
          ...run,
          status: "FAILED",
          lastError: "Simüle edilmiş kesinti (CHECK_OPEN_ITEMS sonrası).",
          version: run.version + 1
        };
        runs[runIdx] = run;
        throw new Error(run.lastError!);
      }
    }

    // 2. Oda ücreti tahakkuku (CHECKED_IN misafirler)
    if (!completedSet.has("STEP:POST_ROOM_CHARGES")) {
      const postings = this.postingsByTenant.get(params.tenantId) ?? [];
      let postedCount = run.postedRoomChargesCount;
      let postedMinor = run.postedRoomChargesMinor;

      for (const res of reservations) {
        if (res.status !== "CHECKED_IN") continue;
        const nightly = res.nightlyRates.find((n) => n.businessDate === params.businessDate);
        if (!nightly) continue;

        const key = buildNightAuditPostingKey({
          propertyId: params.propertyId,
          businessDate: params.businessDate,
          type: "ROOM_CHARGE",
          reservationId: res.id
        });
        if (completedSet.has(key)) continue;

        this.folioGateway.postCharge({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          reservationId: res.id,
          amountMinor: nightly.totalMinor,
          currency: nightly.currency,
          description: `Gece denetimi oda ücreti (${params.businessDate})`,
          idempotencyKey: key
        });

        postings.push({
          id: crypto.randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          nightAuditRunId: run.id,
          businessDate: params.businessDate,
          reservationId: res.id,
          postingType: "ROOM_CHARGE",
          amountMinor: nightly.totalMinor,
          currency: nightly.currency,
          idempotencyKey: key,
          createdAt: new Date()
        });
        completedSet.add(key);
        postedCount += 1;
        postedMinor += nightly.totalMinor;
      }

      this.postingsByTenant.set(params.tenantId, postings);
      completedSet.add("STEP:POST_ROOM_CHARGES");
      run = {
        ...run,
        currentStep: "PROCESS_NO_SHOWS",
        completedStepKeys: Array.from(completedSet),
        postedRoomChargesCount: postedCount,
        postedRoomChargesMinor: postedMinor,
        version: run.version + 1
      };
      runs[runIdx] = run;

      if (options?.simulateInterruptAfterStep === "POST_ROOM_CHARGES") {
        run = {
          ...run,
          status: "FAILED",
          lastError: "Simüle edilmiş kesinti (POST_ROOM_CHARGES sonrası).",
          version: run.version + 1
        };
        runs[runIdx] = run;
        throw new Error(run.lastError!);
      }
    }

    // 3. No-show işleme (giriş tarihi bugün olup hâlâ CONFIRMED kalanlar)
    if (!completedSet.has("STEP:PROCESS_NO_SHOWS")) {
      const postings = this.postingsByTenant.get(params.tenantId) ?? [];
      let noShowCount = run.noShowProcessedCount;

      for (const res of reservations) {
        if (res.status !== "CONFIRMED" || res.checkInDate !== params.businessDate) continue;
        const key = buildNightAuditPostingKey({
          propertyId: params.propertyId,
          businessDate: params.businessDate,
          type: "NO_SHOW_PENALTY",
          reservationId: res.id
        });
        if (completedSet.has(key)) continue;

        const penaltyMinor = calculatePenaltyMinor({
          policy: res.cancellationPolicy,
          nightlyRates: res.nightlyRates,
          totalAmountMinor: res.totalAmountMinor,
          currency: res.currency,
          kind: "NO_SHOW",
          hoursBeforeCheckIn: 0
        });

        const now = new Date();
        const updated = {
          ...res,
          status: "NO_SHOW" as const,
          penaltyAppliedMinor: penaltyMinor,
          version: res.version + 1,
          updatedAt: now
        };
        const change = buildReservationChangeRecord({
          id: crypto.randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          reservationId: res.id,
          changeType: "NO_SHOW",
          businessDate: params.businessDate,
          previousStatus: res.status,
          newStatus: "NO_SHOW",
          previousNights: res.nights,
          newNights: 0,
          previousAmountMinor: res.totalAmountMinor,
          newAmountMinor: penaltyMinor,
          actorUserId: subject.userId,
          reason: `Gece denetimi no-show (${params.businessDate})`,
          changedAt: now
        });
        this.reservationService.applyReservationUpdateInternal(
          params.tenantId,
          params.propertyId,
          updated,
          change
        );

        if (penaltyMinor > 0) {
          this.folioGateway.postCharge({
            tenantId: params.tenantId,
            propertyId: params.propertyId,
            reservationId: res.id,
            amountMinor: penaltyMinor,
            currency: res.currency,
            description: `No-show cezası (${params.businessDate})`,
            idempotencyKey: key
          });
        }

        postings.push({
          id: crypto.randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          nightAuditRunId: run.id,
          businessDate: params.businessDate,
          reservationId: res.id,
          postingType: "NO_SHOW_PENALTY",
          amountMinor: penaltyMinor,
          currency: res.currency,
          idempotencyKey: key,
          createdAt: now
        });
        completedSet.add(key);
        noShowCount += 1;
      }

      this.postingsByTenant.set(params.tenantId, postings);
      completedSet.add("STEP:PROCESS_NO_SHOWS");
      run = {
        ...run,
        currentStep: "CLOSE_BUSINESS_DATE",
        completedStepKeys: Array.from(completedSet),
        noShowProcessedCount: noShowCount,
        version: run.version + 1
      };
      runs[runIdx] = run;

      if (options?.simulateInterruptAfterStep === "PROCESS_NO_SHOWS") {
        run = {
          ...run,
          status: "FAILED",
          lastError: "Simüle edilmiş kesinti (PROCESS_NO_SHOWS sonrası).",
          version: run.version + 1
        };
        runs[runIdx] = run;
        throw new Error(run.lastError!);
      }
    }

    // 4. İş günü kapatma
    if (!completedSet.has("STEP:CLOSE_BUSINESS_DATE")) {
      const nextDate = addDaysToBusinessDate(params.businessDate, 1);
      this.businessDateByProperty.set(`${params.tenantId}:${params.propertyId}`, nextDate);
      completedSet.add("STEP:CLOSE_BUSINESS_DATE");

      const now = new Date();
      run = {
        ...run,
        status: "COMPLETED",
        currentStep: "CLOSE_BUSINESS_DATE",
        completedStepKeys: Array.from(completedSet),
        completedAt: now,
        lastError: null,
        version: run.version + 1
      };
      runs[runIdx] = run;

      this.auditStore.append(crypto.randomUUID(), {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        actorUserId: subject.userId,
        actorType: "USER",
        action: "pms.night_audit.completed",
        resourceType: "night_audit_run",
        resourceId: run.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        afterState: {
          closedBusinessDate: params.businessDate,
          nextBusinessDate: nextDate,
          postedRoomChargesCount: run.postedRoomChargesCount,
          postedRoomChargesMinor: run.postedRoomChargesMinor,
          noShowProcessedCount: run.noShowProcessedCount
        },
        createdAt: now
      });
    }

    return { run, blockers };
  }
}
