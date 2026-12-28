"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE3_DEMO_DATA, PHASE10_DEMO_DATA } from "@/data/seed";
import {
  buildMeterTree,
  calculateMeterConsumption,
  evaluateBaselineAnomaly,
  fitExplainableBaseline,
  parseEnergyCsv,
  reconcileMainAndSubmeters
} from "@/domain/energy/energy-rules";
import type {
  AnomalyVerificationTask,
  FloorClosureRecommendation,
  MeterReading,
  VerifiedSavingsRecord
} from "@/domain/energy/types";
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

type EnergyTab = "overview" | "meters" | "anomalies" | "savings";

export default function EnergyPage() {
  const { locale } = useTheme();
  const t = getMessages(locale);
  const { notify } = useToast();

  const [activePropertyId, setActivePropertyId] = useState(PHASE2_SEED.properties[0]!.id);
  const [activeTab, setActiveTab] = useState<EnergyTab>("overview");
  const [isLoading] = useState(false);
  const [hasError] = useState(false);
  const [isAuthorized] = useState(true);

  const [readings, setReadings] = useState<MeterReading[]>(() => [...PHASE10_DEMO_DATA.readings]);
  const [anomalyTasks, setAnomalyTasks] = useState<AnomalyVerificationTask[]>(() => [
    ...PHASE10_DEMO_DATA.anomalyTasks
  ]);
  const [floorClosures, setFloorClosures] = useState<FloorClosureRecommendation[]>(() => [
    ...PHASE10_DEMO_DATA.floorClosures
  ]);
  const [verifiedSavings, setVerifiedSavings] = useState<VerifiedSavingsRecord[]>(() => [
    ...PHASE10_DEMO_DATA.verifiedSavings
  ]);

  // Doğrulama yan paneli
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [fieldNote, setFieldNote] = useState("");
  const [photoUrl, setPhotoUrl] = useState("/uploads/leak-check-photo.jpg");

  // Elle okuma & CSV
  const [manualMeterId, setManualMeterId] = useState(PHASE10_DEMO_DATA.meters[4]!.id);
  const [manualRawIndex, setManualRawIndex] = useState("1290");
  const [csvText, setCsvText] = useState(
    "meterCode,businessDate,rawIndex,note\nSU-ANA,2026-12-28,1292,Günlük kontrol"
  );

  const scopedMeters = useMemo(
    () => PHASE10_DEMO_DATA.meters.filter((m) => m.propertyId === activePropertyId),
    [activePropertyId]
  );
  const scopedMetrics = useMemo(
    () => PHASE10_DEMO_DATA.dailyMetrics.filter((m) => m.propertyId === activePropertyId),
    [activePropertyId]
  );
  const scopedReadings = useMemo(
    () => readings.filter((r) => r.propertyId === activePropertyId),
    [readings, activePropertyId]
  );
  const scopedAnomalies = useMemo(
    () => anomalyTasks.filter((a) => a.propertyId === activePropertyId),
    [anomalyTasks, activePropertyId]
  );
  const scopedLoadShifts = useMemo(
    () => PHASE10_DEMO_DATA.loadShiftPlans.filter((p) => p.propertyId === activePropertyId),
    [activePropertyId]
  );
  const scopedClosures = useMemo(
    () => floorClosures.filter((c) => c.propertyId === activePropertyId),
    [floorClosures, activePropertyId]
  );
  const scopedSavings = useMemo(
    () => verifiedSavings.filter((s) => s.propertyId === activePropertyId),
    [verifiedSavings, activePropertyId]
  );

  const meterTree = useMemo(() => buildMeterTree(scopedMeters), [scopedMeters]);

  const waterMainMeter = useMemo(
    () => scopedMeters.find((m) => m.code === "SU-ANA") ?? null,
    [scopedMeters]
  );

  const waterBaseline = useMemo(() => {
    if (!waterMainMeter) return null;
    const trainObs = scopedReadings
      .filter((r) => r.meterId === waterMainMeter.id && r.businessDate <= "2026-12-26")
      .map((r) => {
        const metric = scopedMetrics.find((m) => m.businessDate === r.businessDate);
        if (!metric) return null;
        return {
          businessDate: r.businessDate,
          actualUnits: r.consumptionUnits,
          occupiedRooms: metric.occupiedRooms,
          degreeDays: metric.heatingDegreeDays + metric.coolingDegreeDays,
          operatingHours: metric.operatingHours,
          season: metric.season
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (trainObs.length < 3) return null;
    return fitExplainableBaseline({
      id: "ui-baseline-water",
      tenantId: waterMainMeter.tenantId,
      propertyId: waterMainMeter.propertyId,
      meterId: waterMainMeter.id,
      utilityType: "WATER",
      observations: trainObs
    });
  }, [waterMainMeter, scopedReadings, scopedMetrics]);

  const waterSubmeterRecon = useMemo(() => {
    if (!waterMainMeter) return null;
    const mainRd = scopedReadings.find(
      (r) => r.meterId === waterMainMeter.id && r.businessDate === "2026-12-27"
    );
    if (!mainRd) return null;
    const subs = scopedMeters.filter((m) => m.parentMeterId === waterMainMeter.id);
    const subValues = subs.map((s) => {
      const r = scopedReadings.find(
        (rd) => rd.meterId === s.id && rd.businessDate === "2026-12-27"
      );
      return r?.consumptionUnits ?? 0;
    });
    return reconcileMainAndSubmeters({
      mainMeterId: waterMainMeter.id,
      businessDate: "2026-12-27",
      mainConsumptionUnits: mainRd.consumptionUnits,
      submeterConsumptionsUnits: subValues
    });
  }, [waterMainMeter, scopedReadings, scopedMeters]);

  const openAnomalyCount = scopedAnomalies.filter((a) => a.status === "OPEN").length;
  const totalSavedMinor = scopedSavings.reduce((sum, s) => sum + s.savedAmountMinor, 0);

  const chartPoints = useMemo(() => {
    if (!waterMainMeter) return [];
    return scopedReadings
      .filter((r) => r.meterId === waterMainMeter.id)
      .sort((a, b) => a.businessDate.localeCompare(b.businessDate))
      .map((r) => ({
        label: r.businessDate.slice(5),
        value: r.consumptionUnits
      }));
  }, [waterMainMeter, scopedReadings]);

  const heatmapCells = useMemo(() => {
    return [
      { row: "1. Kat", col: "Elektrik (kWh)", value: 140 },
      { row: "1. Kat", col: "Su (m3)", value: 10 },
      { row: "2. Kat", col: "Elektrik (kWh)", value: 160 },
      { row: "2. Kat", col: "Su (m3)", value: 12 },
      { row: "Mutfak", col: "Elektrik (kWh)", value: 205 },
      { row: "Mutfak", col: "Su (m3)", value: 14 },
      { row: "Spa & Havuz", col: "Elektrik (kWh)", value: 95 },
      { row: "Spa & Havuz", col: "Su (m3)", value: 16 }
    ];
  }, []);

  const handleRunSimulator = (scenario: "WATER_LEAK" | "HIGH_OCCUPANCY") => {
    if (!waterMainMeter || !waterBaseline) {
      notify(t.energy.empty, "warning");
      return;
    }
    const occupiedRooms = scenario === "HIGH_OCCUPANCY" ? 58 : 24;
    const actualUnits = scenario === "WATER_LEAK" ? 62 : 30;
    const evalResult = evaluateBaselineAnomaly(waterBaseline, {
      businessDate: "2026-12-27",
      actualUnits,
      occupiedRooms,
      degreeDays: 10,
      operatingHours: 24,
      season: "WINTER"
    });

    if (evalResult.isAnomaly) {
      const excessUnits = Math.max(0, evalResult.actualUnits - evalResult.expectedUnits);
      const newTask: AnomalyVerificationTask = {
        id: `sim-task-${Date.now()}`,
        tenantId: waterMainMeter.tenantId,
        propertyId: waterMainMeter.propertyId,
        meterId: waterMainMeter.id,
        businessDate: "2026-12-27",
        utilityType: "WATER",
        actualUnits: evalResult.actualUnits,
        expectedUnits: evalResult.expectedUnits,
        upperBoundUnits: evalResult.upperBoundUnits,
        excessUnits,
        estimatedLossMinor: excessUnits * 4500,
        currency: "TRY",
        status: "OPEN",
        assignedToUserId: null,
        fieldNote: null,
        photoUrl: null,
        verifiedByUserId: null,
        verifiedAt: null,
        createdAt: new Date(),
        version: 1
      };
      setAnomalyTasks((prev) => [newTask, ...prev]);
      notify(
        `Anomali tespit edildi (${actualUnits} m³ > üst sınır ${evalResult.upperBoundUnits} m³). Doğrulama görevi açıldı.`,
        "warning"
      );
    } else {
      notify(
        `Yüksek doluluk (${occupiedRooms} oda) normal karşılandı (${actualUnits} m³ <= üst sınır ${evalResult.upperBoundUnits} m³). Yanlış alarm üretilmedi.`,
        "success"
      );
    }
  };

  const handleAddManualReading = () => {
    const meter = scopedMeters.find((m) => m.id === manualMeterId);
    const raw = Number(manualRawIndex);
    if (!meter || !Number.isFinite(raw) || raw < 0) {
      notify("Geçerli bir sayaç ve endeks giriniz.", "error");
      return;
    }
    const prev = [...scopedReadings]
      .filter((r) => r.meterId === meter.id)
      .sort((a, b) => b.businessDate.localeCompare(a.businessDate))[0];

    const calc = calculateMeterConsumption({
      rawIndex: raw,
      previousIndex: prev?.rawIndex ?? null,
      multiplier: meter.multiplier,
      rolloverMaxValue: meter.rolloverMaxValue
    });

    const newReading: MeterReading = {
      id: `manual-${Date.now()}`,
      tenantId: meter.tenantId,
      propertyId: meter.propertyId,
      meterId: meter.id,
      businessDate: "2026-12-28",
      readingTimestampUtc: new Date(),
      rawIndex: raw,
      previousIndex: prev?.rawIndex ?? null,
      consumptionUnits: calc.consumptionUnits,
      source: "MANUAL",
      qualityFlag: calc.qualityFlag,
      isInterpolated: false,
      note: "Manuel sayaç girişi",
      createdByUserId: PHASE2_SEED.users[0]!.id
    };
    setReadings((prevList) => [...prevList, newReading]);
    notify(`${meter.code}: ${calc.consumptionUnits} ${meter.unit} kaydedildi.`, "success");
  };

  const handleCsvPreviewImport = () => {
    const parsed = parseEnergyCsv(csvText);
    if (parsed.errors.length > 0) {
      notify(
        `CSV hatası: Satır ${parsed.errors[0]!.rowNumber} - ${parsed.errors[0]!.message}`,
        "error"
      );
      return;
    }
    notify(`${parsed.validRows.length} CSV satırı doğrulandı ve içe aktarıldı.`, "success");
  };

  const selectedTask = scopedAnomalies.find((a) => a.id === selectedTaskId) ?? null;

  const handleVerifyTask = (resolution: "VERIFIED_LEAK" | "FALSE_ALARM") => {
    if (!selectedTask) return;
    if (!fieldNote.trim()) {
      notify("Saha notu zorunludur.", "error");
      return;
    }

    setAnomalyTasks((prev) =>
      prev.map((task) =>
        task.id === selectedTask.id
          ? {
              ...task,
              status: resolution,
              fieldNote: fieldNote.trim(),
              photoUrl: photoUrl.trim() || null,
              verifiedByUserId: PHASE2_SEED.users[0]!.id,
              verifiedAt: new Date(),
              version: task.version + 1
            }
          : task
      )
    );

    if (resolution === "VERIFIED_LEAK") {
      const savedAmountMinor = selectedTask.excessUnits * 4500;
      const newSaving: VerifiedSavingsRecord = {
        id: `sav-${Date.now()}`,
        tenantId: selectedTask.tenantId,
        propertyId: selectedTask.propertyId,
        sourceType: "LEAK_FIXED",
        sourceId: selectedTask.id,
        description: `Doğrulanan kaçak müdahalesi: ${fieldNote.trim()}`,
        savedUnits: selectedTask.excessUnits,
        unit: "m3",
        savedAmountMinor,
        currency: "TRY",
        verifiedDate: selectedTask.businessDate,
        verifiedByUserId: PHASE2_SEED.users[0]!.id
      };
      setVerifiedSavings((prev) => [newSaving, ...prev]);
    }

    notify(
      resolution === "VERIFIED_LEAK"
        ? "Kaçak doğrulandı ve TL tasarruf kaydına eklendi."
        : "Yanlış alarm olarak kapatıldı.",
      "success"
    );
    setSelectedTaskId(null);
    setFieldNote("");
  };

  const handleFloorClosureDecision = (id: string, decision: "APPROVED" | "REJECTED") => {
    const target = scopedClosures.find((c) => c.id === id);
    if (!target) return;
    if (decision === "APPROVED" && !target.canCloseSafely) {
      notify("Katta mevcut rezervasyon bulunduğu için kapatma onaylanamaz.", "error");
      return;
    }

    setFloorClosures((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status: decision,
              approvedByUserId: decision === "APPROVED" ? PHASE2_SEED.users[0]!.id : null,
              rejectionReason: decision === "REJECTED" ? "Operasyonel karar" : null,
              version: c.version + 1
            }
          : c
      )
    );

    if (decision === "APPROVED") {
      setVerifiedSavings((prev) => [
        {
          id: `sav-floor-${Date.now()}`,
          tenantId: target.tenantId,
          propertyId: target.propertyId,
          sourceType: "FLOOR_CLOSURE",
          sourceId: target.id,
          description: `${target.floorNumber}. Kat boş kapatma onaylandı`,
          savedUnits: 0,
          unit: "kWh",
          savedAmountMinor: target.estimatedTotalSavingsMinor,
          currency: target.currency,
          verifiedDate: target.businessDateStart,
          verifiedByUserId: PHASE2_SEED.users[0]!.id
        },
        ...prev
      ]);
      notify(`${target.floorNumber}. Kat kapatma onaylandı.`, "success");
    } else {
      notify(`${target.floorNumber}. Kat kapatma reddedildi.`, "info");
    }
  };

  const activeProperty = PHASE2_SEED.properties.find((p) => p.id === activePropertyId);

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <section
        className="module-header"
        style={{ background: "linear-gradient(135deg, #F97316, #2563EB)" }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <span aria-hidden="true" style={{ fontSize: "1.4rem" }}>
              ⚡
            </span>
            <h1 style={{ margin: 0, fontSize: "1.35rem" }}>{t.energy.title}</h1>
            <StatusBadge tone="info" label={activeProperty?.code ?? ""} />
            <StatusBadge
              tone="neutral"
              label={formatBusinessDate(PHASE3_DEMO_DATA.activeBusinessDate, locale)}
            />
          </div>
          <p style={{ margin: "0.35rem 0 0", opacity: 0.92, fontSize: "0.9rem" }}>
            {t.energy.subtitle}
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="ui-btn"
            style={{ background: "#0B1026", color: "#ffffff", minHeight: "44px" }}
            onClick={() => handleRunSimulator("WATER_LEAK")}
          >
            {t.energy.actions.simulateLeak}
          </button>
          <button
            type="button"
            className="ui-btn"
            style={{ background: "#ffffff", color: "#0B1026", minHeight: "44px" }}
            onClick={() => handleRunSimulator("HIGH_OCCUPANCY")}
          >
            {t.energy.actions.simulateHighOcc}
          </button>
        </div>
      </section>

      {!isAuthorized ? (
        <EmptyState title={t.states.unauthorizedTitle} description={t.states.unauthorizedDesc} />
      ) : hasError ? (
        <EmptyState title={t.states.errorTitle} description={t.states.errorTitle} />
      ) : isLoading ? (
        <Skeleton rows={4} />
      ) : (
        <>
          <div className="kpi-grid" style={{ marginTop: "1rem" }}>
            <KpiCard
              title={t.energy.kpis.monthlyCost}
              value={formatMoneyMinor(1_845_000, "TRY", locale)}
              delta="-6.4%"
              formula="Elektrik + Su + Doğalgaz günlük tüketim toplamı"
            />
            <KpiCard
              title={t.energy.kpis.openAnomalies}
              value={String(openAnomalyCount)}
              delta={openAnomalyCount > 0 ? "Aksiyon Gerekli" : "Normal"}
              formula="Baz çizgi üst güven sınırını aşan aktif görevler"
            />
            <KpiCard
              title={t.energy.kpis.submeterVariance}
              value={
                waterSubmeterRecon
                  ? `${waterSubmeterRecon.differenceUnits} m³ (${(waterSubmeterRecon.differenceBps / 100).toFixed(1)}%)`
                  : "0 m³"
              }
              delta={waterSubmeterRecon?.isSignificantLoss ? "Kayıp/Kaçak Şüphesi" : "Dengede"}
              formula="Ana Sayaç - Alt Sayaçlar Toplamı"
            />
            <KpiCard
              title={t.energy.kpis.verifiedSavings}
              value={formatMoneyMinor(totalSavedMinor, "TRY", locale)}
              delta="+%100 Doğrulandı"
              formula="Giderilen kaçaklar + kat kapatma + yük kaydırma"
            />
          </div>

          <section
            className="ui-card"
            aria-label="Bugün ilgilenmen gerekenler"
            style={{ marginTop: "1rem", borderLeft: "4px solid var(--color-energy)" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.75rem"
              }}
            >
              <div>
                <strong>Bugün ilgilenmen gerekenler</strong>
                <div
                  style={{
                    fontSize: "0.88rem",
                    color: "var(--text-secondary)",
                    marginTop: "0.2rem"
                  }}
                >
                  {openAnomalyCount} açık anomali doğrulama görevi,{" "}
                  {scopedClosures.filter((c) => c.status === "PROPOSED" && c.canCloseSafely).length}{" "}
                  onay bekleyen boş kat kapatma önerisi.
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  style={{ minHeight: "44px" }}
                  onClick={() => setActiveTab("anomalies")}
                >
                  Anomalileri İncele
                </button>
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  style={{ minHeight: "44px" }}
                  onClick={() => setActiveTab("savings")}
                >
                  Kat Kapatma Önerileri
                </button>
              </div>
            </div>
          </section>

          <div
            role="tablist"
            aria-label={t.energy.title}
            style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", flexWrap: "wrap" }}
          >
            {(["overview", "meters", "anomalies", "savings"] as const).map((tabKey) => (
              <button
                key={tabKey}
                role="tab"
                type="button"
                aria-selected={activeTab === tabKey}
                className={`ui-btn ${activeTab === tabKey ? "ui-btn-primary" : "ui-btn-secondary"}`}
                style={{ minHeight: "44px" }}
                onClick={() => setActiveTab(tabKey)}
              >
                {t.energy.tabs[tabKey]}
              </button>
            ))}
          </div>

          {scopedMeters.length === 0 ? (
            <div style={{ marginTop: "1rem" }}>
              <EmptyState title={t.energy.empty} description={t.states.empty} />
            </div>
          ) : (
            <div style={{ marginTop: "1rem" }}>
              {activeTab === "overview" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                    gap: "1rem"
                  }}
                >
                  <HeatmapChart
                    title="Kat / Bölge Enerji Tüketim Isı Haritası"
                    cells={heatmapCells}
                  />
                  <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                    <LineChart
                      title="Ana Su Sayacı Günlük Tüketim (m³)"
                      data={chartPoints}
                      unit=" m³"
                    />
                    {waterBaseline && (
                      <div className="ui-card">
                        <h2 style={{ fontSize: "1rem", margin: "0 0 0.5rem" }}>
                          Açıklanabilir Baz Çizgi Modeli (OLS)
                        </h2>
                        <p
                          className="tabular-nums"
                          style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-secondary)" }}
                        >
                          Baz Yük: <strong>{waterBaseline.intercept}</strong> m³ | Oda Başı Eğim:{" "}
                          <strong>+{waterBaseline.slopeOccupancy}</strong> m³/oda | Hava Eğimi:{" "}
                          <strong>+{waterBaseline.slopeDegreeDays}</strong> m³/DD | R²:{" "}
                          <strong>{waterBaseline.rSquared}</strong> | Standart Sapma:{" "}
                          <strong>{waterBaseline.residualStdDev}</strong> m³
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "meters" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                    gap: "1rem"
                  }}
                >
                  <div className="ui-card">
                    <h2 style={{ fontSize: "1rem", margin: "0 0 0.75rem" }}>
                      Sayaç ve Alt Sayaç Ağacı
                    </h2>
                    {meterTree.map((node) => (
                      <div
                        key={node.meter.id}
                        style={{
                          marginBottom: "0.75rem",
                          padding: "0.6rem",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "8px"
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center"
                          }}
                        >
                          <strong>
                            {node.meter.code} — {node.meter.name}
                          </strong>
                          <StatusBadge
                            tone="info"
                            label={`${node.meter.utilityType} (x${node.meter.multiplier})`}
                          />
                        </div>
                        {node.children.length > 0 && (
                          <ul style={{ margin: "0.45rem 0 0", paddingLeft: "1.2rem" }}>
                            {node.children.map((child) => (
                              <li
                                key={child.meter.id}
                                style={{ fontSize: "0.88rem", marginBottom: "0.2rem" }}
                              >
                                {child.meter.code} — {child.meter.name} ({child.meter.zoneName})
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                    <div className="ui-card">
                      <h2 style={{ fontSize: "1rem", margin: "0 0 0.75rem" }}>
                        Elle Sayaç Okuması Ekle
                      </h2>
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        <select
                          aria-label="Sayaç seçin"
                          className="ui-input"
                          value={manualMeterId}
                          onChange={(e) => setManualMeterId(e.target.value)}
                          style={{ minHeight: "44px", flex: "1 1 160px" }}
                        >
                          {scopedMeters.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.code} ({m.unit})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          aria-label="Ham sayaç endeksi"
                          className="ui-input tabular-nums"
                          value={manualRawIndex}
                          onChange={(e) => setManualRawIndex(e.target.value)}
                          style={{ minHeight: "44px", width: "130px" }}
                        />
                        <button
                          type="button"
                          className="ui-btn ui-btn-primary"
                          style={{ minHeight: "44px" }}
                          onClick={handleAddManualReading}
                        >
                          {t.energy.actions.addReading}
                        </button>
                      </div>
                    </div>

                    <div className="ui-card">
                      <h2 style={{ fontSize: "1rem", margin: "0 0 0.5rem" }}>
                        CSV Toplu Veri Girişi
                      </h2>
                      <textarea
                        aria-label="CSV sayaç okumaları"
                        className="ui-input"
                        rows={3}
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        style={{ width: "100%", fontFamily: "monospace", fontSize: "0.82rem" }}
                      />
                      <button
                        type="button"
                        className="ui-btn ui-btn-secondary"
                        style={{ minHeight: "44px", marginTop: "0.5rem" }}
                        onClick={handleCsvPreviewImport}
                      >
                        {t.energy.actions.importCsv}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "anomalies" && (
                <div className="ui-card" style={{ overflowX: "auto" }}>
                  <h2 style={{ fontSize: "1rem", margin: "0 0 0.75rem" }}>
                    Anomali Alarmları ve Doğrulama Görevleri
                  </h2>
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>Tarih</th>
                        <th>Tür</th>
                        <th>Gerçek / Beklenen (Üst Sınır)</th>
                        <th>Tahmini Kayıp</th>
                        <th>Durum</th>
                        <th>İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scopedAnomalies.map((task) => (
                        <tr key={task.id}>
                          <td className="tabular-nums">
                            {formatBusinessDate(task.businessDate, locale)}
                          </td>
                          <td>{task.utilityType}</td>
                          <td className="tabular-nums">
                            {task.actualUnits} / {task.expectedUnits} ({task.upperBoundUnits})
                          </td>
                          <td className="tabular-nums">
                            {formatMoneyMinor(task.estimatedLossMinor, task.currency, locale)}
                          </td>
                          <td>
                            <StatusBadge
                              tone={
                                task.status === "OPEN"
                                  ? "warning"
                                  : task.status === "VERIFIED_LEAK"
                                    ? "danger"
                                    : "success"
                              }
                              label={task.status}
                            />
                          </td>
                          <td>
                            {task.status === "OPEN" ? (
                              <button
                                type="button"
                                className="ui-btn ui-btn-primary"
                                style={{ minHeight: "44px" }}
                                onClick={() => setSelectedTaskId(task.id)}
                              >
                                {t.energy.actions.verifyTask}
                              </button>
                            ) : (
                              <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                                {task.fieldNote ?? "-"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "savings" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div className="ui-card" style={{ overflowX: "auto" }}>
                    <h2 style={{ fontSize: "1rem", margin: "0 0 0.75rem" }}>
                      Gece Tarifesine Yük Kaydırma Planları
                    </h2>
                    <table className="ui-table">
                      <thead>
                        <tr>
                          <th>Ekipman / Sistem</th>
                          <th>Tarife Geçişi</th>
                          <th>Günlük Yük</th>
                          <th>Aylık Tahmini Tasarruf</th>
                          <th>Durum</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scopedLoadShifts.map((plan) => (
                          <tr key={plan.id}>
                            <td>{plan.equipmentName}</td>
                            <td>
                              {plan.fromPeriod} → {plan.toPeriod}
                            </td>
                            <td className="tabular-nums">{plan.shiftableUnitsPerDay} kWh/gün</td>
                            <td className="tabular-nums">
                              {formatMoneyMinor(
                                plan.estimatedMonthlySavingsMinor,
                                plan.currency,
                                locale
                              )}
                            </td>
                            <td>
                              <StatusBadge tone="info" label={plan.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="ui-card" style={{ overflowX: "auto" }}>
                    <h2 style={{ fontSize: "1rem", margin: "0 0 0.75rem" }}>
                      Düşük Dolulukta Boş Kat Kapatma Önerileri
                    </h2>
                    <table className="ui-table">
                      <thead>
                        <tr>
                          <th>Kat</th>
                          <th>Tarih Aralığı</th>
                          <th>Kat Rezervasyonu</th>
                          <th>Tahmini Tasarruf</th>
                          <th>Durum</th>
                          <th>İşlem</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scopedClosures.map((rec) => (
                          <tr key={rec.id}>
                            <td className="tabular-nums">{rec.floorNumber}. Kat</td>
                            <td className="tabular-nums">
                              {rec.businessDateStart} — {rec.businessDateEnd}
                            </td>
                            <td className="tabular-nums">
                              {rec.existingReservationsOnFloor}{" "}
                              {rec.canCloseSafely ? "(Güvenli)" : "(Kapatılamaz)"}
                            </td>
                            <td className="tabular-nums">
                              {formatMoneyMinor(
                                rec.estimatedTotalSavingsMinor,
                                rec.currency,
                                locale
                              )}
                            </td>
                            <td>
                              <StatusBadge
                                tone={
                                  rec.status === "APPROVED"
                                    ? "success"
                                    : rec.status === "REJECTED"
                                      ? "danger"
                                      : "warning"
                                }
                                label={rec.status}
                              />
                            </td>
                            <td>
                              {rec.status === "PROPOSED" && (
                                <div style={{ display: "flex", gap: "0.4rem" }}>
                                  <button
                                    type="button"
                                    className="ui-btn ui-btn-primary"
                                    style={{ minHeight: "44px" }}
                                    disabled={!rec.canCloseSafely}
                                    onClick={() => handleFloorClosureDecision(rec.id, "APPROVED")}
                                  >
                                    {t.energy.actions.approveClosure}
                                  </button>
                                  <button
                                    type="button"
                                    className="ui-btn ui-btn-secondary"
                                    style={{ minHeight: "44px" }}
                                    onClick={() => handleFloorClosureDecision(rec.id, "REJECTED")}
                                  >
                                    {t.energy.actions.rejectClosure}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="ui-card" style={{ overflowX: "auto" }}>
                    <h2 style={{ fontSize: "1rem", margin: "0 0 0.75rem" }}>
                      Doğrulanan Tasarruf Defteri (TL)
                    </h2>
                    <table className="ui-table">
                      <thead>
                        <tr>
                          <th>Tarih</th>
                          <th>Kaynak</th>
                          <th>Açıklama</th>
                          <th>Tasarruf (TL)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scopedSavings.map((sav) => (
                          <tr key={sav.id}>
                            <td className="tabular-nums">
                              {formatBusinessDate(sav.verifiedDate, locale)}
                            </td>
                            <td>
                              <StatusBadge tone="success" label={sav.sourceType} />
                            </td>
                            <td>{sav.description}</td>
                            <td className="tabular-nums">
                              <strong>
                                {formatMoneyMinor(sav.savedAmountMinor, sav.currency, locale)}
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <SidePanel
        open={selectedTask !== null}
        title="Anomali Doğrulama Görevi"
        onClose={() => setSelectedTaskId(null)}
      >
        {selectedTask && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <div style={{ fontSize: "0.9rem" }}>
              <div>
                <strong>Tarih:</strong> {selectedTask.businessDate}
              </div>
              <div>
                <strong>Gerçek / Beklenen:</strong> {selectedTask.actualUnits} /{" "}
                {selectedTask.expectedUnits}
              </div>
              <div>
                <strong>Fazla Tüketim:</strong> +{selectedTask.excessUnits}
              </div>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
              <span>Saha Kontrol Notu *</span>
              <textarea
                className="ui-input"
                rows={3}
                value={fieldNote}
                onChange={(e) => setFieldNote(e.target.value)}
                placeholder="Örn: Kazan dairesi geri dönüş vanasında sızıntı tespit edildi."
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
              <span>Saha Fotoğrafı URL</span>
              <input
                type="text"
                className="ui-input"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                style={{ minHeight: "44px" }}
              />
            </label>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="ui-btn ui-btn-primary"
                style={{ minHeight: "44px", flex: 1 }}
                onClick={() => handleVerifyTask("VERIFIED_LEAK")}
              >
                {t.energy.actions.markLeak}
              </button>
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                style={{ minHeight: "44px", flex: 1 }}
                onClick={() => handleVerifyTask("FALSE_ALARM")}
              >
                {t.energy.actions.markFalseAlarm}
              </button>
            </div>
          </div>
        )}
      </SidePanel>
    </AppShell>
  );
}
