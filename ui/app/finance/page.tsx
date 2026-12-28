"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE3_DEMO_DATA, PHASE9_DEMO_DATA } from "@/data/seed";
import {
  buildEDefterExportPackage,
  computeAgingReport,
  computeTrialBalance,
  computeUsaliStatement
} from "@/domain/finance/finance-rules";
import type { UsaliMapping, UsaliSection } from "@/domain/finance/types";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { getMessages } from "@/ui/i18n/messages";
import { formatBusinessDate, formatMoneyMinor } from "@/ui/i18n/format";
import { KpiCard } from "@/ui/components/kit/KpiCard";
import { StatusBadge } from "@/ui/components/kit/StatusBadge";
import { EmptyState } from "@/ui/components/kit/EmptyState";
import { Skeleton } from "@/ui/components/kit/Skeleton";
import { SidePanel } from "@/ui/components/kit/SidePanel";
import { ReasonDialog } from "@/ui/components/kit/ReasonDialog";
import { useToast } from "@/ui/components/kit/Toast";

type FinanceTab = "trialBalance" | "usali" | "reconciliation" | "invoices" | "compliance";

const USALI_SECTIONS: readonly UsaliSection[] = [
  "ROOMS_REVENUE",
  "ROOMS_EXPENSE",
  "FB_REVENUE",
  "FB_EXPENSE",
  "OTHER_OPERATING_REVENUE",
  "OTHER_OPERATING_EXPENSE",
  "UNDISTRIBUTED_ADMIN",
  "UNDISTRIBUTED_MARKETING",
  "UNDISTRIBUTED_MAINTENANCE",
  "UNDISTRIBUTED_UTILITIES"
];

export default function FinancePage() {
  const { locale } = useTheme();
  const t = getMessages(locale);
  const { notify } = useToast();

  const [activePropertyId, setActivePropertyId] = useState(PHASE2_SEED.properties[0]!.id);
  const [activeTab, setActiveTab] = useState<FinanceTab>("trialBalance");
  const [isLoading] = useState(false);
  const [hasError] = useState(false);
  const [isAuthorized] = useState(true);

  const [drillAccountCode, setDrillAccountCode] = useState<string | null>(null);
  const [periodStatus, setPeriodStatus] = useState<"OPEN" | "LOCKED">("OPEN");
  const [periodDialogOpen, setPeriodDialogOpen] = useState(false);

  const [usaliMappings, setUsaliMappings] = useState<UsaliMapping[]>(() => [
    ...PHASE9_DEMO_DATA.usaliMappings
  ]);
  const [statementLines, setStatementLines] = useState<
    Array<
      Omit<
        (typeof PHASE9_DEMO_DATA.bankStatementLines)[number],
        "status" | "matchedJournalEntryId" | "matchedAt"
      > & {
        status: "UNMATCHED" | "MATCHED";
        matchedJournalEntryId: string | null;
        matchedAt: Date | null;
      }
    >
  >(() => [...PHASE9_DEMO_DATA.bankStatementLines]);
  const [eInvoices, setEInvoices] = useState<
    Array<
      Omit<(typeof PHASE9_DEMO_DATA.eInvoices)[number], "status" | "lastError" | "sentAt"> & {
        status: "FAILED" | "SENT" | "ACCEPTED" | "QUEUED";
        lastError: string | null;
        sentAt: Date | null;
      }
    >
  >(() => [...PHASE9_DEMO_DATA.eInvoices]);

  const scopedAccounts = useMemo(
    () => PHASE9_DEMO_DATA.accounts.filter((a) => a.propertyId === activePropertyId),
    [activePropertyId]
  );

  const scopedEntries = useMemo(
    () => PHASE9_DEMO_DATA.journalEntries.filter((e) => e.propertyId === activePropertyId),
    [activePropertyId]
  );

  const scopedMappings = useMemo(
    () => usaliMappings.filter((m) => m.propertyId === activePropertyId),
    [usaliMappings, activePropertyId]
  );

  const scopedInvoices = useMemo(
    () => PHASE9_DEMO_DATA.invoices.filter((i) => i.propertyId === activePropertyId),
    [activePropertyId]
  );

  const scopedStatementLines = useMemo(
    () => statementLines.filter((l) => l.propertyId === activePropertyId),
    [statementLines, activePropertyId]
  );

  const scopedEInvoices = useMemo(
    () => eInvoices.filter((d) => d.propertyId === activePropertyId),
    [eInvoices, activePropertyId]
  );

  const trialBalance = useMemo(
    () => computeTrialBalance(scopedAccounts, scopedEntries, "TRY"),
    [scopedAccounts, scopedEntries]
  );

  const usaliStatement = useMemo(
    () => computeUsaliStatement(scopedMappings, scopedEntries, "TRY"),
    [scopedMappings, scopedEntries]
  );

  const agingRows = useMemo(() => {
    const cpMap = new Map(
      PHASE9_DEMO_DATA.counterparties
        .filter((c) => c.propertyId === activePropertyId)
        .map((c) => [c.id, c.name])
    );
    return computeAgingReport(scopedInvoices, cpMap, PHASE3_DEMO_DATA.activeBusinessDate, "TRY");
  }, [scopedInvoices, activePropertyId]);

  const drillDownEntries = useMemo(() => {
    if (!drillAccountCode) return [];
    return scopedEntries.filter((e) => e.lines.some((l) => l.accountCode === drillAccountCode));
  }, [drillAccountCode, scopedEntries]);

  const openReceivablesMinor = agingRows.reduce((s, r) => s + r.totalOpenMinor, 0);
  const unmatchedCount = scopedStatementLines.filter((l) => l.status === "UNMATCHED").length;
  const pendingEInvoices = scopedEInvoices.filter(
    (e) => e.status === "FAILED" || e.status === "QUEUED"
  ).length;

  const handleMappingChange = (accountCode: string, nextSection: UsaliSection) => {
    setUsaliMappings((prev) =>
      prev.map((m) =>
        m.propertyId === activePropertyId && m.accountCode === accountCode
          ? { ...m, usaliSection: nextSection }
          : m
      )
    );
    notify(`${accountCode} → ${nextSection}`, "success");
  };

  const handleReconcile = (lineId: string) => {
    const firstEntry = scopedEntries[0];
    if (!firstEntry) return;
    setStatementLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? { ...l, status: "MATCHED", matchedJournalEntryId: firstEntry.id, matchedAt: new Date() }
          : l
      )
    );
    notify(`${firstEntry.entryNumber} ile mutabakat tamamlandı`, "success");
  };

  const handleRetryEInvoice = (docId: string) => {
    setEInvoices((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              status: "SENT",
              retryCount: d.retryCount + 1,
              lastError: null,
              sentAt: new Date()
            }
          : d
      )
    );
    notify("e-Fatura tekrar gönderildi (TEST)", "success");
  };

  const handleExportEDefter = () => {
    try {
      const pkg = buildEDefterExportPackage("2026-12", scopedEntries, scopedAccounts, "TRY");
      notify(`e-Defter hazır: ${pkg.entryCount} yevmiye fişi`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "e-Defter hatası", "danger");
    }
  };

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <div className="module-stack">
        <section
          className="module-hero"
          style={{
            background: "linear-gradient(135deg, #0F172A, #1E3A8A, #2563EB)",
            color: "#FFFFFF",
            borderRadius: "var(--radius-lg)",
            padding: "1.25rem 1.5rem"
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: "1rem",
              alignItems: "center"
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: "1.45rem" }}>{t.finance.title}</h1>
              <p style={{ margin: "0.35rem 0 0", opacity: 0.9 }}>{t.finance.subtitle}</p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              <StatusBadge
                tone={periodStatus === "LOCKED" ? "warning" : "success"}
                label={`2026-12: ${periodStatus}`}
              />
              <button
                type="button"
                className="ui-btn ui-btn-primary"
                onClick={() => setPeriodDialogOpen(true)}
              >
                {periodStatus === "OPEN"
                  ? t.finance.actions.lockPeriod
                  : t.finance.actions.unlockPeriod}
              </button>
              <button type="button" className="ui-btn" onClick={handleExportEDefter}>
                {t.finance.actions.exportEDefter}
              </button>
            </div>
          </div>
        </section>

        {!isAuthorized ? (
          <EmptyState title={t.states.unauthorizedTitle} description={t.states.unauthorizedDesc} />
        ) : isLoading ? (
          <Skeleton rows={4} />
        ) : hasError ? (
          <EmptyState title={t.states.errorTitle} description={t.states.retry} />
        ) : (
          <>
            <section className="kpi-grid" aria-label="Finans KPI">
              <KpiCard
                title={t.finance.kpis.trialBalance}
                value={formatMoneyMinor(trialBalance.totalDebitMinor, "TRY", locale)}
                delta={trialBalance.isBalanced ? "Dengede (Borç = Alacak)" : "Fark Var"}
                tone={trialBalance.isBalanced ? "success" : "danger"}
                formula="Σ Borç = Σ Alacak"
              />
              <KpiCard
                title={t.finance.kpis.gop}
                value={formatMoneyMinor(usaliStatement.gopMinor, "TRY", locale)}
                delta={`%${(usaliStatement.gopMarginBps / 100).toFixed(1)} marj`}
                tone="info"
                formula="Departman Kârı - Dağıtılmamış Gider"
              />
              <KpiCard
                title={t.finance.kpis.openReceivables}
                value={formatMoneyMinor(openReceivablesMinor, "TRY", locale)}
                delta={`${agingRows.length} cari hesap`}
                tone="warning"
                formula="Fatura Toplamı - Ödenen"
              />
              <KpiCard
                title={t.finance.kpis.pendingTasks}
                value={`${unmatchedCount} / ${pendingEInvoices}`}
                delta="Ekstre / e-Fatura"
                tone={unmatchedCount + pendingEInvoices > 0 ? "warning" : "success"}
                formula="Eşleşmeyen Ekstre / Bekleyen Belge"
              />
            </section>

            <div className="tab-strip" role="tablist" aria-label={t.finance.title}>
              {(["trialBalance", "usali", "reconciliation", "invoices", "compliance"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    className={`ui-btn ${activeTab === tab ? "ui-btn-primary" : ""}`}
                    onClick={() => setActiveTab(tab)}
                  >
                    {t.finance.tabs[tab]}
                  </button>
                )
              )}
            </div>

            {activeTab === "trialBalance" && (
              <section className="ui-card" aria-label={t.finance.tabs.trialBalance}>
                {trialBalance.rows.length === 0 ? (
                  <EmptyState title={t.finance.empty} description={t.states.empty} />
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="ui-table tabular-nums">
                      <thead>
                        <tr>
                          <th>Kod</th>
                          <th>Hesap Adı</th>
                          <th>Tip</th>
                          <th style={{ textAlign: "right" }}>Borç</th>
                          <th style={{ textAlign: "right" }}>Alacak</th>
                          <th style={{ textAlign: "right" }}>Net Bakiye</th>
                          <th>İşlem</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trialBalance.rows.map((row) => (
                          <tr key={row.accountCode}>
                            <td>{row.accountCode}</td>
                            <td>{row.accountName}</td>
                            <td>{row.accountType}</td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(row.debitTotalMinor, "TRY", locale)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(row.creditTotalMinor, "TRY", locale)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(row.netBalanceMinor, "TRY", locale)}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="ui-btn"
                                onClick={() => setDrillAccountCode(row.accountCode)}
                              >
                                {t.finance.actions.drillDown} ({row.journalEntryIds.length})
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === "usali" && (
              <section className="ui-card" aria-label={t.finance.tabs.usali}>
                <div
                  style={{
                    display: "grid",
                    gap: "1rem",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    marginBottom: "1rem"
                  }}
                >
                  <div className="ui-card">
                    <strong>Odalar Kârı:</strong>{" "}
                    <span className="tabular-nums">
                      {formatMoneyMinor(usaliStatement.roomsProfitMinor, "TRY", locale)}
                    </span>
                  </div>
                  <div className="ui-card">
                    <strong>F&amp;B Kârı:</strong>{" "}
                    <span className="tabular-nums">
                      {formatMoneyMinor(usaliStatement.fbProfitMinor, "TRY", locale)}
                    </span>
                  </div>
                  <div className="ui-card">
                    <strong>Dağıtılmamış Giderler:</strong>{" "}
                    <span className="tabular-nums">
                      {formatMoneyMinor(
                        usaliStatement.totalUndistributedExpensesMinor,
                        "TRY",
                        locale
                      )}
                    </span>
                  </div>
                  <div className="ui-card">
                    <strong>GOP:</strong>{" "}
                    <span className="tabular-nums">
                      {formatMoneyMinor(usaliStatement.gopMinor, "TRY", locale)}
                    </span>
                  </div>
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>Hesap Kodu</th>
                        <th>Açıklama</th>
                        <th>USALI Bölümü</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scopedMappings.map((m) => (
                        <tr key={m.accountCode}>
                          <td className="tabular-nums">{m.accountCode}</td>
                          <td>{locale === "en" ? m.labelEn : m.labelTr}</td>
                          <td>
                            <select
                              aria-label={`USALI ${m.accountCode}`}
                              className="ui-select"
                              value={m.usaliSection}
                              onChange={(e) =>
                                handleMappingChange(m.accountCode, e.target.value as UsaliSection)
                              }
                            >
                              {USALI_SECTIONS.map((sec) => (
                                <option key={sec} value={sec}>
                                  {sec}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === "reconciliation" && (
              <section className="ui-card" aria-label={t.finance.tabs.reconciliation}>
                {scopedStatementLines.length === 0 ? (
                  <EmptyState title={t.finance.empty} description={t.states.empty} />
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="ui-table tabular-nums">
                      <thead>
                        <tr>
                          <th>Tarih</th>
                          <th>Referans</th>
                          <th>Açıklama</th>
                          <th style={{ textAlign: "right" }}>Tutar</th>
                          <th>Durum</th>
                          <th>İşlem</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scopedStatementLines.map((line) => (
                          <tr key={line.id}>
                            <td>{formatBusinessDate(line.transactionDate, locale)}</td>
                            <td>{line.reference}</td>
                            <td>{line.description}</td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(line.amountMinor, line.currency, locale)}
                            </td>
                            <td>
                              <StatusBadge
                                tone={line.status === "MATCHED" ? "success" : "warning"}
                                label={line.status}
                              />
                            </td>
                            <td>
                              {line.status === "UNMATCHED" ? (
                                <button
                                  type="button"
                                  className="ui-btn ui-btn-primary"
                                  onClick={() => handleReconcile(line.id)}
                                >
                                  {t.finance.actions.reconcile}
                                </button>
                              ) : (
                                <span>{line.matchedJournalEntryId?.slice(0, 8)}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === "invoices" && (
              <section className="ui-card" aria-label={t.finance.tabs.invoices}>
                {agingRows.length === 0 ? (
                  <EmptyState title={t.finance.empty} description={t.states.empty} />
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="ui-table tabular-nums">
                      <thead>
                        <tr>
                          <th>Cari</th>
                          <th>Yön</th>
                          <th style={{ textAlign: "right" }}>Vadesi Gelmemiş</th>
                          <th style={{ textAlign: "right" }}>1-30 Gün</th>
                          <th style={{ textAlign: "right" }}>31-60 Gün</th>
                          <th style={{ textAlign: "right" }}>Toplam Açık</th>
                        </tr>
                      </thead>
                      <tbody>
                        {agingRows.map((row) => (
                          <tr key={`${row.counterpartyId}:${row.direction}`}>
                            <td>{row.counterpartyName}</td>
                            <td>{row.direction}</td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(row.currentMinor, row.currency, locale)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(row.days1To30Minor, row.currency, locale)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(row.days31To60Minor, row.currency, locale)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {formatMoneyMinor(row.totalOpenMinor, row.currency, locale)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === "compliance" && (
              <section className="ui-card" aria-label={t.finance.tabs.compliance}>
                <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>e-Fatura / e-Arşiv Kuyruğu</h2>
                <div style={{ overflowX: "auto", marginBottom: "1.25rem" }}>
                  <table className="ui-table tabular-nums">
                    <thead>
                      <tr>
                        <th>ETTN</th>
                        <th>Profil</th>
                        <th>Ortam</th>
                        <th>Durum</th>
                        <th>Deneme</th>
                        <th>İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scopedEInvoices.map((doc) => (
                        <tr key={doc.id}>
                          <td>{doc.ettn.slice(0, 12)}...</td>
                          <td>{doc.profile}</td>
                          <td>{doc.environment}</td>
                          <td>
                            <StatusBadge
                              tone={
                                doc.status === "ACCEPTED" || doc.status === "SENT"
                                  ? "success"
                                  : doc.status === "FAILED"
                                    ? "danger"
                                    : "warning"
                              }
                              label={doc.status}
                            />
                          </td>
                          <td>{doc.retryCount}</td>
                          <td>
                            {doc.status === "FAILED" || doc.status === "QUEUED" ? (
                              <button
                                type="button"
                                className="ui-btn ui-btn-primary"
                                onClick={() => handleRetryEInvoice(doc.id)}
                              >
                                {t.finance.actions.retryEInvoice}
                              </button>
                            ) : (
                              <span>OK</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h2 style={{ fontSize: "1.1rem" }}>Tarih Geçerlilikli Vergi Kuralları</h2>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table tabular-nums">
                    <thead>
                      <tr>
                        <th>Vergi</th>
                        <th>Kategori</th>
                        <th>Oran</th>
                        <th>Başlangıç</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PHASE9_DEMO_DATA.taxRules
                        .filter((r) => r.propertyId === activePropertyId)
                        .map((rule) => (
                          <tr key={rule.id}>
                            <td>{rule.taxType}</td>
                            <td>{rule.category}</td>
                            <td>%{(rule.rateBps / 100).toFixed(2)}</td>
                            <td>{formatBusinessDate(rule.effectiveFrom, locale)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}

        <SidePanel
          open={drillAccountCode !== null}
          onClose={() => setDrillAccountCode(null)}
          title={`Hesap Detayı: ${drillAccountCode ?? ""}`}
        >
          {drillDownEntries.length === 0 ? (
            <EmptyState title={t.finance.empty} description={t.states.empty} />
          ) : (
            <div style={{ display: "grid", gap: "0.75rem" }}>
              {drillDownEntries.map((entry) => (
                <div key={entry.id} className="ui-card">
                  <div>
                    <strong>{entry.entryNumber}</strong> —{" "}
                    {formatBusinessDate(entry.businessDate, locale)}
                  </div>
                  <div style={{ fontSize: "0.875rem", opacity: 0.8 }}>
                    Kaynak: {entry.sourceType} ({entry.sourceId.slice(0, 8)})
                  </div>
                  <div style={{ marginTop: "0.25rem" }}>{entry.description}</div>
                </div>
              ))}
            </div>
          )}
        </SidePanel>

        <ReasonDialog
          open={periodDialogOpen}
          title={
            periodStatus === "OPEN" ? t.finance.actions.lockPeriod : t.finance.actions.unlockPeriod
          }
          description="Dönem kilidi değişikliği denetim izine kaydedilir."
          onCancel={() => setPeriodDialogOpen(false)}
          onConfirm={(reason) => {
            setPeriodStatus((prev) => (prev === "OPEN" ? "LOCKED" : "OPEN"));
            setPeriodDialogOpen(false);
            notify(`Dönem durumu güncellendi: ${reason}`, "info");
          }}
        />
      </div>
    </AppShell>
  );
}
