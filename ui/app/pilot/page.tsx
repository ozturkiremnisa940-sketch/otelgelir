"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE15_DEMO_DATA } from "@/data/seed";
import {
  comparePilotMeasurement,
  generateTwelveMonthDemoSeries,
  getRoleGuide,
  ROLE_ONBOARDING_GUIDES,
  SEVEN_MINUTE_SCENARIO
} from "@/domain/pilot/pilot-rules";
import type {
  DemoResetRecord,
  MonthlyDemoSnapshot,
  OnboardingRoleCode,
  PilotFeedbackEntry
} from "@/domain/pilot/types";
import { EmptyState, KpiCard, Skeleton, StatusBadge, useToast } from "@/ui/components/kit";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { formatMoney } from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";

type PilotTab = "demo" | "tour" | "baseline" | "scenario" | "feedback";

export default function PilotHubPage() {
  const { locale } = useTheme();
  const { notify } = useToast();
  const t = getMessages(locale);

  const [activeTab, setActiveTab] = useState<PilotTab>("demo");
  const [viewState, setViewState] = useState<
    "ready" | "loading" | "empty" | "error" | "unauthorized"
  >("ready");
  const [activePropertyId, setActivePropertyId] = useState<string>(
    PHASE2_SEED.properties[0]?.id ?? ""
  );

  const [series, setSeries] = useState<readonly MonthlyDemoSnapshot[]>(
    () => PHASE15_DEMO_DATA.twelveMonthSeries
  );
  const [resetLogs, setResetLogs] = useState<DemoResetRecord[]>(() => [
    ...PHASE15_DEMO_DATA.resetLogs
  ]);
  const [selectedRole, setSelectedRole] = useState<OnboardingRoleCode>("PROPERTY_MANAGER");
  const [completedScenarioSteps, setCompletedScenarioSteps] = useState<number[]>([]);
  const [feedbacks, setFeedbacks] = useState<PilotFeedbackEntry[]>(() => [
    ...PHASE15_DEMO_DATA.feedbacks
  ]);

  const [fbModule, setFbModule] = useState("PMS");
  const [fbSeverity, setFbSeverity] = useState<"INFO" | "IMPROVEMENT" | "BLOCKER">("INFO");
  const [fbRating, setFbRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [fbComment, setFbComment] = useState("");

  const propBaselines = useMemo(
    () => PHASE15_DEMO_DATA.baselines.filter((b) => b.propertyId === activePropertyId),
    [activePropertyId]
  );

  const deltaInfo = useMemo(() => {
    if (propBaselines.length < 2) return null;
    const base = propBaselines[0]!;
    const curr = propBaselines[propBaselines.length - 1]!;
    return {
      base,
      curr,
      delta: comparePilotMeasurement(base, curr)
    };
  }, [propBaselines]);

  const propFeedbacks = useMemo(
    () => feedbacks.filter((f) => f.propertyId === activePropertyId),
    [feedbacks, activePropertyId]
  );

  const propResetLogs = useMemo(
    () => resetLogs.filter((r) => r.propertyId === activePropertyId),
    [resetLogs, activePropertyId]
  );

  const activeGuide = useMemo(() => getRoleGuide(selectedRole), [selectedRole]);

  const handleOneClickReset = () => {
    const fresh = generateTwelveMonthDemoSeries(2026, 60);
    setSeries(fresh);
    const totalRes = fresh.reduce(
      (sum, m) => sum + Math.round((60 * 30 * m.occupancyPct) / 100 / 2),
      0
    );
    const newLog: DemoResetRecord = {
      id: `demo-rst-${Date.now()}`,
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: activePropertyId,
      triggeredByUserId: PHASE2_SEED.users[0]!.id,
      triggeredAtUtc: new Date().toISOString(),
      monthsGenerated: 12,
      totalReservationsSeeded: totalRes,
      totalFolioEntriesSeeded: totalRes * 3,
      status: "COMPLETED"
    };
    setResetLogs((prev) => [newLog, ...prev]);
    notify(
      locale === "tr"
        ? `12 aylık demo verisi sıfırlandı (${totalRes} rezervasyon)`
        : `12-month demo data reset (${totalRes} reservations)`,
      "success"
    );
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbComment.trim()) return;
    const entry: PilotFeedbackEntry = {
      id: `fb-${Date.now()}`,
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: activePropertyId,
      authorUserId: PHASE2_SEED.users[0]!.id,
      roleCode: selectedRole,
      moduleCode: fbModule,
      severity: fbSeverity,
      rating: fbRating,
      comment: fbComment.trim(),
      status: "OPEN",
      createdAtUtc: new Date().toISOString()
    };
    setFeedbacks((prev) => [entry, ...prev]);
    setFbComment("");
    notify(locale === "tr" ? "Pilot geri bildirimi kaydedildi" : "Pilot feedback saved", "success");
  };

  const toggleScenarioStep = (step: number) => {
    setCompletedScenarioSteps((prev) =>
      prev.includes(step) ? prev.filter((s) => s !== step) : [...prev, step]
    );
  };

  const annualNetProfitMinor = useMemo(
    () => series.reduce((acc, m) => acc + m.netProfitMinor, 0),
    [series]
  );

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <section
        className="page-header"
        style={{
          background: "linear-gradient(135deg, #2563EB, #EC4899, #F97316)",
          color: "#fff",
          borderRadius: "14px",
          padding: "1.25rem 1.5rem",
          marginBottom: "1rem"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1rem"
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.4rem" }}>{t.pilot.title}</h1>
            <p style={{ margin: "0.25rem 0 0", opacity: 0.92, fontSize: "0.92rem" }}>
              {t.pilot.subtitle}
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" className="ui-btn ui-btn-primary" onClick={handleOneClickReset}>
              {t.pilot.actions.resetDemo}
            </button>
            <Link href="/landing" className="ui-btn ui-btn-secondary">
              {t.shell.nav.landing}
            </Link>
          </div>
        </div>
      </section>

      <div
        style={{
          display: "flex",
          gap: "0.5rem",
          marginBottom: "1rem",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between"
        }}
      >
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {(["demo", "tour", "baseline", "scenario", "feedback"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={`ui-btn ${activeTab === tab ? "ui-btn-primary" : "ui-btn-ghost"}`}
              onClick={() => setActiveTab(tab)}
            >
              {t.pilot.tabs[tab]}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
          {(["ready", "loading", "empty", "error", "unauthorized"] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={`ui-btn ${viewState === st ? "ui-btn-secondary" : "ui-btn-ghost"}`}
              onClick={() => setViewState(st)}
              style={{ fontSize: "0.75rem", padding: "0.25rem 0.5rem", minHeight: "32px" }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {viewState === "loading" && <Skeleton rows={4} />}
      {viewState === "empty" && <EmptyState title={t.pilot.empty} />}
      {viewState === "error" && (
        <div className="ui-card" role="alert">
          <strong>{t.states.errorTitle}</strong>
          <p>{t.states.retry}</p>
        </div>
      )}
      {viewState === "unauthorized" && (
        <div className="ui-card" role="alert">
          <strong>{t.states.unauthorizedTitle}</strong>
          <p>{t.states.unauthorizedDesc}</p>
        </div>
      )}

      {viewState === "ready" && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "1rem",
              marginBottom: "1rem"
            }}
          >
            <KpiCard
              title={locale === "tr" ? "12 Aylık Demo Net Kâr" : "12-Month Demo Net Profit"}
              value={formatMoney({ amountMinor: annualNetProfitMinor, currency: "TRY" }, locale)}
              delta="+14.2%"
              tone="success"
              formula={
                locale === "tr"
                  ? "12 ay toplam ciro - operasyon gideri"
                  : "12-mo revenue - operating cost"
              }
            />
            <KpiCard
              title={locale === "tr" ? "Fire İyileşmesi" : "F&B Waste Delta"}
              value={
                deltaInfo ? `${(deltaInfo.delta.fbWasteChangeBps / 100).toFixed(2)}%` : "-2.90%"
              }
              delta={locale === "tr" ? "Pilot hedefi aşıldı" : "Target exceeded"}
              tone="success"
              formula={
                locale === "tr"
                  ? "Güncel fire - Pilot öncesi fire"
                  : "Current waste - Baseline waste"
              }
            />
            <KpiCard
              title={locale === "tr" ? "Paralel Mutabakat" : "Parallel Run Match"}
              value={
                deltaInfo
                  ? `${(deltaInfo.curr.parallelRunMatchRateBps / 100).toFixed(2)}%`
                  : "99.80%"
              }
              delta={deltaInfo?.delta.parallelRunReadyForCutover ? "Cutover Ready" : "Checking"}
              tone="info"
              formula={locale === "tr" ? "Geçiş eşiği >= %99.50" : "Cutover threshold >= 99.50%"}
            />
            <KpiCard
              title={locale === "tr" ? "Sunum İlerlemesi" : "7-Min Pitch Progress"}
              value={`${completedScenarioSteps.length} / ${SEVEN_MINUTE_SCENARIO.length}`}
              delta={locale === "tr" ? "Canlı senaryo" : "Live walkthrough"}
              tone="warning"
              formula={locale === "tr" ? "8 adımlı çapraz modül akışı" : "8-step cross-module flow"}
            />
          </div>

          {activeTab === "demo" && (
            <div className="ui-card">
              <h2 style={{ marginTop: 0 }}>{t.pilot.tabs.demo}</h2>
              <div style={{ overflowX: "auto" }}>
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Ay</th>
                      <th>Doluluk</th>
                      <th>ADR</th>
                      <th>RevPAR</th>
                      <th>Oda Cirosu</th>
                      <th>F&B Cirosu</th>
                      <th>Enerji</th>
                      <th>Net Kâr</th>
                    </tr>
                  </thead>
                  <tbody>
                    {series.map((row) => (
                      <tr key={row.month} className="tabular-nums">
                        <td>{row.month}</td>
                        <td>%{row.occupancyPct}</td>
                        <td>
                          {formatMoney({ amountMinor: row.adrMinor, currency: "TRY" }, locale)}
                        </td>
                        <td>
                          {formatMoney({ amountMinor: row.revparMinor, currency: "TRY" }, locale)}
                        </td>
                        <td>
                          {formatMoney(
                            { amountMinor: row.roomRevenueMinor, currency: "TRY" },
                            locale
                          )}
                        </td>
                        <td>
                          {formatMoney(
                            { amountMinor: row.fbRevenueMinor, currency: "TRY" },
                            locale
                          )}
                        </td>
                        <td>
                          {formatMoney(
                            { amountMinor: row.energyCostMinor, currency: "TRY" },
                            locale
                          )}
                        </td>
                        <td>
                          <strong>
                            {formatMoney(
                              { amountMinor: row.netProfitMinor, currency: "TRY" },
                              locale
                            )}
                          </strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 style={{ marginTop: "1.25rem" }}>
                {locale === "tr" ? "Demo Sıfırlama Geçmişi" : "Demo Reset Logs"}
              </h3>
              <ul style={{ margin: 0, paddingLeft: "1.2rem" }}>
                {propResetLogs.map((log) => (
                  <li key={log.id} style={{ marginBottom: "0.35rem" }}>
                    <StatusBadge tone="success" label={log.status} />{" "}
                    <span className="tabular-nums">
                      {log.triggeredAtUtc} — {log.monthsGenerated} ay, {log.totalReservationsSeeded}{" "}
                      rezervasyon, {log.totalFolioEntriesSeeded} folio kaydı
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === "tour" && (
            <div className="ui-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                  marginBottom: "1rem"
                }}
              >
                <h2 style={{ margin: 0 }}>{t.pilot.tabs.tour}</h2>
                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                  {ROLE_ONBOARDING_GUIDES.map((g) => (
                    <button
                      key={g.roleCode}
                      type="button"
                      className={`ui-btn ${selectedRole === g.roleCode ? "ui-btn-primary" : "ui-btn-ghost"}`}
                      onClick={() => setSelectedRole(g.roleCode)}
                    >
                      {locale === "tr" ? g.roleNameTr : g.roleNameEn}
                    </button>
                  ))}
                </div>
              </div>

              <p>
                <strong>{locale === "tr" ? activeGuide.roleNameTr : activeGuide.roleNameEn}</strong>{" "}
                —{" "}
                {locale === "tr"
                  ? `Hızlı başlangıç süresi: ${activeGuide.quickStartMinutes} dk`
                  : `Quick start: ${activeGuide.quickStartMinutes} min`}
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: "1rem",
                  marginBottom: "1rem"
                }}
              >
                {activeGuide.steps.map((step) => (
                  <div key={step.stepNumber} className="ui-card" style={{ margin: 0 }}>
                    <div style={{ fontWeight: 700, marginBottom: "0.35rem" }}>
                      {step.stepNumber}. {locale === "tr" ? step.titleTr : step.titleEn}
                    </div>
                    <p style={{ fontSize: "0.9rem", marginTop: 0 }}>
                      {locale === "tr" ? step.descriptionTr : step.descriptionEn}
                    </p>
                    <Link href={step.targetRoute} className="ui-btn ui-btn-secondary">
                      {locale === "tr" ? "Ekrana Git →" : "Open Screen →"}
                    </Link>
                  </div>
                ))}
              </div>

              <h3>{locale === "tr" ? "Günlük Kullanım Kontrol Listesi" : "Daily Checklist"}</h3>
              <ul>
                {(locale === "tr" ? activeGuide.checklistTr : activeGuide.checklistEn).map(
                  (item) => (
                    <li key={item}>{item}</li>
                  )
                )}
              </ul>
            </div>
          )}

          {activeTab === "baseline" && (
            <div className="ui-card">
              <h2 style={{ marginTop: 0 }}>{t.pilot.tabs.baseline}</h2>
              {deltaInfo ? (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: "1rem"
                  }}
                >
                  <div className="ui-card" style={{ margin: 0 }}>
                    <h3>{deltaInfo.base.label}</h3>
                    <p>Fire Oranı: %{(deltaInfo.base.fbWasteRateBps / 100).toFixed(2)}</p>
                    <p>
                      Enerji / Dolu Oda:{" "}
                      {formatMoney(
                        {
                          amountMinor: deltaInfo.base.energyCostPerOccupiedRoomMinor,
                          currency: "TRY"
                        },
                        locale
                      )}
                    </p>
                    <p>
                      ADR:{" "}
                      {formatMoney(
                        { amountMinor: deltaInfo.base.adrMinor, currency: "TRY" },
                        locale
                      )}
                    </p>
                    <p>
                      RevPAR:{" "}
                      {formatMoney(
                        { amountMinor: deltaInfo.base.revparMinor, currency: "TRY" },
                        locale
                      )}
                    </p>
                    <p>Kapanış Süresi: {deltaInfo.base.monthCloseDurationMinutes} dk</p>
                  </div>
                  <div className="ui-card" style={{ margin: 0 }}>
                    <h3>{deltaInfo.curr.label}</h3>
                    <p>
                      Fire Oranı: %{(deltaInfo.curr.fbWasteRateBps / 100).toFixed(2)} (
                      {(deltaInfo.delta.fbWasteChangeBps / 100).toFixed(2)}%)
                    </p>
                    <p>
                      Enerji / Dolu Oda:{" "}
                      {formatMoney(
                        {
                          amountMinor: deltaInfo.curr.energyCostPerOccupiedRoomMinor,
                          currency: "TRY"
                        },
                        locale
                      )}
                    </p>
                    <p>
                      ADR:{" "}
                      {formatMoney(
                        { amountMinor: deltaInfo.curr.adrMinor, currency: "TRY" },
                        locale
                      )}
                    </p>
                    <p>
                      RevPAR:{" "}
                      {formatMoney(
                        { amountMinor: deltaInfo.curr.revparMinor, currency: "TRY" },
                        locale
                      )}
                    </p>
                    <p>
                      Kapanış Süresi: {deltaInfo.curr.monthCloseDurationMinutes} dk (-
                      {deltaInfo.delta.closeDurationSavedMinutes} dk)
                    </p>
                  </div>
                  <div className="ui-card" style={{ margin: 0 }}>
                    <h3>
                      {locale === "tr"
                        ? "Paralel Çalışma & Geri Dönüş Planı"
                        : "Parallel Run & Rollback Plan"}
                    </h3>
                    <p>
                      <StatusBadge
                        tone={deltaInfo.curr.rollbackPlanReady ? "success" : "danger"}
                        label={deltaInfo.curr.rollbackPlanReady ? "ROLLBACK READY" : "MISSING"}
                      />
                    </p>
                    <p>{deltaInfo.curr.rollbackTriggerNotes}</p>
                  </div>
                </div>
              ) : (
                <EmptyState title={t.pilot.empty} />
              )}
            </div>
          )}

          {activeTab === "scenario" && (
            <div className="ui-card">
              <h2 style={{ marginTop: 0 }}>{t.pilot.tabs.scenario}</h2>
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {SEVEN_MINUTE_SCENARIO.map((item) => {
                  const done = completedScenarioSteps.includes(item.step);
                  return (
                    <div
                      key={item.step}
                      className="ui-card"
                      style={{
                        margin: 0,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "0.75rem",
                        borderLeft: `4px solid ${done ? "#16A34A" : "#2563EB"}`
                      }}
                    >
                      <div style={{ flex: "1 1 320px" }}>
                        <div style={{ fontSize: "0.8rem", opacity: 0.75 }} className="tabular-nums">
                          {item.minuteMark} · {item.verificationKey}
                        </div>
                        <div style={{ fontWeight: 700 }}>
                          {item.step}. {locale === "tr" ? item.titleTr : item.titleEn}
                        </div>
                        <p style={{ margin: "0.25rem 0 0", fontSize: "0.9rem" }}>
                          {locale === "tr" ? item.narrativeTr : item.narrativeEn}
                        </p>
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <Link href={item.moduleRoute} className="ui-btn ui-btn-secondary">
                          {locale === "tr" ? "Modüle Git" : "Go to Module"}
                        </Link>
                        <button
                          type="button"
                          className={`ui-btn ${done ? "ui-btn-primary" : "ui-btn-ghost"}`}
                          onClick={() => toggleScenarioStep(item.step)}
                        >
                          {done ? "✓ Tamamlandı" : "İşaretle"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "feedback" && (
            <div className="ui-card">
              <h2 style={{ marginTop: 0 }}>{t.pilot.tabs.feedback}</h2>
              <form
                onSubmit={handleSubmitFeedback}
                style={{ display: "grid", gap: "0.75rem", marginBottom: "1.25rem" }}
              >
                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                  <select
                    className="ui-input"
                    value={fbModule}
                    onChange={(e) => setFbModule(e.target.value)}
                    aria-label="Modül"
                  >
                    <option value="PMS">PMS</option>
                    <option value="RMS">RMS</option>
                    <option value="POS">POS</option>
                    <option value="FB">F&B</option>
                    <option value="FINANCE">Finans</option>
                    <option value="ENERGY">Enerji</option>
                    <option value="DASHBOARD">Dashboard</option>
                  </select>
                  <select
                    className="ui-input"
                    value={fbSeverity}
                    onChange={(e) =>
                      setFbSeverity(e.target.value as "INFO" | "IMPROVEMENT" | "BLOCKER")
                    }
                    aria-label="Önem"
                  >
                    <option value="INFO">Bilgi</option>
                    <option value="IMPROVEMENT">İyileştirme</option>
                    <option value="BLOCKER">Engelleyici</option>
                  </select>
                  <select
                    className="ui-input"
                    value={fbRating}
                    onChange={(e) => setFbRating(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                    aria-label="Puan"
                  >
                    <option value={5}>5 / 5</option>
                    <option value={4}>4 / 5</option>
                    <option value={3}>3 / 5</option>
                    <option value={2}>2 / 5</option>
                    <option value={1}>1 / 5</option>
                  </select>
                </div>
                <textarea
                  className="ui-input"
                  rows={2}
                  value={fbComment}
                  onChange={(e) => setFbComment(e.target.value)}
                  placeholder={
                    locale === "tr"
                      ? "Pilot saha geri bildiriminizi yazın..."
                      : "Enter pilot field feedback..."
                  }
                />
                <div>
                  <button type="submit" className="ui-btn ui-btn-primary">
                    {t.pilot.actions.submitFeedback}
                  </button>
                </div>
              </form>

              <div style={{ display: "grid", gap: "0.6rem" }}>
                {propFeedbacks.map((fb) => (
                  <div key={fb.id} className="ui-card" style={{ margin: 0 }}>
                    <div
                      style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}
                    >
                      <strong>
                        {fb.moduleCode} · {fb.roleCode} · ★ {fb.rating}/5
                      </strong>
                      <StatusBadge
                        tone={fb.severity === "BLOCKER" ? "danger" : "info"}
                        label={fb.severity}
                      />
                    </div>
                    <p style={{ margin: "0.35rem 0 0" }}>{fb.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
