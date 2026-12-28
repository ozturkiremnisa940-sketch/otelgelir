"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE9_DEMO_DATA, PHASE13_DEMO_DATA } from "@/data/seed";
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
  ExecutiveEmailSchedule,
  NetProfitBridgeStep
} from "@/domain/dashboard/types";
import { createMoney, type CurrencyCode } from "@/domain/shared/money";
import { WaterfallChart } from "@/ui/components/charts/Charts";
import {
  EmptyState,
  KpiCard,
  SidePanel,
  Skeleton,
  StatusBadge,
  useToast
} from "@/ui/components/kit";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { formatBps, formatCurrencyForLocale } from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";

type DashboardTab = "overview" | "bridge" | "leakRadar" | "multiProperty" | "exports";

export default function ExecutiveDashboardPage() {
  const { locale } = useTheme();
  const { notify } = useToast();
  const t = getMessages(locale);

  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [timeframe, setTimeframe] = useState<DashboardTimeframe>("MTD");
  const [reportingCurrency, setReportingCurrency] = useState<CurrencyCode>("TRY");
  const [viewState, setViewState] = useState<
    "ready" | "loading" | "empty" | "error" | "unauthorized"
  >("ready");
  const [selectedStep, setSelectedStep] = useState<NetProfitBridgeStep | null>(null);
  const [fxRates, setFxRates] = useState<DashboardFxRate[]>(() => [...PHASE13_DEMO_DATA.fxRates]);
  const [schedules, setSchedules] = useState<ExecutiveEmailSchedule[]>(() => [
    ...PHASE13_DEMO_DATA.emailSchedules
  ]);
  const [newEmail, setNewEmail] = useState("owner@grandantalya.example");
  const [exportPreview, setExportPreview] = useState<string | null>(null);

  const property = PHASE2_SEED.properties[0]!;

  const bridge = useMemo(
    () =>
      computeNetProfitBridge({
        mappings: PHASE9_DEMO_DATA.usaliMappings,
        entries: PHASE9_DEMO_DATA.journalEntries,
        nonOperating: PHASE13_DEMO_DATA.nonOperatingInputs,
        currency: "TRY"
      }),
    []
  );

  const kpis = useMemo(() => {
    const sold = PHASE13_DEMO_DATA.soldRoomsByTimeframe[timeframe];
    const sellable =
      timeframe === "TODAY"
        ? PHASE13_DEMO_DATA.sellableRooms
        : timeframe === "MTD"
          ? PHASE13_DEMO_DATA.sellableRooms * 27
          : PHASE13_DEMO_DATA.sellableRooms * 361;
    const roomsRev = PHASE13_DEMO_DATA.roomsRevenueMinorByTimeframe[timeframe];

    return computeExecutiveKpis({
      sellableRooms: sellable,
      soldRooms: sold,
      roomsRevenueMinor: roomsRev,
      totalRevenueMinor: Math.max(roomsRev, bridge.totalRevenueMinor),
      gopMinor: bridge.gopMinor,
      netProfitMinor: bridge.netProfitMinor,
      currency: "TRY"
    });
  }, [timeframe, bridge]);

  const comparison = useMemo(() => {
    const budget = computeExecutiveKpis({
      sellableRooms: kpis.sellableRooms,
      soldRooms: Math.max(1, Math.round(kpis.soldRooms * 0.96)),
      roomsRevenueMinor: Math.round(kpis.roomsRevenueMinor * 0.95),
      totalRevenueMinor: Math.round(kpis.totalRevenueMinor * 0.96),
      gopMinor: Math.round(kpis.gopMinor * 0.94),
      netProfitMinor: Math.round(kpis.netProfitMinor * 0.92),
      currency: "TRY"
    });
    const priorYear = computeExecutiveKpis({
      sellableRooms: kpis.sellableRooms,
      soldRooms: Math.max(1, Math.round(kpis.soldRooms * 0.89)),
      roomsRevenueMinor: Math.round(kpis.roomsRevenueMinor * 0.86),
      totalRevenueMinor: Math.round(kpis.totalRevenueMinor * 0.88),
      gopMinor: Math.round(kpis.gopMinor * 0.84),
      netProfitMinor: Math.round(kpis.netProfitMinor * 0.81),
      currency: "TRY"
    });

    return buildPeriodComparisonSummary({
      timeframe,
      asOfDate: PHASE13_DEMO_DATA.asOfDate,
      actual: kpis,
      budget,
      priorYear
    });
  }, [kpis, timeframe]);

  const finality = useMemo(
    () =>
      classifyDataFinality({
        periods: PHASE13_DEMO_DATA.periods,
        mappings: PHASE9_DEMO_DATA.usaliMappings,
        entries: PHASE9_DEMO_DATA.journalEntries,
        closedBusinessDates: new Set(PHASE13_DEMO_DATA.closedBusinessDates),
        nonOperating: PHASE13_DEMO_DATA.nonOperatingInputs,
        currency: "TRY"
      }),
    []
  );

  const leakRadar = useMemo(() => evaluateLeakRadar(PHASE13_DEMO_DATA.leakSignals, "TRY"), []);

  const multiPropertyRows = useMemo(() => {
    const inputs = PHASE13_DEMO_DATA.multiPropertySnapshots.map((s) => ({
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
    }));

    return buildMultiPropertyComparison({
      properties: inputs,
      reportingCurrency,
      fxRates
    });
  }, [reportingCurrency, fxRates]);

  const handleExport = (format: "PDF" | "EXCEL") => {
    const content =
      format === "EXCEL"
        ? buildDashboardExcelCsv({
            propertyName: property.name,
            businessDate: PHASE13_DEMO_DATA.asOfDate,
            kpis,
            bridge,
            finality
          })
        : buildDashboardPdfHtml({
            propertyName: property.name,
            businessDate: PHASE13_DEMO_DATA.asOfDate,
            kpis,
            bridge,
            finality,
            leakRadar
          });
    setExportPreview(content);
    notify(
      format === "EXCEL"
        ? "Excel (CSV) raporu oluşturuldu ve denetim izine yazıldı."
        : "PDF raporu oluşturuldu ve denetim izine yazıldı.",
      "success"
    );
  };

  const handleTriggerSchedule = (id: string) => {
    setSchedules((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, lastSentAtUtc: new Date(), version: s.version + 1 } : s
      )
    );
    notify("Zamanlanmış yönetici e-postası gönderildi.", "success");
  };

  const handleAddSchedule = () => {
    if (!newEmail.trim()) return;
    setSchedules((prev) => [
      ...prev,
      {
        id: `sched-${Date.now()}`,
        tenantId: property.tenantId,
        propertyId: property.id,
        recipientEmails: [newEmail.trim()],
        frequency: "WEEKLY",
        format: "PDF",
        includeLeakRadar: true,
        includeMultiProperty: true,
        sendHourUtc: 8,
        isActive: true,
        lastSentAtUtc: null,
        version: 1
      }
    ]);
    setNewEmail("");
    notify("Yeni yönetici e-posta zamanlaması eklendi.", "success");
  };

  const money = (minor: number, cur: CurrencyCode = "TRY") =>
    formatCurrencyForLocale(createMoney(minor, cur), locale);

  return (
    <AppShell>
      <div style={{ display: "grid", gap: "1rem" }}>
        {/* Modül Başlığı — Üçlü Gradyan */}
        <section
          className="ui-card"
          style={{
            background: "var(--gradient-signature)",
            color: "#ffffff",
            borderColor: "transparent",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "1rem"
          }}
        >
          <div>
            <h1 style={{ margin: "0 0 0.25rem 0", fontSize: "1.35rem" }}>{t.dashboard.title}</h1>
            <p style={{ margin: 0, opacity: 0.92, fontSize: "0.9rem" }}>
              {property.name} · {PHASE13_DEMO_DATA.asOfDate} · {t.dashboard.subtitle}
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button
              type="button"
              className="ui-btn"
              style={{ backgroundColor: "#0b1026", color: "#ffffff", borderColor: "transparent" }}
              onClick={() => handleExport("PDF")}
            >
              {t.dashboard.actions.exportPdf}
            </button>
            <button
              type="button"
              className="ui-btn"
              style={{
                backgroundColor: "rgba(255,255,255,0.92)",
                color: "#0b1026",
                borderColor: "transparent"
              }}
              onClick={() => handleExport("EXCEL")}
            >
              {t.dashboard.actions.exportExcel}
            </button>
          </div>
        </section>

        {/* Dönem Kapanmadan Uyarı & Durum Kontrolleri */}
        {!finality.isPeriodClosed && (
          <section
            className="ui-card"
            role="status"
            style={{
              borderLeft: "4px solid var(--color-energy)",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.75rem"
            }}
          >
            <div>
              <StatusBadge tone="warning" label={t.dashboard.finality.estimated} />
              <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.9rem" }}>
                {locale === "tr" ? finality.warningTr : finality.warningEn}
              </p>
            </div>
            <div
              style={{ display: "flex", gap: "0.75rem", fontSize: "0.85rem" }}
              className="tabular-nums"
            >
              <span>
                {t.dashboard.finality.finalized}:{" "}
                <strong>{money(finality.finalizedRevenueMinor)}</strong>
              </span>
              <span>
                {t.dashboard.finality.estimated}:{" "}
                <strong>{money(finality.estimatedRevenueMinor)}</strong>
              </span>
            </div>
          </section>
        )}

        {/* Filtre & Görünüm Durumu Şeridi */}
        <section
          className="ui-card"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: "0.75rem",
            alignItems: "center"
          }}
        >
          <div
            style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}
            role="group"
            aria-label="Dönem Seçimi"
          >
            {(["TODAY", "MTD", "YTD"] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                className={`ui-btn ${timeframe === tf ? "ui-btn-primary" : "ui-btn-ghost"}`}
                onClick={() => setTimeframe(tf)}
              >
                {t.dashboard.timeframes[tf]}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
              Para Birimi:
              <select
                value={reportingCurrency}
                onChange={(e) => setReportingCurrency(e.target.value as CurrencyCode)}
                style={{ marginLeft: "0.4rem", minHeight: "36px", padding: "0 0.5rem" }}
              >
                <option value="TRY">TRY</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
              </select>
            </label>
            <select
              aria-label="Ekran durumu"
              value={viewState}
              onChange={(e) => setViewState(e.target.value as typeof viewState)}
              style={{ minHeight: "36px", padding: "0 0.5rem" }}
            >
              <option value="ready">Hazır</option>
              <option value="loading">Yükleniyor</option>
              <option value="empty">Boş</option>
              <option value="error">Hata</option>
              <option value="unauthorized">Yetkisiz</option>
            </select>
          </div>
        </section>

        {viewState === "loading" && (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <Skeleton height={88} />
            <Skeleton height={200} />
          </div>
        )}

        {viewState === "empty" && (
          <EmptyState
            title={t.dashboard.empty}
            description="Seçili tesis ve dönem için henüz finansal veya operasyonel veri oluşmadı."
          />
        )}

        {viewState === "error" && (
          <div
            className="ui-card"
            role="alert"
            style={{ borderColor: "var(--status-danger-text)" }}
          >
            <strong>Veri yüklenemedi:</strong> Finans mutabakat servisine geçici olarak
            ulaşılamıyor.
          </div>
        )}

        {viewState === "unauthorized" && (
          <div className="ui-card" role="alert">
            <strong>Yetkisiz Erişim:</strong> Yönetim Dashboard verilerini görüntülemek için{" "}
            <code>dashboard.overview.read</code> yetkisi gereklidir.
          </div>
        )}

        {viewState === "ready" && (
          <>
            {/* Sekmeler */}
            <nav
              style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}
              role="tablist"
              aria-label="Dashboard Sekmeleri"
            >
              {(["overview", "bridge", "leakRadar", "multiProperty", "exports"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    className={`ui-btn ${activeTab === tab ? "ui-btn-primary" : "ui-btn-ghost"}`}
                    onClick={() => setActiveTab(tab)}
                  >
                    {t.dashboard.tabs[tab]}
                  </button>
                )
              )}
            </nav>

            {/* 6 Ana Otel KPI'ı (Telefonda Tek Bakışta) */}
            <section className="ui-grid-kpi" aria-label="Yönetici KPI Kartları">
              <KpiCard
                title="OCC (Doluluk)"
                value={formatBps(kpis.occBps, locale)}
                delta={formatBps(comparison.metrics[0]!.vsBudgetBps, locale)}
                deltaDirection={comparison.metrics[0]!.vsBudgetDelta >= 0 ? "up" : "down"}
                formula={`${kpis.soldRooms} / ${kpis.sellableRooms} Satılabilir Oda`}
                featured
                locale={locale}
              />
              <KpiCard
                title="ADR"
                value={money(kpis.adrMinor)}
                delta={formatBps(comparison.metrics[1]!.vsPriorYearBps, locale)}
                deltaDirection={comparison.metrics[1]!.vsPriorYearDelta >= 0 ? "up" : "down"}
                formula="Oda Geliri / Satılan Oda"
                locale={locale}
              />
              <KpiCard
                title="RevPAR"
                value={money(kpis.revParMinor)}
                delta={formatBps(comparison.metrics[2]!.vsBudgetBps, locale)}
                deltaDirection={comparison.metrics[2]!.vsBudgetDelta >= 0 ? "up" : "down"}
                formula="Oda Geliri / Satılabilir Oda"
                locale={locale}
              />
              <KpiCard
                title="TRevPAR"
                value={money(kpis.tRevParMinor)}
                delta={formatBps(comparison.metrics[3]!.vsBudgetBps, locale)}
                deltaDirection={comparison.metrics[3]!.vsBudgetDelta >= 0 ? "up" : "down"}
                formula="Toplam Gelir / Satılabilir Oda"
                locale={locale}
              />
              <KpiCard
                title="GOP"
                value={money(kpis.gopMinor)}
                delta={formatBps(kpis.gopMarginBps, locale)}
                deltaDirection={kpis.gopMinor >= 0 ? "up" : "down"}
                formula="USALI Finans Raporu ile 1:1 Birebir"
                locale={locale}
              />
              <KpiCard
                title="GOPPAR"
                value={money(kpis.gopParMinor)}
                delta={formatBps(comparison.metrics[6]!.vsPriorYearBps, locale)}
                deltaDirection={comparison.metrics[6]!.vsPriorYearDelta >= 0 ? "up" : "down"}
                formula="GOP / Satılabilir Oda"
                locale={locale}
              />
            </section>

            {/* SEKME 1: TEK BAKIŞTA ÖZET */}
            {activeTab === "overview" && (
              <div style={{ display: "grid", gap: "1rem" }}>
                <section className="ui-card" style={{ overflowX: "auto" }}>
                  <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
                    {t.dashboard.timeframes[timeframe]} — Bütçe ve Geçen Yıl Karşılaştırması
                  </h2>
                  <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th align="left">Metrik</th>
                        <th align="right">Gerçekleşen</th>
                        <th align="right">Bütçe</th>
                        <th align="right">Bütçe Farkı</th>
                        <th align="right">Geçen Yıl</th>
                        <th align="right">GY Farkı</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {comparison.metrics.map((m) => (
                        <tr key={m.metricCode}>
                          <td>
                            <strong>{m.metricCode}</strong>
                          </td>
                          <td align="right">
                            {m.isBpsMetric
                              ? formatBps(m.actualValue, locale)
                              : money(m.actualValue)}
                          </td>
                          <td align="right">
                            {m.isBpsMetric
                              ? formatBps(m.budgetValue, locale)
                              : money(m.budgetValue)}
                          </td>
                          <td align="right">{formatBps(m.vsBudgetBps, locale)}</td>
                          <td align="right">
                            {m.isBpsMetric
                              ? formatBps(m.priorYearValue, locale)
                              : money(m.priorYearValue)}
                          </td>
                          <td align="right">{formatBps(m.vsPriorYearBps, locale)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
            )}

            {/* SEKME 2: NET KÂR MUTABAKAT KÖPRÜSÜ */}
            {activeTab === "bridge" && (
              <div style={{ display: "grid", gap: "1rem" }}>
                <WaterfallChart
                  title="Ciro → GOP → EBITDA → Net Kâr Köprüsü"
                  steps={bridge.steps.map((s) => ({
                    label: s.labelTr,
                    delta: Math.round(s.deltaMinor / 100),
                    isTotal: s.isSubtotal
                  }))}
                />

                <section className="ui-card" style={{ overflowX: "auto" }}>
                  <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
                    Mutabakat Basamakları (Kaynak Kayda İniş için Satıra Tıklayın)
                  </h2>
                  <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th align="left">Basamak</th>
                        <th align="right">Değişim</th>
                        <th align="right">Kümülatif</th>
                        <th align="left">Neyin Dahil Olduğu</th>
                        <th align="left">Kaynak</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {bridge.steps.map((s) => (
                        <tr key={s.stepCode} style={{ fontWeight: s.isSubtotal ? 700 : 400 }}>
                          <td>{locale === "tr" ? s.labelTr : s.labelEn}</td>
                          <td align="right">{money(s.deltaMinor)}</td>
                          <td align="right">{money(s.runningTotalMinor)}</td>
                          <td>
                            {locale === "tr" ? s.includedDescriptionTr : s.includedDescriptionEn}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="ui-btn ui-btn-ghost"
                              onClick={() => setSelectedStep(s)}
                            >
                              Detay ({s.sourceJournalEntryIds.length})
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
            )}

            {/* SEKME 3: KAÇAK RADARI */}
            {activeTab === "leakRadar" && (
              <section className="ui-card" style={{ display: "grid", gap: "0.75rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem"
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Kaçak Radarı</h2>
                  <strong className="tabular-nums">
                    Toplam Risk: {money(leakRadar.totalEstimatedImpactMinor)}
                  </strong>
                </div>
                {leakRadar.alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="ui-card"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "0.75rem",
                      alignItems: "center"
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <StatusBadge
                          tone={
                            alert.severity === "CRITICAL" || alert.severity === "HIGH"
                              ? "danger"
                              : "warning"
                          }
                          label={alert.severity}
                        />
                        <strong>{locale === "tr" ? alert.titleTr : alert.titleEn}</strong>
                      </div>
                      <p
                        style={{
                          margin: "0.35rem 0 0 0",
                          fontSize: "0.88rem",
                          color: "var(--text-secondary)"
                        }}
                      >
                        {locale === "tr" ? alert.descriptionTr : alert.descriptionEn}
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                      <strong className="tabular-nums">{money(alert.impactMinor)}</strong>
                      <Link href={alert.sourceModuleRoute} className="ui-btn ui-btn-ghost">
                        Kaynağa Git →
                      </Link>
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* SEKME 4: ÇOKLU TESİS & DÖVİZ */}
            {activeTab === "multiProperty" && (
              <section
                className="ui-card"
                style={{ overflowX: "auto", display: "grid", gap: "0.75rem" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem"
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "1.05rem" }}>
                    Çoklu Tesis Karşılaştırma ({reportingCurrency})
                  </h2>
                  <button
                    type="button"
                    className="ui-btn ui-btn-ghost"
                    onClick={() => {
                      setFxRates((prev) =>
                        prev.map((r) =>
                          r.fromCurrency === "EUR"
                            ? {
                                ...r,
                                rateScaled10000: r.rateScaled10000 + 1000,
                                version: r.version + 1
                              }
                            : r
                        )
                      );
                      notify("EUR/TRY kuru güncellendi.", "info");
                    }}
                  >
                    EUR/TRY Kurunu +0.10 Güncelle
                  </button>
                </div>
                <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th align="left">Tesis</th>
                      <th align="left">Orijinal</th>
                      <th align="right">OCC</th>
                      <th align="right">ADR</th>
                      <th align="right">RevPAR</th>
                      <th align="right">GOP</th>
                      <th align="right">Net Kâr</th>
                      <th align="left">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {multiPropertyRows.map((row) => (
                      <tr key={row.propertyId}>
                        <td>
                          <strong>{row.propertyName}</strong> ({row.propertyCode})
                        </td>
                        <td>{row.originalCurrency}</td>
                        <td align="right">{formatBps(row.occBps, locale)}</td>
                        <td align="right">{money(row.adrMinor, reportingCurrency)}</td>
                        <td align="right">{money(row.revParMinor, reportingCurrency)}</td>
                        <td align="right">{money(row.gopMinor, reportingCurrency)}</td>
                        <td align="right">{money(row.netProfitMinor, reportingCurrency)}</td>
                        <td>
                          <StatusBadge
                            tone={row.finalityStatus === "FINALIZED" ? "success" : "warning"}
                            label={row.finalityStatus}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {/* SEKME 5: DIŞA AKTARMA & ZAMANLANMIŞ E-POSTA */}
            {activeTab === "exports" && (
              <div style={{ display: "grid", gap: "1rem" }}>
                <section className="ui-card" style={{ display: "grid", gap: "0.75rem" }}>
                  <h2 style={{ margin: 0, fontSize: "1.05rem" }}>
                    Zamanlanmış Yönetici E-Postaları
                  </h2>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="yonetici@otel.com"
                      style={{ minHeight: "40px", padding: "0 0.75rem", flex: "1 1 220px" }}
                    />
                    <button
                      type="button"
                      className="ui-btn ui-btn-primary"
                      onClick={handleAddSchedule}
                    >
                      {t.dashboard.actions.createSchedule}
                    </button>
                  </div>
                  {schedules.map((s) => (
                    <div
                      key={s.id}
                      className="ui-card"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "0.5rem",
                        alignItems: "center"
                      }}
                    >
                      <div>
                        <strong>{s.recipientEmails.join(", ")}</strong>
                        <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                          {s.frequency} · {s.format} · v{s.version}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="ui-btn ui-btn-ghost"
                        onClick={() => handleTriggerSchedule(s.id)}
                      >
                        {t.dashboard.actions.triggerEmail}
                      </button>
                    </div>
                  ))}
                </section>

                {exportPreview && (
                  <section className="ui-card">
                    <h3 style={{ marginTop: 0 }}>Son Dışa Aktarma Önizlemesi</h3>
                    <pre
                      style={{
                        whiteSpace: "pre-wrap",
                        fontSize: "0.8rem",
                        maxHeight: "240px",
                        overflow: "auto"
                      }}
                    >
                      {exportPreview}
                    </pre>
                  </section>
                )}
              </div>
            )}
          </>
        )}

        <SidePanel
          open={selectedStep !== null}
          onClose={() => setSelectedStep(null)}
          title={
            selectedStep ? (locale === "tr" ? selectedStep.labelTr : selectedStep.labelEn) : ""
          }
        >
          {selectedStep && (
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <p>
                {locale === "tr"
                  ? selectedStep.includedDescriptionTr
                  : selectedStep.includedDescriptionEn}
              </p>
              <div className="tabular-nums">
                <strong>Tutar:</strong> {money(selectedStep.deltaMinor)}
              </div>
              <div>
                <strong>Hesap Kodları:</strong>{" "}
                {selectedStep.accountCodes.length > 0
                  ? selectedStep.accountCodes.join(", ")
                  : "Ara Toplam"}
              </div>
              <div>
                <strong>Kaynak Yevmiye Fişleri:</strong>
                <ul>
                  {selectedStep.sourceJournalEntryIds.length > 0 ? (
                    selectedStep.sourceJournalEntryIds.map((id) => (
                      <li key={id}>
                        <Link href="/finance">{id}</Link>
                      </li>
                    ))
                  ) : (
                    <li>Hesaplanan ara toplam / dönem sonu tahakkuku</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </SidePanel>
      </div>
    </AppShell>
  );
}
