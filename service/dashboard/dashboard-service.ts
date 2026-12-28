import { randomUUID } from "node:crypto";
import {
  buildDashboardExcelCsv,
  buildDashboardPdfHtml,
  buildMultiPropertyComparison,
  buildPeriodComparisonSummary,
  classifyDataFinality,
  computeExecutiveKpis,
  computeNetProfitBridge,
  evaluateLeakRadar
} from "@/domain/dashboard/dashboard-rules";
import type {
  DashboardFxRate,
  DashboardTimeframe,
  DataFinalityBreakdown,
  ExecutiveEmailSchedule,
  ExecutiveKpiSnapshot,
  ExecutiveReportFormat,
  ExecutiveScheduleFrequency,
  LeakRadarSignalInput,
  LeakRadarSummary,
  MultiPropertyComparisonRow,
  NetProfitBridgeReport,
  NonOperatingBridgeInputs,
  PeriodComparisonReport,
  PropertyComparisonInput
} from "@/domain/dashboard/types";
import type { AccountingPeriod, JournalEntry, UsaliMapping } from "@/domain/finance/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export interface ExecutiveEmailDelivery {
  readonly id: UUID;
  readonly scheduleId: UUID;
  readonly recipients: readonly string[];
  readonly subject: string;
  readonly format: ExecutiveReportFormat;
  readonly sentAtUtc: Date;
}

export interface ExecutiveEmailAdapter {
  sendReport(params: {
    readonly scheduleId: UUID;
    readonly recipients: readonly string[];
    readonly subject: string;
    readonly format: ExecutiveReportFormat;
    readonly payload: string;
  }): Promise<ExecutiveEmailDelivery>;
}

export class SimulatedExecutiveEmailAdapter implements ExecutiveEmailAdapter {
  readonly deliveries: ExecutiveEmailDelivery[] = [];

  async sendReport(params: {
    readonly scheduleId: UUID;
    readonly recipients: readonly string[];
    readonly subject: string;
    readonly format: ExecutiveReportFormat;
    readonly payload: string;
  }): Promise<ExecutiveEmailDelivery> {
    const delivery: ExecutiveEmailDelivery = {
      id: randomUUID(),
      scheduleId: params.scheduleId,
      recipients: [...params.recipients],
      subject: params.subject,
      format: params.format,
      sentAtUtc: new Date()
    };
    this.deliveries.push(delivery);
    return delivery;
  }
}

export interface ExecutiveDashboardSnapshotInput {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly propertyName: string;
  readonly asOfDate: BusinessDate;
  readonly timeframe: DashboardTimeframe;
  readonly sellableRooms: number;
  readonly soldRooms: number;
  readonly roomsRevenueMinor: number;
  readonly budgetKpis: ExecutiveKpiSnapshot;
  readonly priorYearKpis: ExecutiveKpiSnapshot;
  readonly periods: readonly AccountingPeriod[];
  readonly usaliMappings: readonly UsaliMapping[];
  readonly journalEntries: readonly JournalEntry[];
  readonly closedBusinessDates: ReadonlySet<BusinessDate>;
  readonly nonOperating: NonOperatingBridgeInputs;
  readonly leakSignals: readonly LeakRadarSignalInput[];
  readonly multiPropertyInputs: readonly PropertyComparisonInput[];
  readonly reportingCurrency?: CurrencyCode;
}

export interface ExecutiveDashboardPayload {
  readonly kpis: ExecutiveKpiSnapshot;
  readonly periodComparison: PeriodComparisonReport;
  readonly netProfitBridge: NetProfitBridgeReport;
  readonly finality: DataFinalityBreakdown;
  readonly leakRadar: LeakRadarSummary;
  readonly multiProperty: readonly MultiPropertyComparisonRow[];
}

export interface DashboardExportResult {
  readonly exportLogId: UUID;
  readonly format: ExecutiveReportFormat;
  readonly filename: string;
  readonly content: string;
  readonly finalityStatus: "FINALIZED" | "ESTIMATED";
}

export class InMemoryExecutiveDashboardService {
  private readonly fxRates = new Map<UUID, DashboardFxRate>();
  private readonly schedules = new Map<UUID, ExecutiveEmailSchedule>();
  private readonly exportLogs: Array<{
    id: UUID;
    tenantId: UUID;
    propertyId: UUID;
    exportedByUserId: UUID;
    format: ExecutiveReportFormat;
    businessDate: BusinessDate;
    reportingCurrency: CurrencyCode;
    finalityStatus: "FINALIZED" | "ESTIMATED";
    createdAtUtc: Date;
  }> = [];

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore,
    private readonly emailAdapter: ExecutiveEmailAdapter = new SimulatedExecutiveEmailAdapter()
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  seedFxRates(rates: readonly DashboardFxRate[]): void {
    for (const rate of rates) {
      this.fxRates.set(rate.id, rate);
    }
  }

  seedSchedules(schedules: readonly ExecutiveEmailSchedule[]): void {
    for (const s of schedules) {
      this.schedules.set(s.id, s);
    }
  }

  listFxRates(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly DashboardFxRate[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.DASHBOARD_READ, { propertyId });
    return Array.from(this.fxRates.values()).filter((r) => r.tenantId === tenantId);
  }

  listSchedules(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly ExecutiveEmailSchedule[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.DASHBOARD_READ, { propertyId });
    return Array.from(this.schedules.values()).filter(
      (s) => s.tenantId === tenantId && s.propertyId === propertyId
    );
  }

  getExecutiveDashboard(
    subject: AuthSubject,
    input: ExecutiveDashboardSnapshotInput
  ): ExecutiveDashboardPayload {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.DASHBOARD_READ, { propertyId: input.propertyId });

    const baseCurrency = input.budgetKpis.currency;
    const reportingCurrency = input.reportingCurrency ?? baseCurrency;

    const netProfitBridge = computeNetProfitBridge({
      mappings: input.usaliMappings,
      entries: input.journalEntries,
      nonOperating: input.nonOperating,
      currency: baseCurrency
    });

    const kpis = computeExecutiveKpis({
      sellableRooms: input.sellableRooms,
      soldRooms: input.soldRooms,
      roomsRevenueMinor: input.roomsRevenueMinor,
      totalRevenueMinor: netProfitBridge.totalRevenueMinor,
      gopMinor: netProfitBridge.gopMinor,
      netProfitMinor: netProfitBridge.netProfitMinor,
      currency: baseCurrency
    });

    const periodComparison = buildPeriodComparisonSummary({
      timeframe: input.timeframe,
      asOfDate: input.asOfDate,
      actual: kpis,
      budget: input.budgetKpis,
      priorYear: input.priorYearKpis
    });

    const finality = classifyDataFinality({
      periods: input.periods,
      mappings: input.usaliMappings,
      entries: input.journalEntries,
      closedBusinessDates: input.closedBusinessDates,
      nonOperating: input.nonOperating,
      currency: baseCurrency
    });

    const leakRadar = evaluateLeakRadar(input.leakSignals, baseCurrency);

    const tenantFxRates = Array.from(this.fxRates.values()).filter(
      (r) => r.tenantId === input.tenantId
    );
    const multiProperty = buildMultiPropertyComparison({
      properties: input.multiPropertyInputs,
      reportingCurrency,
      fxRates: tenantFxRates
    });

    return {
      kpis,
      periodComparison,
      netProfitBridge,
      finality,
      leakRadar,
      multiProperty
    };
  }

  async upsertFxRate(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly fromCurrency: CurrencyCode;
      readonly toCurrency: CurrencyCode;
      readonly rateScaled10000: number;
      readonly effectiveDate: BusinessDate;
      readonly expectedVersion?: number;
      readonly idempotencyKey: string;
    }
  ): Promise<DashboardFxRate> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.DASHBOARD_FX_MANAGE, { propertyId: input.propertyId });

    if (!Number.isSafeInteger(input.rateScaled10000) || input.rateScaled10000 <= 0) {
      throw new Error("Döviz kuru pozitif tamsayı olmalıdır.");
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        key: input.idempotencyKey,
        route: "dashboard.fx.upsert",
        payload: input
      },
      async () => {
        const existing = input.id ? this.fxRates.get(input.id) : undefined;
        if (existing) {
          if (existing.tenantId !== input.tenantId) {
            throw new Error("Kiracı kapsamı uyuşmazlığı");
          }
          assertExpectedVersion(existing.version, input.expectedVersion ?? existing.version);
          const updated: DashboardFxRate = {
            ...existing,
            rateScaled10000: input.rateScaled10000,
            effectiveDate: input.effectiveDate,
            version: existing.version + 1
          };
          this.fxRates.set(updated.id, updated);
          this.auditStore.append({
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            actorUserId: subject.userId,
            action: "dashboard.fx_rate.updated",
            entityType: "dashboard_fx_rate",
            entityId: updated.id,
            beforeJson: existing,
            afterJson: updated
          });
          return updated;
        }

        const created: DashboardFxRate = {
          id: input.id ?? randomUUID(),
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          fromCurrency: input.fromCurrency,
          toCurrency: input.toCurrency,
          rateScaled10000: input.rateScaled10000,
          effectiveDate: input.effectiveDate,
          version: 1
        };
        this.fxRates.set(created.id, created);
        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "dashboard.fx_rate.created",
          entityType: "dashboard_fx_rate",
          entityId: created.id,
          beforeJson: null,
          afterJson: created
        });
        return created;
      }
    );
  }

  async createEmailSchedule(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly recipientEmails: readonly string[];
      readonly frequency: ExecutiveScheduleFrequency;
      readonly format: ExecutiveReportFormat;
      readonly includeLeakRadar: boolean;
      readonly includeMultiProperty: boolean;
      readonly sendHourUtc: number;
      readonly idempotencyKey: string;
    }
  ): Promise<ExecutiveEmailSchedule> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.DASHBOARD_SCHEDULE_MANAGE, { propertyId: input.propertyId });

    if (input.recipientEmails.length === 0) {
      throw new Error("En az bir alıcı e-posta adresi girilmelidir.");
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        key: input.idempotencyKey,
        route: "dashboard.schedule.create",
        payload: input
      },
      async () => {
        const created: ExecutiveEmailSchedule = {
          id: randomUUID(),
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          recipientEmails: [...input.recipientEmails],
          frequency: input.frequency,
          format: input.format,
          includeLeakRadar: input.includeLeakRadar,
          includeMultiProperty: input.includeMultiProperty,
          sendHourUtc: input.sendHourUtc,
          isActive: true,
          lastSentAtUtc: null,
          version: 1
        };
        this.schedules.set(created.id, created);
        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "dashboard.email_schedule.created",
          entityType: "dashboard_email_schedule",
          entityId: created.id,
          beforeJson: null,
          afterJson: created
        });
        return created;
      }
    );
  }

  async triggerScheduledEmail(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly scheduleId: UUID;
      readonly expectedVersion: number;
      readonly snapshot: ExecutiveDashboardSnapshotInput;
      readonly idempotencyKey: string;
    }
  ): Promise<{
    readonly schedule: ExecutiveEmailSchedule;
    readonly delivery: ExecutiveEmailDelivery;
  }> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.DASHBOARD_SCHEDULE_MANAGE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        key: input.idempotencyKey,
        route: "dashboard.schedule.trigger",
        payload: { scheduleId: input.scheduleId, expectedVersion: input.expectedVersion }
      },
      async () => {
        const schedule = this.schedules.get(input.scheduleId);
        if (
          !schedule ||
          schedule.tenantId !== input.tenantId ||
          schedule.propertyId !== input.propertyId
        ) {
          throw new Error("Zamanlanmış rapor bulunamadı.");
        }
        assertExpectedVersion(schedule.version, input.expectedVersion);

        const dashboard = this.getExecutiveDashboard(subject, input.snapshot);
        const payload =
          schedule.format === "EXCEL"
            ? buildDashboardExcelCsv({
                propertyName: input.snapshot.propertyName,
                businessDate: input.snapshot.asOfDate,
                kpis: dashboard.kpis,
                bridge: dashboard.netProfitBridge,
                finality: dashboard.finality
              })
            : buildDashboardPdfHtml({
                propertyName: input.snapshot.propertyName,
                businessDate: input.snapshot.asOfDate,
                kpis: dashboard.kpis,
                bridge: dashboard.netProfitBridge,
                finality: dashboard.finality,
                leakRadar: dashboard.leakRadar
              });

        const delivery = await this.emailAdapter.sendReport({
          scheduleId: schedule.id,
          recipients: schedule.recipientEmails,
          subject: `${input.snapshot.propertyName} — Yönetim Özeti (${input.snapshot.asOfDate})`,
          format: schedule.format,
          payload
        });

        const updated: ExecutiveEmailSchedule = {
          ...schedule,
          lastSentAtUtc: delivery.sentAtUtc,
          version: schedule.version + 1
        };
        this.schedules.set(updated.id, updated);

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "dashboard.email_schedule.triggered",
          entityType: "dashboard_email_schedule",
          entityId: updated.id,
          beforeJson: schedule,
          afterJson: { schedule: updated, deliveryId: delivery.id }
        });

        return { schedule: updated, delivery };
      }
    );
  }

  async exportDashboardReport(
    subject: AuthSubject,
    input: {
      readonly format: ExecutiveReportFormat;
      readonly snapshot: ExecutiveDashboardSnapshotInput;
      readonly idempotencyKey: string;
    }
  ): Promise<DashboardExportResult> {
    this.assertScope(subject, input.snapshot.tenantId, input.snapshot.propertyId);
    assertCan(subject, PERMISSIONS.DASHBOARD_EXPORT, { propertyId: input.snapshot.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.snapshot.tenantId,
        key: input.idempotencyKey,
        route: "dashboard.report.export",
        payload: {
          format: input.format,
          propertyId: input.snapshot.propertyId,
          asOfDate: input.snapshot.asOfDate
        }
      },
      async () => {
        const dashboard = this.getExecutiveDashboard(subject, input.snapshot);
        const content =
          input.format === "EXCEL"
            ? buildDashboardExcelCsv({
                propertyName: input.snapshot.propertyName,
                businessDate: input.snapshot.asOfDate,
                kpis: dashboard.kpis,
                bridge: dashboard.netProfitBridge,
                finality: dashboard.finality
              })
            : buildDashboardPdfHtml({
                propertyName: input.snapshot.propertyName,
                businessDate: input.snapshot.asOfDate,
                kpis: dashboard.kpis,
                bridge: dashboard.netProfitBridge,
                finality: dashboard.finality,
                leakRadar: dashboard.leakRadar
              });

        const exportLogId = randomUUID();
        this.exportLogs.push({
          id: exportLogId,
          tenantId: input.snapshot.tenantId,
          propertyId: input.snapshot.propertyId,
          exportedByUserId: subject.userId,
          format: input.format,
          businessDate: input.snapshot.asOfDate,
          reportingCurrency: input.snapshot.reportingCurrency ?? dashboard.kpis.currency,
          finalityStatus: dashboard.finality.status,
          createdAtUtc: new Date()
        });

        this.auditStore.append({
          tenantId: input.snapshot.tenantId,
          propertyId: input.snapshot.propertyId,
          actorUserId: subject.userId,
          action: "dashboard.report.exported",
          entityType: "dashboard_export_log",
          entityId: exportLogId,
          beforeJson: null,
          afterJson: {
            format: input.format,
            businessDate: input.snapshot.asOfDate,
            finalityStatus: dashboard.finality.status
          }
        });

        const ext = input.format === "EXCEL" ? "csv" : "html";
        return {
          exportLogId,
          format: input.format,
          filename: `executive-dashboard-${input.snapshot.asOfDate}.${ext}`,
          content,
          finalityStatus: dashboard.finality.status
        };
      }
    );
  }
}
