import { computeUsaliStatement } from "@/domain/finance/finance-rules";
import type { AccountingPeriod, JournalEntry, UsaliMapping } from "@/domain/finance/types";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type {
  DashboardFxRate,
  DashboardTimeframe,
  DataFinalityBreakdown,
  ExecutiveKpiSnapshot,
  KpiComparisonMetric,
  LeakRadarAlert,
  LeakRadarSignalInput,
  LeakRadarSummary,
  LeakSeverity,
  MultiPropertyComparisonRow,
  NetProfitBridgeReport,
  NetProfitBridgeStep,
  NonOperatingBridgeInputs,
  PeriodComparisonReport,
  PropertyComparisonInput
} from "@/domain/dashboard/types";

/**
 * Otel KPI'larını (OCC, ADR, RevPAR, TRevPAR, GOP, GOPPAR) kuruş (minor unit)
 * ve baz puan (bps: 10_000 = %100) cinsinden hesaplar.
 */
export function computeExecutiveKpis(params: {
  readonly sellableRooms: number;
  readonly soldRooms: number;
  readonly roomsRevenueMinor: number;
  readonly totalRevenueMinor: number;
  readonly gopMinor: number;
  readonly netProfitMinor: number;
  readonly currency: CurrencyCode;
}): ExecutiveKpiSnapshot {
  const sellable = Math.max(0, Math.trunc(params.sellableRooms));
  const sold = Math.max(0, Math.trunc(params.soldRooms));

  const occBps = sellable === 0 ? 0 : Math.round((sold * 10_000) / sellable);
  const adrMinor = sold === 0 ? 0 : Math.round(params.roomsRevenueMinor / sold);
  const revParMinor = sellable === 0 ? 0 : Math.round(params.roomsRevenueMinor / sellable);
  const tRevParMinor = sellable === 0 ? 0 : Math.round(params.totalRevenueMinor / sellable);
  const gopParMinor = sellable === 0 ? 0 : Math.round(params.gopMinor / sellable);
  const gopMarginBps =
    params.totalRevenueMinor === 0
      ? 0
      : Math.round((params.gopMinor * 10_000) / params.totalRevenueMinor);

  return {
    sellableRooms: sellable,
    soldRooms: sold,
    occBps,
    adrMinor,
    revParMinor,
    tRevParMinor,
    roomsRevenueMinor: params.roomsRevenueMinor,
    totalRevenueMinor: params.totalRevenueMinor,
    gopMinor: params.gopMinor,
    gopParMinor,
    gopMarginBps,
    netProfitMinor: params.netProfitMinor,
    currency: params.currency
  };
}

function computeDeltaBps(actual: number, baseline: number): number {
  if (baseline === 0) return actual === 0 ? 0 : 10_000;
  return Math.round(((actual - baseline) * 10_000) / Math.abs(baseline));
}

/**
 * Bugün, MTD ve YTD dönemleri için bütçe ve geçen yıl karşılaştırması üretir.
 */
export function buildPeriodComparisonSummary(params: {
  readonly timeframe: DashboardTimeframe;
  readonly asOfDate: BusinessDate;
  readonly actual: ExecutiveKpiSnapshot;
  readonly budget: ExecutiveKpiSnapshot;
  readonly priorYear: ExecutiveKpiSnapshot;
}): PeriodComparisonReport {
  const { actual, budget, priorYear } = params;
  const currency = actual.currency;

  const defs: ReadonlyArray<{
    code: KpiComparisonMetric["metricCode"];
    a: number;
    b: number;
    p: number;
    isBps: boolean;
  }> = [
    { code: "OCC", a: actual.occBps, b: budget.occBps, p: priorYear.occBps, isBps: true },
    { code: "ADR", a: actual.adrMinor, b: budget.adrMinor, p: priorYear.adrMinor, isBps: false },
    {
      code: "REVPAR",
      a: actual.revParMinor,
      b: budget.revParMinor,
      p: priorYear.revParMinor,
      isBps: false
    },
    {
      code: "TREVPAR",
      a: actual.tRevParMinor,
      b: budget.tRevParMinor,
      p: priorYear.tRevParMinor,
      isBps: false
    },
    {
      code: "TOTAL_REVENUE",
      a: actual.totalRevenueMinor,
      b: budget.totalRevenueMinor,
      p: priorYear.totalRevenueMinor,
      isBps: false
    },
    { code: "GOP", a: actual.gopMinor, b: budget.gopMinor, p: priorYear.gopMinor, isBps: false },
    {
      code: "GOPPAR",
      a: actual.gopParMinor,
      b: budget.gopParMinor,
      p: priorYear.gopParMinor,
      isBps: false
    },
    {
      code: "NET_PROFIT",
      a: actual.netProfitMinor,
      b: budget.netProfitMinor,
      p: priorYear.netProfitMinor,
      isBps: false
    }
  ];

  const metrics: KpiComparisonMetric[] = defs.map((d) => ({
    metricCode: d.code,
    actualValue: d.a,
    budgetValue: d.b,
    priorYearValue: d.p,
    vsBudgetDelta: d.a - d.b,
    vsBudgetBps: computeDeltaBps(d.a, d.b),
    vsPriorYearDelta: d.a - d.p,
    vsPriorYearBps: computeDeltaBps(d.a, d.p),
    isBpsMetric: d.isBps,
    currency
  }));

  return {
    timeframe: params.timeframe,
    asOfDate: params.asOfDate,
    metrics
  };
}

/**
 * Net kâr mutabakat köprüsü:
 * gelir -> departman giderleri -> dağıtılmamış giderler -> GOP
 * -> yönetim ücreti, kira, sigorta -> EBITDA -> amortisman -> faiz -> vergi -> net kâr.
 *
 * USALI gelir/gider/GOP kısmı doğrudan `computeUsaliStatement` ile hesaplanır;
 * bu sayede Dashboard rakamları Finans USALI raporuyla kuruşuna kadar birebir aynıdır.
 */
export function computeNetProfitBridge(params: {
  readonly mappings: readonly UsaliMapping[];
  readonly entries: readonly JournalEntry[];
  readonly nonOperating: NonOperatingBridgeInputs;
  readonly currency?: CurrencyCode;
}): NetProfitBridgeReport {
  const currency = params.currency ?? "TRY";
  const usali = computeUsaliStatement(params.mappings, params.entries, currency);

  const sectionByName = new Map(usali.sections.map((s) => [s.section, s]));
  const getSection = (name: Parameters<typeof sectionByName.get>[0]) => sectionByName.get(name);

  const revSections = [
    getSection("ROOMS_REVENUE"),
    getSection("FB_REVENUE"),
    getSection("OTHER_OPERATING_REVENUE")
  ];
  const deptExpSections = [
    getSection("ROOMS_EXPENSE"),
    getSection("FB_EXPENSE"),
    getSection("OTHER_OPERATING_EXPENSE")
  ];
  const undistSections = [
    getSection("UNDISTRIBUTED_ADMIN"),
    getSection("UNDISTRIBUTED_MARKETING"),
    getSection("UNDISTRIBUTED_MAINTENANCE"),
    getSection("UNDISTRIBUTED_UTILITIES")
  ];

  const collectCodes = (list: Array<ReturnType<typeof getSection>>) =>
    Array.from(new Set(list.flatMap((s) => s?.accountCodes ?? []))).sort();
  const collectEntries = (list: Array<ReturnType<typeof getSection>>) =>
    Array.from(new Set(list.flatMap((s) => s?.journalEntryIds ?? [])));

  const totalRevenueMinor = usali.totalRevenueMinor;
  const departmentalExpenseMinor =
    (getSection("ROOMS_EXPENSE")?.amountMinor ?? 0) +
    (getSection("FB_EXPENSE")?.amountMinor ?? 0) +
    (getSection("OTHER_OPERATING_EXPENSE")?.amountMinor ?? 0);
  const undistributedExpenseMinor = usali.totalUndistributedExpensesMinor;
  const gopMinor = usali.gopMinor;

  const { nonOperating } = params;
  const ebitdaMinor =
    gopMinor -
    nonOperating.managementFeeMinor -
    nonOperating.rentMinor -
    nonOperating.insuranceMinor;
  const netProfitMinor =
    ebitdaMinor -
    nonOperating.depreciationMinor -
    nonOperating.interestMinor -
    nonOperating.taxMinor;

  const steps: NetProfitBridgeStep[] = [
    {
      stepCode: "REVENUE",
      labelTr: "Toplam İşletme Geliri",
      labelEn: "Total Operating Revenue",
      deltaMinor: totalRevenueMinor,
      runningTotalMinor: totalRevenueMinor,
      isSubtotal: false,
      includedDescriptionTr:
        "Oda konaklama, F&B restoran/bar ve spa/diğer işletme gelirleri toplamı",
      includedDescriptionEn: "Rooms, F&B dining/bar, and spa/other operating revenues",
      accountCodes: collectCodes(revSections),
      sourceJournalEntryIds: collectEntries(revSections),
      currency
    },
    {
      stepCode: "DEPARTMENTAL_EXPENSE",
      labelTr: "Departman Giderleri",
      labelEn: "Departmental Expenses",
      deltaMinor: -departmentalExpenseMinor,
      runningTotalMinor: totalRevenueMinor - departmentalExpenseMinor,
      isSubtotal: false,
      includedDescriptionTr:
        "Oda temizlik/çamaşır/malzeme, F&B hammadde maliyeti ve departman personel giderleri",
      includedDescriptionEn: "Rooms housekeeping/supplies, F&B COGS, and departmental payroll",
      accountCodes: collectCodes(deptExpSections),
      sourceJournalEntryIds: collectEntries(deptExpSections),
      currency
    },
    {
      stepCode: "UNDISTRIBUTED_EXPENSE",
      labelTr: "Dağıtılmamış Giderler",
      labelEn: "Undistributed Operating Expenses",
      deltaMinor: -undistributedExpenseMinor,
      runningTotalMinor: gopMinor,
      isSubtotal: false,
      includedDescriptionTr:
        "Genel yönetim, satış/pazarlama, teknik bakım ve enerji/abonelik giderleri",
      includedDescriptionEn:
        "Admin & general, sales/marketing, property maintenance, and utilities",
      accountCodes: collectCodes(undistSections),
      sourceJournalEntryIds: collectEntries(undistSections),
      currency
    },
    {
      stepCode: "GOP",
      labelTr: "Brüt İşletme Kârı (GOP)",
      labelEn: "Gross Operating Profit (GOP)",
      deltaMinor: gopMinor,
      runningTotalMinor: gopMinor,
      isSubtotal: true,
      includedDescriptionTr:
        "USALI Departman Kârları toplamı eksi Dağıtılmamış Giderler (Finans raporuyla birebir)",
      includedDescriptionEn:
        "Total Departmental Profit minus Undistributed Expenses (matches Finance USALI 1:1)",
      accountCodes: collectCodes([...revSections, ...deptExpSections, ...undistSections]),
      sourceJournalEntryIds: collectEntries([
        ...revSections,
        ...deptExpSections,
        ...undistSections
      ]),
      currency
    },
    {
      stepCode: "MANAGEMENT_FEE",
      labelTr: "Yönetim Ücreti",
      labelEn: "Management Fee",
      deltaMinor: -nonOperating.managementFeeMinor,
      runningTotalMinor: gopMinor - nonOperating.managementFeeMinor,
      isSubtotal: false,
      includedDescriptionTr: "İşletmeci marka/yönetim sözleşmesi temel ve teşvik ücretleri",
      includedDescriptionEn: "Base and incentive operator management fees",
      accountCodes: nonOperating.managementFeeAccountCodes ?? ["770.10"],
      sourceJournalEntryIds: nonOperating.managementFeeEntryIds ?? [],
      currency
    },
    {
      stepCode: "RENT",
      labelTr: "Kira Gideri",
      labelEn: "Property Rent",
      deltaMinor: -nonOperating.rentMinor,
      runningTotalMinor: gopMinor - nonOperating.managementFeeMinor - nonOperating.rentMinor,
      isSubtotal: false,
      includedDescriptionTr: "Tesis sabit/ciro bazlı kira tahakkukları",
      includedDescriptionEn: "Fixed or revenue-linked property lease accruals",
      accountCodes: nonOperating.rentAccountCodes ?? ["770.20"],
      sourceJournalEntryIds: nonOperating.rentEntryIds ?? [],
      currency
    },
    {
      stepCode: "INSURANCE",
      labelTr: "Sigorta Gideri",
      labelEn: "Property Insurance",
      deltaMinor: -nonOperating.insuranceMinor,
      runningTotalMinor: ebitdaMinor,
      isSubtotal: false,
      includedDescriptionTr: "Bina, yangın, iş durması ve üçüncü şahıs sorumluluk sigortaları",
      includedDescriptionEn: "Building, fire, business interruption, and liability insurance",
      accountCodes: nonOperating.insuranceAccountCodes ?? ["770.30"],
      sourceJournalEntryIds: nonOperating.insuranceEntryIds ?? [],
      currency
    },
    {
      stepCode: "EBITDA",
      labelTr: "EBITDA (FAVÖK)",
      labelEn: "EBITDA",
      deltaMinor: ebitdaMinor,
      runningTotalMinor: ebitdaMinor,
      isSubtotal: true,
      includedDescriptionTr: "GOP eksi Yönetim Ücreti, Kira ve Sigorta",
      includedDescriptionEn: "GOP minus Management Fee, Rent, and Insurance",
      accountCodes: [],
      sourceJournalEntryIds: [],
      currency
    },
    {
      stepCode: "DEPRECIATION",
      labelTr: "Amortisman",
      labelEn: "Depreciation & Amortization",
      deltaMinor: -nonOperating.depreciationMinor,
      runningTotalMinor: ebitdaMinor - nonOperating.depreciationMinor,
      isSubtotal: false,
      includedDescriptionTr: "Bina, demirbaş, FF&E ve yazılım amortisman payları",
      includedDescriptionEn: "Building, FF&E, and software depreciation charges",
      accountCodes: nonOperating.depreciationAccountCodes ?? ["770.40"],
      sourceJournalEntryIds: nonOperating.depreciationEntryIds ?? [],
      currency
    },
    {
      stepCode: "INTEREST",
      labelTr: "Faiz & Finansman Gideri",
      labelEn: "Interest Expense",
      deltaMinor: -nonOperating.interestMinor,
      runningTotalMinor: ebitdaMinor - nonOperating.depreciationMinor - nonOperating.interestMinor,
      isSubtotal: false,
      includedDescriptionTr: "Yatırım ve işletme kredisi faiz giderleri",
      includedDescriptionEn: "Term loan and working capital interest expenses",
      accountCodes: nonOperating.interestAccountCodes ?? ["780.01"],
      sourceJournalEntryIds: nonOperating.interestEntryIds ?? [],
      currency
    },
    {
      stepCode: "TAX",
      labelTr: "Vergi Karşılığı",
      labelEn: "Income Tax Provision",
      deltaMinor: -nonOperating.taxMinor,
      runningTotalMinor: netProfitMinor,
      isSubtotal: false,
      includedDescriptionTr: "Kurumlar vergisi ve dönem sonu vergi karşılıkları",
      includedDescriptionEn: "Corporate income tax and period tax provisions",
      accountCodes: nonOperating.taxAccountCodes ?? ["691.01"],
      sourceJournalEntryIds: nonOperating.taxEntryIds ?? [],
      currency
    },
    {
      stepCode: "NET_PROFIT",
      labelTr: "Net Kâr",
      labelEn: "Net Profit",
      deltaMinor: netProfitMinor,
      runningTotalMinor: netProfitMinor,
      isSubtotal: true,
      includedDescriptionTr: "Tüm işletme ve finansman giderleri ile vergi sonrası net dönem kârı",
      includedDescriptionEn: "Bottom-line net income after all operating, financing, and tax items",
      accountCodes: [],
      sourceJournalEntryIds: [],
      currency
    }
  ];

  return {
    steps,
    totalRevenueMinor,
    departmentalExpenseMinor,
    undistributedExpenseMinor,
    gopMinor,
    ebitdaMinor,
    netProfitMinor,
    currency
  };
}

/**
 * Kesinleşmiş (kilitli muhasebe dönemi + kapalı gece denetimi) ve tahmini (açık dönem) veriyi ayırır.
 */
export function classifyDataFinality(params: {
  readonly periods: readonly AccountingPeriod[];
  readonly mappings: readonly UsaliMapping[];
  readonly entries: readonly JournalEntry[];
  readonly closedBusinessDates: ReadonlySet<BusinessDate>;
  readonly nonOperating: NonOperatingBridgeInputs;
  readonly currency?: CurrencyCode;
}): DataFinalityBreakdown {
  const currency = params.currency ?? "TRY";
  const lockedPeriodIds = new Set(
    params.periods.filter((p) => p.status === "LOCKED").map((p) => p.id)
  );
  const openPeriodCodes = params.periods.filter((p) => p.status === "OPEN").map((p) => p.code);

  const finalizedEntries: JournalEntry[] = [];
  const estimatedEntries: JournalEntry[] = [];
  const unclosedDates = new Set<BusinessDate>();

  for (const entry of params.entries) {
    if (entry.currency !== currency) continue;
    const isLocked = lockedPeriodIds.has(entry.periodId);
    const isNightClosed = params.closedBusinessDates.has(entry.businessDate);
    if (isLocked && isNightClosed) {
      finalizedEntries.push(entry);
    } else {
      estimatedEntries.push(entry);
      if (!isNightClosed) {
        unclosedDates.add(entry.businessDate);
      }
    }
  }

  const finalizedUsali = computeUsaliStatement(params.mappings, finalizedEntries, currency);
  const estimatedUsali = computeUsaliStatement(params.mappings, estimatedEntries, currency);

  const isPeriodClosed = openPeriodCodes.length === 0 && unclosedDates.size === 0;
  const totalNonOp =
    params.nonOperating.managementFeeMinor +
    params.nonOperating.rentMinor +
    params.nonOperating.insuranceMinor +
    params.nonOperating.depreciationMinor +
    params.nonOperating.interestMinor +
    params.nonOperating.taxMinor;

  const finalizedNetProfitMinor =
    finalizedEntries.length > 0 && estimatedEntries.length === 0
      ? finalizedUsali.gopMinor - totalNonOp
      : finalizedUsali.gopMinor;
  const estimatedNetProfitMinor =
    estimatedEntries.length > 0 ? estimatedUsali.gopMinor - totalNonOp : 0;

  return {
    status: isPeriodClosed ? "FINALIZED" : "ESTIMATED",
    isPeriodClosed,
    openPeriodCodes,
    unclosedBusinessDates: Array.from(unclosedDates).sort(),
    finalizedRevenueMinor: finalizedUsali.totalRevenueMinor,
    estimatedRevenueMinor: estimatedUsali.totalRevenueMinor,
    finalizedGopMinor: finalizedUsali.gopMinor,
    estimatedGopMinor: estimatedUsali.gopMinor,
    finalizedNetProfitMinor,
    estimatedNetProfitMinor,
    warningTr: isPeriodClosed
      ? null
      : `Dönem henüz kapanmadı (${openPeriodCodes.join(", ") || "açık iş günü"}): Gösterilen rakamların bir kısmı tahmini/geçici kayıtlardan oluşmaktadır.`,
    warningEn: isPeriodClosed
      ? null
      : `Period not yet closed (${openPeriodCodes.join(", ") || "open business date"}): Part of the figures are preliminary/estimated.`,
    currency
  };
}

function resolveLeakSeverity(
  impactMinor: number,
  eventCount: number,
  thresholdCount: number
): LeakSeverity {
  if (impactMinor >= 1_500_000 || eventCount >= thresholdCount * 3) return "CRITICAL";
  if (impactMinor >= 500_000 || eventCount >= thresholdCount * 2) return "HIGH";
  if (impactMinor >= 100_000 || eventCount >= thresholdCount) return "MEDIUM";
  return "LOW";
}

/**
 * Kaçak radarı: stok sapması, enerji anomalisi, iptal/override yoğunluğu ve kasa farkını tek özette toplar.
 */
export function evaluateLeakRadar(
  signals: readonly LeakRadarSignalInput[],
  currency: CurrencyCode = "TRY"
): LeakRadarSummary {
  const filtered = signals.filter((s) => s.currency === currency);
  const alerts: LeakRadarAlert[] = filtered
    .map((s) => ({
      ...s,
      severity: resolveLeakSeverity(s.impactMinor, s.eventCount, Math.max(1, s.thresholdCount)),
      exceedsThreshold: s.eventCount >= s.thresholdCount || s.impactMinor >= 100_000
    }))
    .sort((a, b) => b.impactMinor - a.impactMinor);

  const totalEstimatedImpactMinor = alerts.reduce((sum, a) => sum + a.impactMinor, 0);
  const criticalCount = alerts.filter((a) => a.severity === "CRITICAL").length;
  const highCount = alerts.filter((a) => a.severity === "HIGH").length;

  return {
    totalEstimatedImpactMinor,
    criticalCount,
    highCount,
    alerts,
    currency
  };
}

/**
 * Para birimi dönüşümü (tamsayı minor unit, float yasak).
 * `rateScaled10000`: 10_000 = 1.0000
 */
export function convertMoneyMinor(
  amountMinor: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  rateScaled10000: number
): number {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error("Tutar tamsayı (minor unit) olmalıdır.");
  }
  if (fromCurrency === toCurrency) return amountMinor;
  if (!Number.isSafeInteger(rateScaled10000) || rateScaled10000 <= 0) {
    throw new Error("Döviz kuru pozitif tamsayı (rateScaled10000) olmalıdır.");
  }
  return Math.round((amountMinor * rateScaled10000) / 10_000);
}

export function resolveFxRateScaled(
  rates: readonly DashboardFxRate[],
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode
): number {
  if (fromCurrency === toCurrency) return 10_000;
  const direct = rates.find((r) => r.fromCurrency === fromCurrency && r.toCurrency === toCurrency);
  if (direct) return direct.rateScaled10000;

  const inverse = rates.find((r) => r.fromCurrency === toCurrency && r.toCurrency === fromCurrency);
  if (inverse && inverse.rateScaled10000 > 0) {
    return Math.round(100_000_000 / inverse.rateScaled10000);
  }
  throw new Error(`Döviz kuru bulunamadı: ${fromCurrency} -> ${toCurrency}`);
}

/**
 * Çoklu tesis karşılaştırmasını hedef para birimine dönüştürerek üretir.
 */
export function buildMultiPropertyComparison(params: {
  readonly properties: readonly PropertyComparisonInput[];
  readonly reportingCurrency: CurrencyCode;
  readonly fxRates: readonly DashboardFxRate[];
}): readonly MultiPropertyComparisonRow[] {
  return params.properties.map((p) => {
    const rate = resolveFxRateScaled(params.fxRates, p.kpis.currency, params.reportingCurrency);
    const conv = (val: number) =>
      convertMoneyMinor(val, p.kpis.currency, params.reportingCurrency, rate);

    return {
      propertyId: p.propertyId,
      propertyCode: p.propertyCode,
      propertyName: p.propertyName,
      originalCurrency: p.kpis.currency,
      reportingCurrency: params.reportingCurrency,
      fxRateScaled10000: rate,
      occBps: p.kpis.occBps,
      adrMinor: conv(p.kpis.adrMinor),
      revParMinor: conv(p.kpis.revParMinor),
      tRevParMinor: conv(p.kpis.tRevParMinor),
      totalRevenueMinor: conv(p.kpis.totalRevenueMinor),
      gopMinor: conv(p.kpis.gopMinor),
      gopParMinor: conv(p.kpis.gopParMinor),
      netProfitMinor: conv(p.kpis.netProfitMinor),
      leakImpactMinor: conv(p.leakImpactMinor),
      finalityStatus: p.finalityStatus
    };
  });
}

/**
 * Excel uyumlu CSV dışa aktarma (UTF-8 BOM ile).
 */
export function buildDashboardExcelCsv(params: {
  readonly propertyName: string;
  readonly businessDate: BusinessDate;
  readonly kpis: ExecutiveKpiSnapshot;
  readonly bridge: NetProfitBridgeReport;
  readonly finality: DataFinalityBreakdown;
}): string {
  const lines: string[] = [
    `Rapor,Otel Yönetim Özeti,${params.propertyName},${params.businessDate},${params.finality.status}`,
    "Bölüm,Kod,Açıklama,Tutar (Minor),Para Birimi,Hesap Kodları",
    `KPI,OCC,Doluluk (bps),${params.kpis.occBps},BPS,`,
    `KPI,ADR,ADR,${params.kpis.adrMinor},${params.kpis.currency},`,
    `KPI,REVPAR,RevPAR,${params.kpis.revParMinor},${params.kpis.currency},`,
    `KPI,TREVPAR,TRevPAR,${params.kpis.tRevParMinor},${params.kpis.currency},`,
    `KPI,GOP,GOP,${params.kpis.gopMinor},${params.kpis.currency},`,
    `KPI,GOPPAR,GOPPAR,${params.kpis.gopParMinor},${params.kpis.currency},`
  ];

  for (const step of params.bridge.steps) {
    lines.push(
      `BRIDGE,${step.stepCode},"${step.labelTr}",${step.deltaMinor},${step.currency},"${step.accountCodes.join(";")}"`
    );
  }

  return `\uFEFF${lines.join("\n")}`;
}

/**
 * Yazdırılabilir PDF HTML çıktısı üretir.
 */
export function buildDashboardPdfHtml(params: {
  readonly propertyName: string;
  readonly businessDate: BusinessDate;
  readonly kpis: ExecutiveKpiSnapshot;
  readonly bridge: NetProfitBridgeReport;
  readonly finality: DataFinalityBreakdown;
  readonly leakRadar: LeakRadarSummary;
}): string {
  const rows = params.bridge.steps
    .map(
      (s) =>
        `<tr><td>${s.labelTr}</td><td>${s.deltaMinor}</td><td>${s.runningTotalMinor}</td><td>${s.includedDescriptionTr}</td></tr>`
    )
    .join("");

  return [
    "<!DOCTYPE html><html lang='tr'><head><meta charset='utf-8'/><title>Yönetim Özeti</title></head><body>",
    `<h1>${params.propertyName} — Yönetici Özeti (${params.businessDate})</h1>`,
    `<p>Veri Durumu: <strong>${params.finality.status}</strong> ${params.finality.warningTr ?? ""}</p>`,
    `<p>OCC: ${(params.kpis.occBps / 100).toFixed(1)}% | ADR: ${params.kpis.adrMinor} | RevPAR: ${params.kpis.revParMinor} | GOP: ${params.kpis.gopMinor} | Net Kâr: ${params.kpis.netProfitMinor}</p>`,
    `<p>Kaçak Radarı Toplam Risk: ${params.leakRadar.totalEstimatedImpactMinor} (${params.leakRadar.alerts.length} uyarı)</p>`,
    `<table border='1' cellspacing='0' cellpadding='4'><thead><tr><th>Basamak</th><th>Değişim (Minor)</th><th>Kümülatif (Minor)</th><th>Kapsam</th></tr></thead><tbody>${rows}</tbody></table>`,
    "</body></html>"
  ].join("");
}
