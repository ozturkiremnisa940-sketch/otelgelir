"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE3_DEMO_DATA, PHASE12_DEMO_DATA } from "@/data/seed";
import {
  calculateChannelNetRevenue,
  calculateWebBookingQuote
} from "@/domain/channels/channel-rules";
import type { OutboundSyncJob, ReconciliationItem } from "@/domain/channels/types";
import type { BusinessDate } from "@/domain/shared/business-date";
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
import { BarChart } from "@/ui/components/charts/Charts";

type ChannelTab = "health" | "mappings" | "sync" | "webBooking";

export default function ChannelsPage() {
  const { locale } = useTheme();
  const t = getMessages(locale);
  const { notify } = useToast();

  const [activePropertyId, setActivePropertyId] = useState(PHASE2_SEED.properties[0]!.id);
  const [activeTab, setActiveTab] = useState<ChannelTab>("health");
  const [isLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isAuthorized] = useState(true);

  const [outboundJobs, setOutboundJobs] = useState<OutboundSyncJob[]>(() => [
    ...PHASE12_DEMO_DATA.outboundJobs
  ]);
  const [reconciliations, setReconciliations] = useState<ReconciliationItem[]>(() => [
    ...PHASE12_DEMO_DATA.reconciliationItems
  ]);
  const [inspectedJobId, setInspectedJobId] = useState<string | null>(null);

  // Dışa senkronizasyon formu
  const [syncRoomType, setSyncRoomType] = useState("STD");
  const [syncRatePlan, setSyncRatePlan] = useState("BAR");
  const [syncAvailable, setSyncAvailable] = useState(14);
  const [syncRateMinor, setSyncRateMinor] = useState(420_000);
  const [syncStopSell, setSyncStopSell] = useState(false);
  const [syncMinLos, setSyncMinLos] = useState(1);

  // Web rezervasyon motoru durumu
  const [webRoomType, setWebRoomType] = useState("STD");
  const [webRatePlan, setWebRatePlan] = useState("BAR");
  const [webCheckIn, setWebCheckIn] = useState<BusinessDate>("2026-12-28");
  const [webCheckOut, setWebCheckOut] = useState<BusinessDate>("2026-12-30");
  const [webAdults, setWebAdults] = useState(2);
  const [webGuestName, setWebGuestName] = useState("Zeynep Arslan");
  const [webGuestEmail, setWebGuestEmail] = useState("zeynep.arslan@example.com");
  const [webGuestPhone, setWebGuestPhone] = useState("+90 532 000 11 22");
  const [webKvkkAccepted, setWebKvkkAccepted] = useState(false);
  const [webPaymentToken, setWebPaymentToken] = useState("tok_web_demo_9911");
  const [webConfirmationCode, setWebConfirmationCode] = useState<string | null>(null);

  const connections = useMemo(
    () => PHASE12_DEMO_DATA.connections.filter((c) => c.propertyId === activePropertyId),
    [activePropertyId]
  );

  const mappings = useMemo(
    () => PHASE12_DEMO_DATA.mappings.filter((m) => m.propertyId === activePropertyId),
    [activePropertyId]
  );

  const propJobs = useMemo(
    () => outboundJobs.filter((j) => j.propertyId === activePropertyId),
    [outboundJobs, activePropertyId]
  );

  const inboundLogs = useMemo(
    () => PHASE12_DEMO_DATA.inboundLogs.filter((l) => l.propertyId === activePropertyId),
    [activePropertyId]
  );

  const propReconciliations = useMemo(
    () => reconciliations.filter((r) => r.propertyId === activePropertyId),
    [reconciliations, activePropertyId]
  );

  const netRevenueSummary = useMemo(() => {
    const propRes = PHASE12_DEMO_DATA.reservations.filter((r) => r.propertyId === activePropertyId);
    return calculateChannelNetRevenue(
      propRes,
      connections.map((c) => ({
        channelCode: c.channelCode,
        channelName: c.channelName,
        commissionBps: c.commissionBps
      })),
      "TRY"
    );
  }, [activePropertyId, connections]);

  const totalNetRevenueMinor = useMemo(
    () => netRevenueSummary.reduce((acc, s) => acc + s.netRevenueMinor, 0),
    [netRevenueSummary]
  );

  const dlqCount = propJobs.filter((j) => j.status === "DEAD_LETTER").length;
  const openDiscCount = propReconciliations.filter((r) => r.status === "OPEN").length;

  const inspectedJob = useMemo(
    () => propJobs.find((j) => j.id === inspectedJobId) ?? null,
    [propJobs, inspectedJobId]
  );

  const webQuote = useMemo(() => {
    const baseNightly = webRoomType === "DLX" ? 560_000 : webRoomType === "SUI" ? 890_000 : 420_000;
    return calculateWebBookingQuote({
      propertyId: activePropertyId,
      roomTypeCode: webRoomType,
      ratePlanCode: webRatePlan,
      checkInDate: webCheckIn,
      checkOutDate: webCheckOut,
      adults: webAdults,
      nightlyBaseRatesMinor: [baseNightly, baseNightly],
      taxRateBps: 1000,
      currency: "TRY"
    });
  }, [activePropertyId, webRoomType, webRatePlan, webCheckIn, webCheckOut, webAdults]);

  const handleRetryDlq = (jobId: string) => {
    setOutboundJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: "SUCCEEDED",
              attemptCount: 1,
              lastError: null,
              version: j.version + 1
            }
          : j
      )
    );
    notify(locale === "tr" ? "Hata kuyruğu işi yeniden gönderildi" : "DLQ job retried", "success");
  };

  const handlePushOutbound = () => {
    const primaryConn =
      connections.find((c) => c.providerType === "CHANNEL_MANAGER") ?? connections[0];
    if (!primaryConn) return;
    const newJob: OutboundSyncJob = {
      id: `job-ui-${Date.now()}`,
      tenantId: primaryConn.tenantId,
      propertyId: activePropertyId,
      connectionId: primaryConn.id,
      syncType: "RESTRICTION",
      businessDate: PHASE3_DEMO_DATA.businessDate,
      roomTypeCode: syncRoomType,
      ratePlanCode: syncRatePlan,
      payload: {
        availableRooms: syncAvailable,
        rateMinor: syncRateMinor,
        stopSell: syncStopSell,
        minLos: syncMinLos
      },
      status: "SUCCEEDED",
      attemptCount: 1,
      maxAttempts: 3,
      nextRetryAtUtc: new Date(),
      lastError: null,
      createdAtUtc: new Date(),
      updatedAtUtc: new Date(),
      version: 1
    };
    setOutboundJobs((prev) => [newJob, ...prev]);
    notify(
      locale === "tr"
        ? "Envanter, fiyat ve kısıt kanal yöneticisine gönderildi"
        : "Inventory, rate and restrictions pushed to channel manager",
      "success"
    );
  };

  const handleAutoHeal = () => {
    setReconciliations((prev) =>
      prev.map((r) =>
        r.propertyId === activePropertyId && r.status === "OPEN"
          ? { ...r, status: "AUTO_HEALED" }
          : r
      )
    );
    notify(
      locale === "tr"
        ? "Mutabakat farkları için düzeltme senkronu kuyruğa alındı"
        : "Corrective sync queued for open discrepancies",
      "success"
    );
  };

  const handleWebBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!webKvkkAccepted) {
      notify(
        locale === "tr"
          ? "Devam etmek için KVKK aydınlatma metnini onaylamalısınız"
          : "You must accept the KVKK consent text to continue",
        "warning"
      );
      return;
    }
    const digitsOnly = webPaymentToken.replace(/[\s-]/g, "");
    if (/^\d{13,19}$/.test(digitsOnly)) {
      notify(
        locale === "tr"
          ? "Ham kart numarası kabul edilmez; yalnızca ödeme token'ı girin"
          : "Raw card numbers are not accepted; use a payment token",
        "danger"
      );
      return;
    }
    const code = `WEB-${Math.floor(100000 + Math.random() * 899999)}`;
    setWebConfirmationCode(code);
    notify(
      locale === "tr"
        ? `Doğrudan web rezervasyonu oluşturuldu: ${code}`
        : `Direct web reservation confirmed: ${code}`,
      "success"
    );
  };

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <section
        className="ui-module-header"
        style={{
          background: "linear-gradient(135deg, #2563EB, #F97316)",
          color: "#ffffff",
          padding: "20px 24px",
          borderRadius: "14px",
          marginBottom: "20px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px"
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem", fontWeight: 700 }}>{t.channels.title}</h1>
          <p style={{ margin: "4px 0 0", opacity: 0.92, fontSize: "0.9rem" }}>
            {t.channels.subtitle} · {formatBusinessDate(PHASE3_DEMO_DATA.businessDate, locale)}
          </p>
        </div>
        <button
          type="button"
          className="ui-btn"
          onClick={handleAutoHeal}
          style={{
            minHeight: "44px",
            background: "#0B1026",
            color: "#ffffff",
            fontWeight: 600
          }}
        >
          {t.channels.actions.runReconciliation}
        </button>
      </section>

      {!isAuthorized ? (
        <EmptyState title={t.states.unauthorizedTitle} description={t.states.unauthorizedDesc} />
      ) : hasError ? (
        <EmptyState
          title={t.states.errorTitle}
          description={t.channels.empty}
          action={
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              style={{ minHeight: "44px" }}
              onClick={() => setHasError(false)}
            >
              {t.states.retry}
            </button>
          }
        />
      ) : isLoading ? (
        <Skeleton height={160} />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "14px",
              marginBottom: "18px"
            }}
          >
            <KpiCard
              title={t.channels.kpis.activeChannels}
              value={String(connections.length)}
              delta={locale === "tr" ? "Tek CM + Direct Web" : "Single CM + Direct Web"}
              formula={
                locale === "tr"
                  ? "Doğrudan OTA sertifikasyonu ertelendi"
                  : "Direct OTA cert deferred"
              }
            />
            <KpiCard
              title={t.channels.kpis.queueAndDlq}
              value={`${propJobs.length} / ${dlqCount}`}
              delta={dlqCount > 0 ? (locale === "tr" ? "Müdahale gerekli" : "Action needed") : "OK"}
              formula={locale === "tr" ? "Toplam iş / Hata kuyruğu" : "Total jobs / Dead-letter"}
            />
            <KpiCard
              title={t.channels.kpis.discrepancies}
              value={String(openDiscCount)}
              delta={
                openDiscCount > 0 ? (locale === "tr" ? "Mutabakat açık" : "Needs heal") : "0 fark"
              }
              formula={locale === "tr" ? "PMS vs Kanal fark sayısı" : "PMS vs Channel mismatches"}
            />
            <KpiCard
              title={t.channels.kpis.netRevenue}
              value={formatMoneyMinor(totalNetRevenueMinor, "TRY", locale)}
              delta={locale === "tr" ? "Komisyon düşüldü" : "Net of commission"}
              formula={
                locale === "tr" ? "Brüt Gelir − Kanal Komisyonu" : "Gross − Channel Commission"
              }
            />
          </div>

          {(dlqCount > 0 || openDiscCount > 0) && (
            <div
              role="region"
              aria-label={t.components.todayAttention}
              style={{
                padding: "12px 16px",
                borderRadius: "10px",
                background: "rgba(249, 115, 22, 0.12)",
                border: "1px solid #F97316",
                marginBottom: "18px",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px"
              }}
            >
              <div>
                <strong>{t.components.todayAttention}:</strong>{" "}
                {dlqCount > 0 && `${dlqCount} DLQ · `}
                {openDiscCount > 0 && `${openDiscCount} mutabakat farkı`}
              </div>
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                style={{ minHeight: "44px" }}
                onClick={() => setActiveTab("sync")}
              >
                {t.channels.tabs.sync}
              </button>
            </div>
          )}

          <div
            role="tablist"
            aria-label={t.channels.title}
            style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "18px" }}
          >
            {(["health", "mappings", "sync", "webBooking"] as const).map((tabKey) => (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={activeTab === tabKey}
                className={`ui-btn ${activeTab === tabKey ? "ui-btn-primary" : "ui-btn-secondary"}`}
                style={{ minHeight: "44px" }}
                onClick={() => setActiveTab(tabKey)}
              >
                {t.channels.tabs[tabKey]}
              </button>
            ))}
          </div>

          {activeTab === "health" && (
            <div style={{ display: "grid", gap: "18px" }}>
              {connections.length === 0 ? (
                <EmptyState title={t.channels.empty} description={t.states.empty} />
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: "14px"
                  }}
                >
                  {connections.map((conn) => (
                    <article
                      key={conn.id}
                      className="ui-card"
                      style={{ padding: "16px", display: "grid", gap: "8px" }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center"
                        }}
                      >
                        <strong>{conn.channelName}</strong>
                        <StatusBadge
                          tone={
                            conn.status === "HEALTHY"
                              ? "success"
                              : conn.status === "DEGRADED"
                                ? "warning"
                                : "danger"
                          }
                          label={conn.status}
                        />
                      </div>
                      <div style={{ fontSize: "0.85rem", opacity: 0.85 }}>
                        {conn.providerType} · Komisyon: {(conn.commissionBps / 100).toFixed(2)}%
                      </div>
                      {conn.directCertificationDeferred && (
                        <div style={{ fontSize: "0.8rem", color: "#C2410C" }}>
                          {locale === "tr"
                            ? "Doğrudan OTA sertifikasyonu ertelendi (CM üzerinden)"
                            : "Direct OTA certification deferred (via CM)"}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}

              <div className="ui-card" style={{ padding: "16px" }}>
                <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
                  {locale === "tr"
                    ? "Kanal Bazında Komisyon Sonrası Net Gelir"
                    : "Net Revenue by Channel"}
                </h2>
                <BarChart
                  data={netRevenueSummary.map((s) => ({
                    label: s.channelName,
                    value: Math.round(s.netRevenueMinor / 100)
                  }))}
                />
                <div style={{ overflowX: "auto", marginTop: "12px" }}>
                  <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th align="left">Kanal</th>
                        <th align="right">Rez.</th>
                        <th align="right">Brüt</th>
                        <th align="right">Komisyon</th>
                        <th align="right">Net Gelir</th>
                      </tr>
                    </thead>
                    <tbody>
                      {netRevenueSummary.map((row) => (
                        <tr key={row.channelCode}>
                          <td>{row.channelName}</td>
                          <td align="right" style={{ fontVariantNumeric: "tabular-nums" }}>
                            {row.reservationCount}
                          </td>
                          <td align="right" style={{ fontVariantNumeric: "tabular-nums" }}>
                            {formatMoneyMinor(row.grossRevenueMinor, row.currency, locale)}
                          </td>
                          <td align="right" style={{ fontVariantNumeric: "tabular-nums" }}>
                            {formatMoneyMinor(row.commissionMinor, row.currency, locale)}
                          </td>
                          <td
                            align="right"
                            style={{ fontVariantNumeric: "tabular-nums", fontWeight: 700 }}
                          >
                            {formatMoneyMinor(row.netRevenueMinor, row.currency, locale)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "mappings" && (
            <div style={{ display: "grid", gap: "18px" }}>
              <div className="ui-card" style={{ padding: "16px" }}>
                <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>{t.channels.tabs.mappings}</h2>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th align="left">PMS Oda</th>
                        <th align="left">PMS Fiyat Planı</th>
                        <th align="left">Kanal Oda ID</th>
                        <th align="left">Kanal Plan ID</th>
                        <th align="right">Komisyon</th>
                        <th align="left">Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mappings.map((m) => (
                        <tr key={m.id}>
                          <td>{m.pmsRoomTypeCode}</td>
                          <td>{m.pmsRatePlanCode}</td>
                          <td>{m.externalRoomTypeId}</td>
                          <td>{m.externalRatePlanId}</td>
                          <td align="right" style={{ fontVariantNumeric: "tabular-nums" }}>
                            {(m.commissionBps / 100).toFixed(2)}%
                          </td>
                          <td>
                            <StatusBadge
                              tone={m.isActive ? "success" : "neutral"}
                              label={m.isActive ? "AKTİF" : "PASİF"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="ui-card" style={{ padding: "16px" }}>
                <h3 style={{ marginTop: 0, fontSize: "1rem" }}>{t.channels.actions.pushSync}</h3>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: "10px",
                    alignItems: "end"
                  }}
                >
                  <label>
                    Oda Tipi
                    <select
                      className="ui-input"
                      value={syncRoomType}
                      onChange={(e) => setSyncRoomType(e.target.value)}
                      style={{ minHeight: "44px", width: "100%" }}
                    >
                      <option value="STD">STD</option>
                      <option value="DLX">DLX</option>
                      <option value="SUI">SUI</option>
                    </select>
                  </label>
                  <label>
                    Fiyat Planı
                    <select
                      className="ui-input"
                      value={syncRatePlan}
                      onChange={(e) => setSyncRatePlan(e.target.value)}
                      style={{ minHeight: "44px", width: "100%" }}
                    >
                      <option value="BAR">BAR</option>
                      <option value="NR">NR</option>
                    </select>
                  </label>
                  <label>
                    Envanter
                    <input
                      type="number"
                      className="ui-input"
                      value={syncAvailable}
                      onChange={(e) => setSyncAvailable(Number(e.target.value))}
                      style={{ minHeight: "44px", width: "100%" }}
                    />
                  </label>
                  <label>
                    Fiyat (Kuruş)
                    <input
                      type="number"
                      className="ui-input"
                      value={syncRateMinor}
                      onChange={(e) => setSyncRateMinor(Number(e.target.value))}
                      style={{ minHeight: "44px", width: "100%" }}
                    />
                  </label>
                  <label>
                    Min LOS
                    <input
                      type="number"
                      min={1}
                      className="ui-input"
                      value={syncMinLos}
                      onChange={(e) => setSyncMinLos(Number(e.target.value))}
                      style={{ minHeight: "44px", width: "100%" }}
                    />
                  </label>
                  <label
                    style={{ display: "flex", alignItems: "center", gap: "8px", minHeight: "44px" }}
                  >
                    <input
                      type="checkbox"
                      checked={syncStopSell}
                      onChange={(e) => setSyncStopSell(e.target.checked)}
                    />
                    Stop Sell
                  </label>
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    style={{ minHeight: "44px" }}
                    onClick={handlePushOutbound}
                  >
                    {t.channels.actions.pushSync}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "sync" && (
            <div style={{ display: "grid", gap: "18px" }}>
              <div className="ui-card" style={{ padding: "16px" }}>
                <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
                  {locale === "tr"
                    ? "Dışa Senkronizasyon Kuyruğu & Hata Kuyruğu (DLQ)"
                    : "Outbound Queue & DLQ"}
                </h2>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th align="left">Tip</th>
                        <th align="left">Tarih</th>
                        <th align="left">Oda/Plan</th>
                        <th align="right">Deneme</th>
                        <th align="left">Durum</th>
                        <th align="right">İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {propJobs.map((job) => (
                        <tr key={job.id}>
                          <td>{job.syncType}</td>
                          <td>{job.businessDate}</td>
                          <td>
                            {job.roomTypeCode}/{job.ratePlanCode}
                          </td>
                          <td align="right" style={{ fontVariantNumeric: "tabular-nums" }}>
                            {job.attemptCount}/{job.maxAttempts}
                          </td>
                          <td>
                            <StatusBadge
                              tone={
                                job.status === "SUCCEEDED"
                                  ? "success"
                                  : job.status === "DEAD_LETTER"
                                    ? "danger"
                                    : "warning"
                              }
                              label={job.status}
                            />
                          </td>
                          <td
                            align="right"
                            style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}
                          >
                            <button
                              type="button"
                              className="ui-btn ui-btn-secondary"
                              style={{ minHeight: "44px" }}
                              onClick={() => setInspectedJobId(job.id)}
                            >
                              Detay
                            </button>
                            {job.status === "DEAD_LETTER" && (
                              <button
                                type="button"
                                className="ui-btn ui-btn-primary"
                                style={{ minHeight: "44px" }}
                                onClick={() => handleRetryDlq(job.id)}
                              >
                                {t.channels.actions.retryJob}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="ui-card" style={{ padding: "16px" }}>
                <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
                  {locale === "tr"
                    ? "Periyodik Mutabakat Farkları"
                    : "Reconciliation Discrepancies"}
                </h2>
                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "10px" }}>
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    style={{ minHeight: "44px" }}
                    onClick={handleAutoHeal}
                  >
                    {t.channels.actions.autoHeal}
                  </button>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th align="left">Tarih</th>
                        <th align="left">Oda/Plan</th>
                        <th align="left">Fark Tipi</th>
                        <th align="left">PMS</th>
                        <th align="left">Kanal</th>
                        <th align="left">Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {propReconciliations.map((item) => (
                        <tr key={item.id}>
                          <td>{item.businessDate}</td>
                          <td>
                            {item.roomTypeCode}/{item.ratePlanCode}
                          </td>
                          <td>{item.discrepancyType}</td>
                          <td>{item.pmsValue}</td>
                          <td>{item.channelValue}</td>
                          <td>
                            <StatusBadge
                              tone={item.status === "OPEN" ? "warning" : "success"}
                              label={item.status}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="ui-card" style={{ padding: "16px" }}>
                <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
                  {locale === "tr" ? "İçe Gelen Webhook Mesajları" : "Inbound Webhook Logs"}
                </h2>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th align="left">Mesaj ID</th>
                        <th align="left">Dış Rez. ID</th>
                        <th align="right">Sıra</th>
                        <th align="left">Eylem</th>
                        <th align="left">Durum</th>
                        <th align="left">Açıklama</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inboundLogs.map((log) => (
                        <tr key={log.id}>
                          <td>{log.messageId}</td>
                          <td>{log.externalReservationId}</td>
                          <td align="right" style={{ fontVariantNumeric: "tabular-nums" }}>
                            {log.sequenceNumber}
                          </td>
                          <td>{log.action}</td>
                          <td>
                            <StatusBadge
                              tone={
                                log.status === "PROCESSED"
                                  ? "success"
                                  : log.status === "REJECTED_SIGNATURE"
                                    ? "danger"
                                    : "warning"
                              }
                              label={log.status}
                            />
                          </td>
                          <td>{log.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "webBooking" && (
            <form
              onSubmit={handleWebBookingSubmit}
              className="ui-card"
              style={{ padding: "20px", display: "grid", gap: "16px", maxWidth: "760px" }}
            >
              <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{t.channels.tabs.webBooking}</h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "12px"
                }}
              >
                <label>
                  Oda Tipi
                  <select
                    className="ui-input"
                    value={webRoomType}
                    onChange={(e) => setWebRoomType(e.target.value)}
                    style={{ minHeight: "44px", width: "100%" }}
                  >
                    <option value="STD">Standard (STD)</option>
                    <option value="DLX">Deluxe (DLX)</option>
                    <option value="SUI">Suite (SUI)</option>
                  </select>
                </label>
                <label>
                  Fiyat Planı
                  <select
                    className="ui-input"
                    value={webRatePlan}
                    onChange={(e) => setWebRatePlan(e.target.value)}
                    style={{ minHeight: "44px", width: "100%" }}
                  >
                    <option value="BAR">BAR (Esnek)</option>
                    <option value="NR">Non-Refundable</option>
                  </select>
                </label>
                <label>
                  Giriş Tarihi
                  <input
                    type="date"
                    className="ui-input"
                    value={webCheckIn}
                    onChange={(e) => setWebCheckIn(e.target.value as BusinessDate)}
                    style={{ minHeight: "44px", width: "100%" }}
                  />
                </label>
                <label>
                  Çıkış Tarihi
                  <input
                    type="date"
                    className="ui-input"
                    value={webCheckOut}
                    onChange={(e) => setWebCheckOut(e.target.value as BusinessDate)}
                    style={{ minHeight: "44px", width: "100%" }}
                  />
                </label>
                <label>
                  Yetişkin
                  <input
                    type="number"
                    min={1}
                    max={6}
                    className="ui-input"
                    value={webAdults}
                    onChange={(e) => setWebAdults(Number(e.target.value))}
                    style={{ minHeight: "44px", width: "100%" }}
                  />
                </label>
              </div>

              <div
                style={{
                  padding: "12px",
                  borderRadius: "10px",
                  background: "rgba(37, 99, 235, 0.08)",
                  display: "grid",
                  gap: "6px"
                }}
              >
                <strong>
                  {locale === "tr" ? "Gecelik Fiyat Dökümü" : "Nightly Price Breakdown"}
                </strong>
                {webQuote.nightlyRates.map((n) => (
                  <div
                    key={n.businessDate}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontVariantNumeric: "tabular-nums"
                    }}
                  >
                    <span>{n.businessDate}</span>
                    <span>
                      {formatMoneyMinor(n.baseRateMinor, webQuote.currency, locale)} + KDV{" "}
                      {formatMoneyMinor(n.taxMinor, webQuote.currency, locale)}
                    </span>
                  </div>
                ))}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    borderTop: "1px solid rgba(0,0,0,0.1)",
                    paddingTop: "6px",
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums"
                  }}
                >
                  <span>{locale === "tr" ? "Toplam (0% Komisyon)" : "Total (0% Commission)"}</span>
                  <span>{formatMoneyMinor(webQuote.totalMinor, webQuote.currency, locale)}</span>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "12px"
                }}
              >
                <label>
                  Ad Soyad
                  <input
                    type="text"
                    required
                    className="ui-input"
                    value={webGuestName}
                    onChange={(e) => setWebGuestName(e.target.value)}
                    style={{ minHeight: "44px", width: "100%" }}
                  />
                </label>
                <label>
                  E-posta
                  <input
                    type="email"
                    required
                    className="ui-input"
                    value={webGuestEmail}
                    onChange={(e) => setWebGuestEmail(e.target.value)}
                    style={{ minHeight: "44px", width: "100%" }}
                  />
                </label>
                <label>
                  Telefon
                  <input
                    type="tel"
                    required
                    className="ui-input"
                    value={webGuestPhone}
                    onChange={(e) => setWebGuestPhone(e.target.value)}
                    style={{ minHeight: "44px", width: "100%" }}
                  />
                </label>
                <label>
                  Ödeme Token (Sanal POS)
                  <input
                    type="text"
                    required
                    className="ui-input"
                    value={webPaymentToken}
                    onChange={(e) => setWebPaymentToken(e.target.value)}
                    style={{ minHeight: "44px", width: "100%" }}
                  />
                </label>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  fontSize: "0.88rem"
                }}
              >
                <input
                  type="checkbox"
                  checked={webKvkkAccepted}
                  onChange={(e) => setWebKvkkAccepted(e.target.checked)}
                  style={{ minWidth: "20px", minHeight: "20px", marginTop: "2px" }}
                />
                <span>{locale === "tr" ? webQuote.kvkkTextTr : webQuote.kvkkTextEn}</span>
              </label>

              <button
                type="submit"
                className="ui-btn ui-btn-primary"
                style={{ minHeight: "44px", justifySelf: "start" }}
              >
                {t.channels.actions.completeBooking}
              </button>

              {webConfirmationCode && (
                <div role="status" style={{ fontWeight: 600, color: "#15803D" }}>
                  {locale === "tr"
                    ? `Onaylandı: ${webConfirmationCode}`
                    : `Confirmed: ${webConfirmationCode}`}
                </div>
              )}
            </form>
          )}

          <SidePanel
            open={inspectedJob !== null}
            title={inspectedJob ? `${inspectedJob.syncType} · ${inspectedJob.businessDate}` : ""}
            onClose={() => setInspectedJobId(null)}
          >
            {inspectedJob && (
              <div style={{ display: "grid", gap: "10px" }}>
                <div>
                  <strong>Oda / Plan:</strong> {inspectedJob.roomTypeCode} /{" "}
                  {inspectedJob.ratePlanCode}
                </div>
                <div>
                  <strong>Durum:</strong> {inspectedJob.status} ({inspectedJob.attemptCount}/
                  {inspectedJob.maxAttempts})
                </div>
                {inspectedJob.lastError && (
                  <div style={{ color: "#B91C1C" }}>
                    <strong>Son Hata:</strong> {inspectedJob.lastError}
                  </div>
                )}
                <pre style={{ fontSize: "0.8rem", overflowX: "auto" }}>
                  {JSON.stringify(inspectedJob.payload, null, 2)}
                </pre>
                {inspectedJob.status === "DEAD_LETTER" && (
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    style={{ minHeight: "44px" }}
                    onClick={() => handleRetryDlq(inspectedJob.id)}
                  >
                    {t.channels.actions.retryJob}
                  </button>
                )}
              </div>
            )}
          </SidePanel>
        </>
      )}
    </AppShell>
  );
}
