"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE3_DEMO_DATA, PHASE11_DEMO_DATA } from "@/data/seed";
import {
  calculateDailyRmsKpis,
  calculateNetFloorPriceMinor,
  canEnableFullAutomation,
  createDefaultRmsRules,
  evaluatePriceRecommendation,
  forecastDemandWithMape
} from "@/domain/rms/rms-rules";
import type { PriceRecommendation } from "@/domain/rms/types";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { getMessages } from "@/ui/i18n/messages";
import { formatBusinessDate, formatMoneyMinor } from "@/ui/i18n/format";
import { KpiCard } from "@/ui/components/kit/KpiCard";
import { StatusBadge } from "@/ui/components/kit/StatusBadge";
import { EmptyState } from "@/ui/components/kit/EmptyState";
import { Skeleton } from "@/ui/components/kit/Skeleton";
import { SidePanel } from "@/ui/components/kit/SidePanel";
import { useToast } from "@/ui/components/kit/Toast";
import { HeatmapChart, LineChart } from "@/ui/components/charts/Charts";

type RmsTab = "calendar" | "recommendations" | "simulator" | "experiments";

export default function RmsPage() {
  const { locale } = useTheme();
  const t = getMessages(locale);
  const { notify } = useToast();

  const [activePropertyId, setActivePropertyId] = useState(PHASE2_SEED.properties[0]!.id);
  const [activeTab, setActiveTab] = useState<RmsTab>("calendar");
  const [isLoading] = useState(false);
  const [hasError] = useState(false);
  const [isAuthorized] = useState(true);

  const [recommendations, setRecommendations] = useState<PriceRecommendation[]>(() => [
    ...PHASE11_DEMO_DATA.recommendations
  ]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectedRecId, setInspectedRecId] = useState<string | null>(null);
  const [revertReason, setRevertReason] = useState("Manuel fiyat düzeltmesi");

  // Fiyat simülatörü durumu
  const [simDaysToArrival, setSimDaysToArrival] = useState(2);
  const [simOccupancyPct, setSimOccupancyPct] = useState(88);
  const [simPickup3h, setSimPickup3h] = useState(2);
  const [simMaxDailyChangePct, setSimMaxDailyChangePct] = useState(20);
  const [simBlackout, setSimBlackout] = useState(false);

  const snapshots = useMemo(
    () => PHASE11_DEMO_DATA.snapshots.filter((s) => s.propertyId === activePropertyId),
    [activePropertyId]
  );

  const competitorRates = useMemo(
    () => PHASE11_DEMO_DATA.competitorRates.filter((c) => c.propertyId === activePropertyId),
    [activePropertyId]
  );

  const propRecommendations = useMemo(
    () => recommendations.filter((r) => r.propertyId === activePropertyId),
    [recommendations, activePropertyId]
  );

  const inspectedRec = useMemo(
    () => propRecommendations.find((r) => r.id === inspectedRecId) ?? null,
    [propRecommendations, inspectedRecId]
  );

  const kpiSummary = useMemo(() => {
    if (snapshots.length === 0) {
      return { avgOccPct: 0, avgAdrMinor: 0, avgRevparMinor: 0, mapePct: 0 };
    }
    const kpis = snapshots.map(calculateDailyRmsKpis);
    const avgOccBps = Math.round(kpis.reduce((a, b) => a + b.occupancyBps, 0) / kpis.length);
    const avgAdrMinor = Math.round(kpis.reduce((a, b) => a + b.adrMinor, 0) / kpis.length);
    const avgRevparMinor = Math.round(kpis.reduce((a, b) => a + b.revparMinor, 0) / kpis.length);

    const forecast = forecastDemandWithMape({
      businessDate: snapshots[0]!.businessDate,
      currentOtbRooms: snapshots[0]!.soldRooms,
      sellableRooms: snapshots[0]!.sellableRooms,
      historicalPoints: PHASE11_DEMO_DATA.historicalPickupPoints
    });

    return {
      avgOccPct: Math.round(avgOccBps / 100),
      avgAdrMinor,
      avgRevparMinor,
      mapePct: (forecast.mapeBps / 100).toFixed(1)
    };
  }, [snapshots]);

  const heatmapCells = useMemo(() => {
    return PHASE11_DEMO_DATA.heatmap90Days.map((cell) => ({
      row: cell.weekLabel,
      col: cell.dayLabel,
      value: cell.occupancyPct
    }));
  }, []);

  const pickupCurvePoints = useMemo(() => {
    return snapshots.slice(0, 8).map((s) => ({
      label: s.businessDate.slice(5),
      value: s.netPickup24h
    }));
  }, [snapshots]);

  const simResult = useMemo(() => {
    const baseSnap = snapshots[0] ?? PHASE11_DEMO_DATA.snapshots[0]!;
    const targetDate = new Date(`${PHASE3_DEMO_DATA.businessDate}T00:00:00Z`);
    targetDate.setUTCDate(targetDate.getUTCDate() + simDaysToArrival);
    const targetIso = targetDate.toISOString().slice(0, 10) as typeof baseSnap.businessDate;
    const simulatedSold = Math.round((baseSnap.sellableRooms * simOccupancyPct) / 100);

    const rules = createDefaultRmsRules(baseSnap.tenantId, activePropertyId);
    const guardrails = {
      ...PHASE11_DEMO_DATA.guardrails,
      maxDailyChangeBps: simMaxDailyChangePct * 100
    };
    const netFloor = calculateNetFloorPriceMinor(PHASE11_DEMO_DATA.costFloor);

    const evaluated = evaluatePriceRecommendation({
      snapshot: {
        ...baseSnap,
        businessDate: targetIso,
        soldRooms: simulatedSold,
        netPickup3h: simPickup3h
      },
      currentBusinessDate: PHASE3_DEMO_DATA.businessDate,
      rules,
      guardrails,
      costFloor: PHASE11_DEMO_DATA.costFloor,
      isManualBlackout: simBlackout
    });

    return { ...evaluated, netFloor };
  }, [
    snapshots,
    activePropertyId,
    simDaysToArrival,
    simOccupancyPct,
    simPickup3h,
    simMaxDailyChangePct,
    simBlackout
  ]);

  const automationCheck = useMemo(
    () =>
      canEnableFullAutomation(
        PHASE11_DEMO_DATA.experiments.filter((e) => e.propertyId === activePropertyId)
      ),
    [activePropertyId]
  );

  const handleApprove = (id: string) => {
    setRecommendations((prev) =>
      prev.map((r) =>
        r.id === id && (r.status === "PROPOSED" || r.status === "RECALCULATED")
          ? { ...r, status: "PUBLISHED", publishedAt: new Date(), version: r.version + 1 }
          : r
      )
    );
    notify(
      locale === "tr"
        ? "Fiyat önerisi onaylandı ve yayınlandı."
        : "Price recommendation approved & published.",
      "success"
    );
  };

  const handleBulkApprove = () => {
    if (selectedIds.length === 0) return;
    setRecommendations((prev) =>
      prev.map((r) =>
        selectedIds.includes(r.id) && (r.status === "PROPOSED" || r.status === "RECALCULATED")
          ? { ...r, status: "PUBLISHED", publishedAt: new Date(), version: r.version + 1 }
          : r
      )
    );
    setSelectedIds([]);
    notify(
      locale === "tr" ? "Seçili öneriler toplu onaylandı." : "Selected recommendations approved.",
      "success"
    );
  };

  const handleRevert = (id: string) => {
    setRecommendations((prev) =>
      prev.map((r) =>
        r.id === id && (r.status === "PUBLISHED" || r.status === "APPROVED")
          ? {
              ...r,
              status: "REVERTED",
              revertedAt: new Date(),
              revertReason,
              version: r.version + 1
            }
          : r
      )
    );
    notify(
      locale === "tr" ? "Fiyat önerisi geri alındı." : "Price recommendation reverted.",
      "info"
    );
  };

  if (!isAuthorized) {
    return (
      <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
        <EmptyState title={t.states.unauthorizedTitle} description={t.states.unauthorizedDesc} />
      </AppShell>
    );
  }

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <section style={{ display: "grid", gap: "1rem" }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.75rem",
            alignItems: "center"
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.4rem" }}>{t.rms.title}</h1>
            <p
              style={{ margin: "0.25rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}
            >
              {t.rms.subtitle}
            </p>
          </div>
          <StatusBadge
            tone={automationCheck.allowed ? "success" : "warning"}
            label={
              automationCheck.allowed
                ? locale === "tr"
                  ? "Tam Otomasyon Uygun"
                  : "Full Automation Eligible"
                : locale === "tr"
                  ? "İlk Sürüm: Onay Zorunlu"
                  : "Approval Required"
            }
          />
        </header>

        <div className="ui-grid-4">
          <KpiCard label={t.rms.kpis.occupancy} value={`%${kpiSummary.avgOccPct}`} trend="up" />
          <KpiCard
            label={t.rms.kpis.adr}
            value={formatMoneyMinor(kpiSummary.avgAdrMinor, "TRY", locale)}
          />
          <KpiCard
            label={t.rms.kpis.revpar}
            value={formatMoneyMinor(kpiSummary.avgRevparMinor, "TRY", locale)}
            trend="up"
          />
          <KpiCard label={t.rms.kpis.forecastMape} value={`%${kpiSummary.mapePct}`} />
        </div>

        <div
          role="tablist"
          aria-label={t.rms.title}
          style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}
        >
          {(["calendar", "recommendations", "simulator", "experiments"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={`ui-btn ${activeTab === tab ? "ui-btn-primary" : "ui-btn-secondary"}`}
              onClick={() => setActiveTab(tab)}
              style={{ minHeight: "44px" }}
            >
              {t.rms.tabs[tab]}
            </button>
          ))}
        </div>

        {isLoading ? (
          <Skeleton rows={5} />
        ) : hasError ? (
          <EmptyState title={t.states.errorTitle} description={t.rms.empty} />
        ) : (
          <>
            {activeTab === "calendar" && (
              <div style={{ display: "grid", gap: "1rem" }}>
                <HeatmapChart
                  title={
                    locale === "tr"
                      ? "90 Günlük Doluluk Isı Takvimi (%)"
                      : "90-Day Occupancy Heatmap (%)"
                  }
                  cells={heatmapCells}
                />

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                    gap: "1rem"
                  }}
                >
                  <LineChart
                    title={
                      locale === "tr"
                        ? "24 Saatlik Net Pickup Eğrisi (Oda)"
                        : "24h Net Pickup Curve (Rooms)"
                    }
                    data={pickupCurvePoints}
                  />

                  <div className="ui-card" style={{ overflowX: "auto" }}>
                    <h2 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>
                      {locale === "tr"
                        ? "Rakip Fiyat Karşılaştırması"
                        : "Competitor Rate Comparison"}
                    </h2>
                    {competitorRates.length === 0 ? (
                      <EmptyState title={t.rms.empty} />
                    ) : (
                      <table className="ui-table">
                        <thead>
                          <tr>
                            <th>{locale === "tr" ? "Rakip" : "Competitor"}</th>
                            <th>{locale === "tr" ? "Tarih" : "Date"}</th>
                            <th>{locale === "tr" ? "Fiyat" : "Rate"}</th>
                            <th>{locale === "tr" ? "Kaynak" : "Source"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {competitorRates.map((c) => (
                            <tr key={c.id}>
                              <td>{c.competitorName}</td>
                              <td>{formatBusinessDate(c.businessDate, locale)}</td>
                              <td className="tabular-nums">
                                {formatMoneyMinor(c.rateMinor, c.currency, locale)}
                              </td>
                              <td>
                                <StatusBadge
                                  tone={c.source === "PERMITTED_FEED" ? "info" : "neutral"}
                                  label={c.source}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "recommendations" && (
              <div
                className="ui-card"
                style={{ display: "grid", gap: "0.75rem", overflowX: "auto" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                    alignItems: "center"
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "1rem" }}>{t.rms.tabs.recommendations}</h2>
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    disabled={selectedIds.length === 0}
                    onClick={handleBulkApprove}
                    style={{ minHeight: "44px" }}
                  >
                    {t.rms.actions.bulkApprove} ({selectedIds.length})
                  </button>
                </div>

                {propRecommendations.length === 0 ? (
                  <EmptyState title={t.rms.empty} />
                ) : (
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th scope="col">
                          <span className="sr-only">Seç</span>
                        </th>
                        <th>{locale === "tr" ? "Tarih / Oda" : "Date / Room"}</th>
                        <th>{locale === "tr" ? "Mevcut" : "Current"}</th>
                        <th>{locale === "tr" ? "Önerilen" : "Recommended"}</th>
                        <th>{locale === "tr" ? "Kural / Limit" : "Rule / Limit"}</th>
                        <th>{locale === "tr" ? "Durum" : "Status"}</th>
                        <th>{locale === "tr" ? "İşlemler" : "Actions"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {propRecommendations.map((rec) => {
                        const canApprove =
                          rec.status === "PROPOSED" || rec.status === "RECALCULATED";
                        const canRevert = rec.status === "PUBLISHED" || rec.status === "APPROVED";
                        return (
                          <tr key={rec.id}>
                            <td>
                              <input
                                type="checkbox"
                                aria-label={`${rec.businessDate} ${rec.roomTypeCode}`}
                                checked={selectedIds.includes(rec.id)}
                                disabled={!canApprove}
                                onChange={(e) =>
                                  setSelectedIds((prev) =>
                                    e.target.checked
                                      ? [...prev, rec.id]
                                      : prev.filter((id) => id !== rec.id)
                                  )
                                }
                              />
                            </td>
                            <td>
                              <div>{formatBusinessDate(rec.businessDate, locale)}</div>
                              <small style={{ color: "var(--text-secondary)" }}>
                                {rec.roomTypeCode}
                              </small>
                            </td>
                            <td className="tabular-nums">
                              {formatMoneyMinor(rec.currentRateMinor, rec.currency, locale)}
                            </td>
                            <td className="tabular-nums" style={{ fontWeight: 700 }}>
                              {formatMoneyMinor(rec.recommendedRateMinor, rec.currency, locale)}
                            </td>
                            <td>
                              <div>{rec.explanation.triggeredRuleCode ?? "-"}</div>
                              {rec.explanation.limitClippedReason && (
                                <small style={{ color: "var(--status-warning-text)" }}>
                                  {rec.explanation.limitClippedReason}
                                </small>
                              )}
                            </td>
                            <td>
                              <StatusBadge
                                tone={
                                  rec.status === "PUBLISHED"
                                    ? "success"
                                    : rec.status === "REVERTED"
                                      ? "danger"
                                      : "warning"
                                }
                                label={rec.status}
                              />
                            </td>
                            <td>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                                <button
                                  type="button"
                                  className="ui-btn ui-btn-secondary"
                                  onClick={() => setInspectedRecId(rec.id)}
                                  style={{ minHeight: "44px" }}
                                >
                                  {t.rms.actions.whyPrice}
                                </button>
                                {canApprove && (
                                  <button
                                    type="button"
                                    className="ui-btn ui-btn-primary"
                                    onClick={() => handleApprove(rec.id)}
                                    style={{ minHeight: "44px" }}
                                  >
                                    {t.rms.actions.approve}
                                  </button>
                                )}
                                {canRevert && (
                                  <button
                                    type="button"
                                    className="ui-btn ui-btn-secondary"
                                    onClick={() => handleRevert(rec.id)}
                                    style={{ minHeight: "44px" }}
                                  >
                                    {t.rms.actions.revert}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === "simulator" && (
              <div className="ui-card" style={{ display: "grid", gap: "1rem" }}>
                <h2 style={{ margin: 0, fontSize: "1rem" }}>{t.rms.tabs.simulator}</h2>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                    gap: "0.75rem"
                  }}
                >
                  <label>
                    <span>{locale === "tr" ? "Varışa Kalan Gün" : "Days to Arrival"}</span>
                    <input
                      type="number"
                      className="ui-input"
                      value={simDaysToArrival}
                      onChange={(e) => setSimDaysToArrival(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    <span>{locale === "tr" ? "Doluluk (%)" : "Occupancy (%)"}</span>
                    <input
                      type="number"
                      className="ui-input"
                      min={0}
                      max={100}
                      value={simOccupancyPct}
                      onChange={(e) => setSimOccupancyPct(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    <span>{locale === "tr" ? "Son 3s Net Pickup" : "3h Net Pickup"}</span>
                    <input
                      type="number"
                      className="ui-input"
                      value={simPickup3h}
                      onChange={(e) => setSimPickup3h(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    <span>{locale === "tr" ? "Günlük Limit (%)" : "Daily Limit (%)"}</span>
                    <input
                      type="number"
                      className="ui-input"
                      min={0}
                      max={100}
                      value={simMaxDailyChangePct}
                      onChange={(e) => setSimMaxDailyChangePct(Number(e.target.value))}
                    />
                  </label>
                </div>

                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input
                    type="checkbox"
                    checked={simBlackout}
                    onChange={(e) => setSimBlackout(e.target.checked)}
                  />
                  <span>
                    {locale === "tr" ? "Manuel Kilit / Blackout" : "Manual Lock / Blackout"}
                  </span>
                </label>

                <div
                  className="ui-card"
                  style={{
                    backgroundColor: "var(--bg-surface-muted)",
                    display: "grid",
                    gap: "0.5rem"
                  }}
                >
                  <div>
                    <strong>{locale === "tr" ? "Önerilen Fiyat: " : "Recommended Rate: "}</strong>
                    <span className="tabular-nums">
                      {formatMoneyMinor(simResult.recommendedRateMinor, "TRY", locale)}
                    </span>
                  </div>
                  <div>
                    <strong>{locale === "tr" ? "Tetiklenen Kural: " : "Triggered Rule: "}</strong>
                    <span>{simResult.explanation.triggeredRuleName ?? "-"}</span>
                  </div>
                  <div>
                    <strong>
                      {locale === "tr"
                        ? "Brüt Taban Fiyat (Maliyet+Komisyon+Vergi): "
                        : "Gross Floor Price: "}
                    </strong>
                    <span className="tabular-nums">
                      {formatMoneyMinor(simResult.netFloor.grossFloorMinor, "TRY", locale)}
                    </span>
                  </div>
                  {simResult.explanation.limitClippedReason && (
                    <StatusBadge tone="warning" label={simResult.explanation.limitClippedReason} />
                  )}
                </div>
              </div>
            )}

            {activeTab === "experiments" && (
              <div style={{ display: "grid", gap: "1rem" }}>
                <div className="ui-card" style={{ overflowX: "auto" }}>
                  <h2 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>
                    {locale === "tr"
                      ? "A/B & Kontrollü Dönem Deneyleri"
                      : "A/B & Controlled Period Experiments"}
                  </h2>
                  <p
                    style={{
                      margin: "0 0 0.75rem",
                      color: "var(--text-secondary)",
                      fontSize: "0.85rem"
                    }}
                  >
                    {automationCheck.reason}
                  </p>
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>{locale === "tr" ? "Deney" : "Experiment"}</th>
                        <th>{locale === "tr" ? "Kontrol RevPAR" : "Control RevPAR"}</th>
                        <th>{locale === "tr" ? "Deney RevPAR" : "Treatment RevPAR"}</th>
                        <th>{locale === "tr" ? "Etki" : "Uplift"}</th>
                        <th>{locale === "tr" ? "Durum" : "Status"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PHASE11_DEMO_DATA.experiments
                        .filter((e) => e.propertyId === activePropertyId)
                        .map((exp) => (
                          <tr key={exp.id}>
                            <td>{exp.name}</td>
                            <td className="tabular-nums">
                              {formatMoneyMinor(exp.controlRevparMinor, exp.currency, locale)}
                            </td>
                            <td className="tabular-nums">
                              {formatMoneyMinor(exp.treatmentRevparMinor, exp.currency, locale)}
                            </td>
                            <td className="tabular-nums">
                              +{(exp.measuredUpliftBps / 100).toFixed(1)}%
                            </td>
                            <td>
                              <StatusBadge
                                tone={(exp.status as string) === "COMPLETED" ? "success" : "info"}
                                label={exp.status}
                              />
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        <SidePanel
          open={inspectedRec !== null}
          onClose={() => setInspectedRecId(null)}
          title={t.rms.actions.whyPrice}
        >
          {inspectedRec && (
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <div>
                <strong>{formatBusinessDate(inspectedRec.businessDate, locale)}</strong> —{" "}
                {inspectedRec.roomTypeCode}
              </div>
              <div>
                <small style={{ color: "var(--text-secondary)" }}>
                  {locale === "tr" ? "Tetiklenen Kural" : "Triggered Rule"}
                </small>
                <div>{inspectedRec.explanation.triggeredRuleName ?? "-"}</div>
              </div>
              <div className="tabular-nums">
                <small style={{ color: "var(--text-secondary)" }}>
                  {locale === "tr" ? "Girdiler" : "Inputs"}
                </small>
                <div>
                  {locale === "tr" ? "Varışa kalan: " : "DTA: "}
                  {inspectedRec.explanation.daysToArrival} |{" "}
                  {locale === "tr" ? "Doluluk: %" : "Occ: "}
                  {Math.round(inspectedRec.explanation.occupancyBps / 100)} |{" "}
                  {locale === "tr" ? "3s Pickup: " : "3h Pickup: "}
                  {inspectedRec.explanation.netPickup3h}
                </div>
              </div>
              {inspectedRec.explanation.limitClippedReason && (
                <StatusBadge tone="warning" label={inspectedRec.explanation.limitClippedReason} />
              )}
              <div className="tabular-nums">
                <small style={{ color: "var(--text-secondary)" }}>
                  {locale === "tr" ? "Min / Max / Taban" : "Min / Max / Floor"}
                </small>
                <div>
                  {formatMoneyMinor(
                    inspectedRec.explanation.effectiveMinRateMinor,
                    inspectedRec.currency,
                    locale
                  )}{" "}
                  –{" "}
                  {formatMoneyMinor(
                    inspectedRec.explanation.effectiveMaxRateMinor,
                    inspectedRec.currency,
                    locale
                  )}
                </div>
              </div>
              <div className="tabular-nums">
                <small style={{ color: "var(--text-secondary)" }}>
                  {locale === "tr"
                    ? "Tahmini Günlük Gelir Etkisi"
                    : "Estimated Daily Revenue Impact"}
                </small>
                <div style={{ fontWeight: 700 }}>
                  {formatMoneyMinor(
                    inspectedRec.explanation.estimatedDailyRevenueImpactMinor,
                    inspectedRec.currency,
                    locale
                  )}
                </div>
              </div>
              <label>
                <span>{locale === "tr" ? "Geri Alma Gerekçesi" : "Revert Reason"}</span>
                <input
                  type="text"
                  className="ui-input"
                  value={revertReason}
                  onChange={(e) => setRevertReason(e.target.value)}
                />
              </label>
            </div>
          )}
        </SidePanel>
      </section>
    </AppShell>
  );
}
