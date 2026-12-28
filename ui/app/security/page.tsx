"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE14_DEMO_DATA } from "@/data/seed";
import {
  buildDefaultSecurityHeaders,
  evaluateBackupRpoRto,
  evaluateSecurityPosture,
  evaluateSloCompliance,
  formatRestoreDrillSummary
} from "@/domain/security/security-rules";
import type {
  BackupRestoreDrill,
  SecretKeyVersion,
  SecurityIncident
} from "@/domain/security/types";
import { EmptyState, KpiCard, Skeleton, StatusBadge, useToast } from "@/ui/components/kit";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { getMessages } from "@/ui/i18n/messages";

type SecurityTab = "posture" | "slo" | "backup" | "incidents" | "governance";

export default function SecurityReliabilityPage() {
  const { locale } = useTheme();
  const { notify } = useToast();
  const t = getMessages(locale);

  const [activeTab, setActiveTab] = useState<SecurityTab>("posture");
  const [viewState, setViewState] = useState<
    "ready" | "loading" | "empty" | "error" | "unauthorized"
  >("ready");
  const [activePropertyId, setActivePropertyId] = useState<string>(
    PHASE2_SEED.properties[0]?.id ?? ""
  );

  const [keys, setKeys] = useState<SecretKeyVersion[]>(() => [...PHASE14_DEMO_DATA.keyVersions]);
  const [drills, setDrills] = useState<BackupRestoreDrill[]>(() => [
    ...PHASE14_DEMO_DATA.restoreDrills
  ]);
  const [incidents, _setIncidents] = useState<SecurityIncident[]>(() => [
    ...PHASE14_DEMO_DATA.incidents
  ]);

  const posture = useMemo(
    () => evaluateSecurityPosture(PHASE14_DEMO_DATA.threats, PHASE14_DEMO_DATA.pentestFindings),
    []
  );
  const securityHeaders = useMemo(() => buildDefaultSecurityHeaders(), []);
  const sloSample = useMemo(
    () => evaluateSloCompliance("critical-api", [92, 118, 145, 180, 210, 240, 310, 385, 420], 0),
    []
  );

  const propDrills = useMemo(
    () => drills.filter((d) => d.propertyId === activePropertyId),
    [drills, activePropertyId]
  );
  const propKeys = useMemo(
    () => keys.filter((k) => k.propertyId === activePropertyId),
    [keys, activePropertyId]
  );
  const propIncidents = useMemo(
    () => incidents.filter((i) => i.propertyId === activePropertyId),
    [incidents, activePropertyId]
  );
  const propGovernance = useMemo(
    () => PHASE14_DEMO_DATA.dataGovernanceRecords.filter((g) => g.propertyId === activePropertyId),
    [activePropertyId]
  );

  const handleRotateKey = (keyId: string) => {
    const target = keys.find((k) => k.id === keyId);
    if (!target || target.status !== "ACTIVE") return;
    const nowIso = new Date().toISOString();
    const nextKey: SecretKeyVersion = {
      ...target,
      id: `key-rot-${Date.now()}`,
      version: target.version + 1,
      status: "ACTIVE",
      createdAtUtc: nowIso,
      rotatedAtUtc: null
    };
    setKeys((prev) => [
      ...prev.map((k) =>
        k.id === keyId ? { ...k, status: "ROTATED" as const, rotatedAtUtc: nowIso } : k
      ),
      nextKey
    ]);
    notify(`${target.keyAlias} v${nextKey.version} aktif edildi`, "success");
  };

  const handleRunDrill = () => {
    const nowIso = new Date().toISOString();
    const rpoMinutes = 5;
    const rtoMinutes = 9;
    const check = evaluateBackupRpoRto(rpoMinutes, rtoMinutes);
    const draft: BackupRestoreDrill = {
      id: `drill-${Date.now()}`,
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: activePropertyId,
      backupId: `bkp-${nowIso.slice(0, 10)}-manual`,
      backupType: "WAL_PITR",
      pointInTimeUtc: nowIso,
      rpoMinutes,
      rtoMinutes,
      durationSeconds: 398,
      verifiedRecordsCount: 15140,
      status: check.passed ? "PASSED" : "FAILED",
      executedByUserId: PHASE2_SEED.users[0]!.id,
      executedAtUtc: nowIso,
      reportSummary: ""
    };
    const finalized = { ...draft, reportSummary: formatRestoreDrillSummary(draft) };
    setDrills((prev) => [finalized, ...prev]);
    notify(finalized.reportSummary, "success");
  };

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <div
        className="module-header"
        style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}
      >
        <div>
          <h1 style={{ margin: 0 }}>{t.security.title}</h1>
          <p style={{ margin: "0.25rem 0 0", opacity: 0.85 }}>{t.security.subtitle}</p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={handleRunDrill}
            style={{ minHeight: "44px" }}
          >
            {t.security.actions.runDrill}
          </button>
          <select
            aria-label="Görünüm Durumu"
            value={viewState}
            onChange={(e) => setViewState(e.target.value as typeof viewState)}
            className="ui-input"
            style={{ minHeight: "44px" }}
          >
            <option value="ready">Hazır</option>
            <option value="loading">Yükleniyor</option>
            <option value="empty">Boş</option>
            <option value="error">Hata</option>
            <option value="unauthorized">Yetkisiz</option>
          </select>
        </div>
      </div>

      {viewState === "loading" && (
        <div style={{ display: "grid", gap: "1rem", marginTop: "1rem" }}>
          <Skeleton height="96px" />
          <Skeleton height="240px" />
        </div>
      )}

      {viewState === "empty" && (
        <EmptyState title={t.security.empty} description={t.security.subtitle} />
      )}

      {viewState === "error" && (
        <EmptyState
          title={t.states.errorTitle}
          description="Güvenlik ve telemetri verileri yüklenemedi."
          actionLabel={t.states.retry}
          onAction={() => setViewState("ready")}
        />
      )}

      {viewState === "unauthorized" && (
        <EmptyState title={t.states.unauthorizedTitle} description={t.states.unauthorizedDesc} />
      )}

      {viewState === "ready" && (
        <>
          <div className="kpi-grid" style={{ marginTop: "1rem" }}>
            <KpiCard
              title="Kritik / Yüksek Açık"
              value={`${posture.openCriticalCount} / ${posture.openHighCount}`}
              delta={posture.acceptancePassed ? "Kabul Geçti" : "Açık Risk Var"}
              tone={posture.acceptancePassed ? "success" : "danger"}
              formula="STRIDE + Sızma Testi Açık Bulgular"
            />
            <KpiCard
              title="Kritik API p95"
              value={`${sloSample.p95Ms} ms`}
              delta="Hedef < 500 ms"
              tone={sloSample.compliant ? "success" : "warning"}
              formula="Erişilebilirlik >= %99,9"
            />
            <KpiCard
              title="Son Restore Tatbikatı"
              value={propDrills[0] ? `${propDrills[0].durationSeconds} sn` : "-"}
              delta={
                propDrills[0]
                  ? `RPO ${propDrills[0].rpoMinutes}dk / RTO ${propDrills[0].rtoMinutes}dk`
                  : "-"
              }
              tone="info"
              formula="Hedef: RPO <= 15dk, RTO <= 120dk"
            />
            <KpiCard
              title="Aktif Şifreleme Anahtarı"
              value={`v${propKeys.find((k) => k.status === "ACTIVE")?.version ?? 1}`}
              delta="AES-256-GCM"
              tone="neutral"
              formula="Secrets Yöneticisi & Döndürme"
            />
          </div>

          <div
            role="tablist"
            aria-label="Güvenlik Sekmeleri"
            style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", margin: "1.25rem 0" }}
          >
            {(["posture", "slo", "backup", "incidents", "governance"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                className={`ui-btn ${activeTab === tab ? "ui-btn-primary" : "ui-btn-ghost"}`}
                onClick={() => setActiveTab(tab)}
                style={{ minHeight: "44px" }}
              >
                {t.security.tabs[tab]}
              </button>
            ))}
          </div>

          {activeTab === "posture" && (
            <div style={{ display: "grid", gap: "1rem" }}>
              <div className="ui-card" style={{ padding: "1rem" }}>
                <h2 style={{ marginTop: 0 }}>STRIDE Tehdit Modeli</h2>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>Kategori</th>
                        <th>Tehdit</th>
                        <th>Azaltım Kontrolü</th>
                        <th>Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PHASE14_DEMO_DATA.threats.map((thr) => (
                        <tr key={thr.id}>
                          <td>{thr.category}</td>
                          <td>{thr.title}</td>
                          <td>{thr.mitigationControl}</td>
                          <td>
                            <StatusBadge label={thr.status} tone="success" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="ui-card" style={{ padding: "1rem" }}>
                <h2 style={{ marginTop: 0 }}>OWASP Güvenlik Başlıkları & Anahtar Döndürme</h2>
                <ul style={{ paddingLeft: "1.25rem" }}>
                  {securityHeaders.map((h) => (
                    <li key={h.header}>
                      <strong>{h.header}</strong>: <code>{h.value}</code> ({h.owaspControl})
                    </li>
                  ))}
                </ul>
                <div
                  style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "1rem" }}
                >
                  {propKeys.map((k) => (
                    <div
                      key={k.id}
                      className="ui-card"
                      style={{ padding: "0.75rem", minWidth: "240px" }}
                    >
                      <div>
                        <strong>{k.keyAlias}</strong> (v{k.version})
                      </div>
                      <div style={{ margin: "0.25rem 0" }}>
                        <StatusBadge
                          label={k.status}
                          tone={k.status === "ACTIVE" ? "success" : "neutral"}
                        />
                      </div>
                      {k.status === "ACTIVE" && (
                        <button
                          type="button"
                          className="ui-btn ui-btn-ghost"
                          onClick={() => handleRotateKey(k.id)}
                          style={{ minHeight: "44px", marginTop: "0.5rem" }}
                        >
                          {t.security.actions.rotateKey}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "slo" && (
            <div className="ui-card" style={{ padding: "1rem" }}>
              <h2 style={{ marginTop: 0 }}>SLO, k6 Yük/Soak/Stres & Gözlemlenebilirlik</h2>
              <p>
                p50: <strong>{sloSample.p50Ms} ms</strong> | p95:{" "}
                <strong>{sloSample.p95Ms} ms</strong> | p99: <strong>{sloSample.p99Ms} ms</strong> |
                Erişilebilirlik: <strong>%{sloSample.availabilityPct}</strong>
              </p>
              <p style={{ opacity: 0.8 }}>
                k6 senaryoları: <code>tests/perf/k6-load-soak-stress.js</code> (50 VU Load, 200 VU
                Stress, 30 VU Soak).
              </p>
            </div>
          )}

          {activeTab === "backup" && (
            <div className="ui-card" style={{ padding: "1rem" }}>
              <h2 style={{ marginTop: 0 }}>Yedekleme, PITR ve Restore Tatbikat Geçmişi</h2>
              <div style={{ overflowX: "auto" }}>
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Yedek ID</th>
                      <th>Tür</th>
                      <th>Süre (sn)</th>
                      <th>RPO / RTO</th>
                      <th>Özet</th>
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {propDrills.map((d) => (
                      <tr key={d.id}>
                        <td>{d.backupId}</td>
                        <td>{d.backupType}</td>
                        <td className="tabular-nums">{d.durationSeconds}</td>
                        <td className="tabular-nums">
                          {d.rpoMinutes} dk / {d.rtoMinutes} dk
                        </td>
                        <td>{d.reportSummary}</td>
                        <td>
                          <StatusBadge
                            label={d.status}
                            tone={d.status === "PASSED" ? "success" : "danger"}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "incidents" && (
            <div className="ui-card" style={{ padding: "1rem" }}>
              <h2 style={{ marginTop: 0 }}>Olay Müdahale & KVKK 72 Saat Bildirim Takibi</h2>
              {propIncidents.length === 0 ? (
                <EmptyState
                  title={t.security.empty}
                  description="Açık güvenlik olayı bulunmuyor."
                />
              ) : (
                <ul style={{ paddingLeft: "1.25rem" }}>
                  {propIncidents.map((inc) => (
                    <li key={inc.id} style={{ marginBottom: "0.75rem" }}>
                      <strong>
                        [{inc.severity}] {inc.title}
                      </strong>{" "}
                      — <StatusBadge label={inc.status} tone="info" />
                      <div>{inc.containmentNotes}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === "governance" && (
            <div className="ui-card" style={{ padding: "1rem" }}>
              <h2 style={{ marginTop: 0 }}>Veri Sınıflandırma, Sahiplik, Saklama ve İmha</h2>
              <div style={{ overflowX: "auto" }}>
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Varlık</th>
                      <th>Sınıf</th>
                      <th>Sahip</th>
                      <th>Saklama</th>
                      <th>İmha Yöntemi</th>
                      <th>Yasal Saklama</th>
                    </tr>
                  </thead>
                  <tbody>
                    {propGovernance.map((g) => (
                      <tr key={g.id}>
                        <td>{g.assetName}</td>
                        <td>
                          <StatusBadge label={g.classification} tone="warning" />
                        </td>
                        <td>{g.ownerRole}</td>
                        <td className="tabular-nums">{g.retentionDays} gün</td>
                        <td>{g.destructionMethod}</td>
                        <td>{g.legalHold ? "Aktif" : "Yok"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
