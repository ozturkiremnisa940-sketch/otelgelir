import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE9_DEMO_DATA, PHASE13_DEMO_DATA } from "@/data/seed";
import {
  buildMultiPropertyComparison,
  buildPeriodComparisonSummary,
  classifyDataFinality,
  computeExecutiveKpis,
  computeNetProfitBridge,
  convertMoneyMinor,
  evaluateLeakRadar
} from "@/domain/dashboard/dashboard-rules";
import { computeUsaliStatement } from "@/domain/finance/finance-rules";
import type { AuthSubject } from "@/domain/rbac/can";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import {
  InMemoryExecutiveDashboardService,
  SimulatedExecutiveEmailAdapter,
  type ExecutiveDashboardSnapshotInput
} from "@/service/dashboard/dashboard-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const TENANT_B = PHASE2_SEED.tenants[1]!.id;
const PROP_A1 = PHASE2_SEED.properties[0]!.id;

const managerSubject: AuthSubject = {
  userId: PHASE2_SEED.users[0]!.id,
  tenantId: TENANT_A,
  activePropertyId: PROP_A1,
  roleCode: "PROPERTY_MANAGER",
  departmentId: null,
  activeShiftId: null
};

const housekeepingSubject: AuthSubject = {
  userId: "u-hk-1",
  tenantId: TENANT_A,
  activePropertyId: PROP_A1,
  roleCode: "HOUSEKEEPING",
  departmentId: "dep-hk",
  activeShiftId: "shift-1"
};

function createSnapshotInput(
  overrides: Partial<ExecutiveDashboardSnapshotInput> = {}
): ExecutiveDashboardSnapshotInput {
  const budgetKpis = computeExecutiveKpis({
    sellableRooms: 60,
    soldRooms: 48,
    roomsRevenueMinor: 17_500_000,
    totalRevenueMinor: 23_000_000,
    gopMinor: 9_000_000,
    netProfitMinor: 5_500_000,
    currency: "TRY"
  });
  const priorYearKpis = computeExecutiveKpis({
    sellableRooms: 60,
    soldRooms: 44,
    roomsRevenueMinor: 15_000_000,
    totalRevenueMinor: 20_000_000,
    gopMinor: 7_500_000,
    netProfitMinor: 4_500_000,
    currency: "TRY"
  });

  return {
    tenantId: TENANT_A,
    propertyId: PROP_A1,
    propertyName: "Grand Antalya Resort",
    asOfDate: PHASE13_DEMO_DATA.asOfDate,
    timeframe: "TODAY",
    sellableRooms: PHASE13_DEMO_DATA.sellableRooms,
    soldRooms: PHASE13_DEMO_DATA.soldRoomsByTimeframe.TODAY,
    roomsRevenueMinor: PHASE13_DEMO_DATA.roomsRevenueMinorByTimeframe.TODAY,
    budgetKpis,
    priorYearKpis,
    periods: PHASE13_DEMO_DATA.periods,
    usaliMappings: PHASE9_DEMO_DATA.usaliMappings,
    journalEntries: PHASE9_DEMO_DATA.journalEntries,
    closedBusinessDates: new Set(PHASE13_DEMO_DATA.closedBusinessDates),
    nonOperating: PHASE13_DEMO_DATA.nonOperatingInputs,
    leakSignals: PHASE13_DEMO_DATA.leakSignals,
    multiPropertyInputs: PHASE13_DEMO_DATA.multiPropertySnapshots.map((s) => ({
      propertyId: s.propertyId,
      propertyCode: s.propertyCode,
      propertyName: s.propertyName,
      kpis: computeExecutiveKpis({
        sellableRooms: s.sellableRooms,
        soldRooms: s.soldRooms,
        roomsRevenueMinor: s.roomsRevenueMinor,
        totalRevenueMinor: s.totalRevenueMinor,
        gopMinor: s.gopMinor,
        netProfitMinor: s.netProfitMinor,
        currency: s.currency
      }),
      leakImpactMinor: s.leakImpactMinor,
      finalityStatus: s.finalityStatus
    })),
    reportingCurrency: "TRY",
    ...overrides
  };
}

describe("Faz 13 — Yönetim Dashboard", () => {
  it("Kabul Kriteri: Dashboard gelir, gider ve GOP rakamları Finans USALI raporuyla birebir aynıdır", () => {
    const usali = computeUsaliStatement(
      PHASE9_DEMO_DATA.usaliMappings,
      PHASE9_DEMO_DATA.journalEntries,
      "TRY"
    );
    const bridge = computeNetProfitBridge({
      mappings: PHASE9_DEMO_DATA.usaliMappings,
      entries: PHASE9_DEMO_DATA.journalEntries,
      nonOperating: PHASE13_DEMO_DATA.nonOperatingInputs,
      currency: "TRY"
    });

    expect(bridge.totalRevenueMinor).toBe(usali.totalRevenueMinor);
    expect(bridge.undistributedExpenseMinor).toBe(usali.totalUndistributedExpensesMinor);
    expect(bridge.gopMinor).toBe(usali.gopMinor);

    const gopStep = bridge.steps.find((s) => s.stepCode === "GOP");
    expect(gopStep?.runningTotalMinor).toBe(usali.gopMinor);
    expect(gopStep?.sourceJournalEntryIds.length).toBeGreaterThan(0);

    const { nonOperatingInputs } = PHASE13_DEMO_DATA;
    const expectedEbitda =
      usali.gopMinor -
      nonOperatingInputs.managementFeeMinor -
      nonOperatingInputs.rentMinor -
      nonOperatingInputs.insuranceMinor;
    const expectedNetProfit =
      expectedEbitda -
      nonOperatingInputs.depreciationMinor -
      nonOperatingInputs.interestMinor -
      nonOperatingInputs.taxMinor;

    expect(bridge.ebitdaMinor).toBe(expectedEbitda);
    expect(bridge.netProfitMinor).toBe(expectedNetProfit);
  });

  it("OCC, ADR, RevPAR, TRevPAR, GOP, GOPPAR ve bütçe/geçen yıl karşılaştırmasını kuruş tamsayıyla hesaplar", () => {
    const actual = computeExecutiveKpis({
      sellableRooms: 60,
      soldRooms: 45,
      roomsRevenueMinor: 18_000_000,
      totalRevenueMinor: 24_000_000,
      gopMinor: 9_000_000,
      netProfitMinor: 6_000_000,
      currency: "TRY"
    });

    expect(actual.occBps).toBe(7500);
    expect(actual.adrMinor).toBe(400_000);
    expect(actual.revParMinor).toBe(300_000);
    expect(actual.tRevParMinor).toBe(400_000);
    expect(actual.gopParMinor).toBe(150_000);
    expect(actual.gopMarginBps).toBe(3750);

    const comparison = buildPeriodComparisonSummary({
      timeframe: "MTD",
      asOfDate: "2026-12-27",
      actual,
      budget: { ...actual, adrMinor: 380_000 },
      priorYear: { ...actual, adrMinor: 350_000 }
    });

    const adrMetric = comparison.metrics.find((m) => m.metricCode === "ADR");
    expect(adrMetric?.vsBudgetDelta).toBe(20_000);
    expect(adrMetric?.vsPriorYearDelta).toBe(50_000);
  });

  it("kesinleşmiş ve tahmini veriyi ayırır; dönem kapanmadığında uyarı üretir", () => {
    const openBreakdown = classifyDataFinality({
      periods: PHASE13_DEMO_DATA.periods,
      mappings: PHASE9_DEMO_DATA.usaliMappings,
      entries: PHASE9_DEMO_DATA.journalEntries,
      closedBusinessDates: new Set(["2026-12-25"]),
      nonOperating: PHASE13_DEMO_DATA.nonOperatingInputs,
      currency: "TRY"
    });

    expect(openBreakdown.status).toBe("ESTIMATED");
    expect(openBreakdown.isPeriodClosed).toBe(false);
    expect(openBreakdown.warningTr).toContain("Dönem henüz kapanmadı");

    const closedPeriods = PHASE13_DEMO_DATA.periods.map((p) => ({
      ...p,
      status: "LOCKED" as const
    }));
    const allDates = new Set(PHASE9_DEMO_DATA.journalEntries.map((e) => e.businessDate));
    const closedBreakdown = classifyDataFinality({
      periods: closedPeriods,
      mappings: PHASE9_DEMO_DATA.usaliMappings,
      entries: PHASE9_DEMO_DATA.journalEntries,
      closedBusinessDates: allDates,
      nonOperating: PHASE13_DEMO_DATA.nonOperatingInputs,
      currency: "TRY"
    });

    expect(closedBreakdown.status).toBe("FINALIZED");
    expect(closedBreakdown.isPeriodClosed).toBe(true);
    expect(closedBreakdown.warningTr).toBeNull();
  });

  it("kaçak radarında 4 kategoriyi (stok, enerji, iptal/override, kasa farkı) değerlendirir", () => {
    const radar = evaluateLeakRadar(PHASE13_DEMO_DATA.leakSignals, "TRY");
    expect(radar.alerts.length).toBe(4);
    expect(radar.totalEstimatedImpactMinor).toBe(1_470_000);
    expect(radar.alerts.map((a) => a.category)).toEqual(
      expect.arrayContaining([
        "STOCK_VARIANCE",
        "ENERGY_ANOMALY",
        "CANCELLATION_OVERRIDE",
        "CASH_VARIANCE"
      ])
    );
  });

  it("çoklu tesis karşılaştırması ve para birimi dönüşümünü (EUR -> TRY) tamsayıyla yapar", () => {
    expect(convertMoneyMinor(100_000, "EUR", "TRY", 365_000)).toBe(3_650_000);

    const rows = buildMultiPropertyComparison({
      properties: createSnapshotInput().multiPropertyInputs,
      reportingCurrency: "TRY",
      fxRates: PHASE13_DEMO_DATA.fxRates
    });

    expect(rows.length).toBe(2);
    const kapadokya = rows.find((r) => r.propertyCode === "NAV-KAP");
    expect(kapadokya?.originalCurrency).toBe("EUR");
    expect(kapadokya?.reportingCurrency).toBe("TRY");
    expect(kapadokya?.totalRevenueMinor).toBe(convertMoneyMinor(640_000, "EUR", "TRY", 365_000));
  });

  it("PDF/Excel dışa aktarma, zamanlanmış e-posta gönderimi, idempotency ve audit log çalışır", async () => {
    const audit = new InMemoryAuditStore();
    const idem = new InMemoryIdempotencyStore();
    const emailAdapter = new SimulatedExecutiveEmailAdapter();
    const service = new InMemoryExecutiveDashboardService(audit, idem, emailAdapter);

    service.seedFxRates(PHASE13_DEMO_DATA.fxRates);
    service.seedSchedules(PHASE13_DEMO_DATA.emailSchedules);

    const snapshot = createSnapshotInput();
    const dashboard = service.getExecutiveDashboard(managerSubject, snapshot);
    expect(dashboard.netProfitBridge.gopMinor).toBe(dashboard.kpis.gopMinor);

    const csv1 = await service.exportDashboardReport(managerSubject, {
      format: "EXCEL",
      snapshot,
      idempotencyKey: "exp-1"
    });
    const csv2 = await service.exportDashboardReport(managerSubject, {
      format: "EXCEL",
      snapshot,
      idempotencyKey: "exp-1"
    });
    expect(csv1.exportLogId).toBe(csv2.exportLogId);
    expect(csv1.content).toContain("BRIDGE,GOP");

    const pdf = await service.exportDashboardReport(managerSubject, {
      format: "PDF",
      snapshot,
      idempotencyKey: "exp-2"
    });
    expect(pdf.content).toContain("Yönetim Özeti");

    const schedule = PHASE13_DEMO_DATA.emailSchedules[0]!;
    const triggerRes = await service.triggerScheduledEmail(managerSubject, {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      scheduleId: schedule.id,
      expectedVersion: schedule.version,
      snapshot,
      idempotencyKey: "trig-1"
    });
    expect(triggerRes.schedule.version).toBe(2);
    expect(emailAdapter.deliveries.length).toBe(1);

    const logs = audit.listByTenant(TENANT_A);
    expect(logs.some((l) => l.action === "dashboard.report.exported")).toBe(true);
    expect(logs.some((l) => l.action === "dashboard.email_schedule.triggered")).toBe(true);
  });

  it("yetkisiz rol ve çapraz kiracı erişimini reddeder", async () => {
    const audit = new InMemoryAuditStore();
    const idem = new InMemoryIdempotencyStore();
    const service = new InMemoryExecutiveDashboardService(audit, idem);
    const snapshot = createSnapshotInput();

    expect(() => service.getExecutiveDashboard(housekeepingSubject, snapshot)).toThrow();

    const crossTenantSubject: AuthSubject = {
      ...managerSubject,
      tenantId: TENANT_B
    };
    expect(() => service.getExecutiveDashboard(crossTenantSubject, snapshot)).toThrow(
      "Kiracı veya tesis kapsamı uyuşmazlığı"
    );
  });
});
