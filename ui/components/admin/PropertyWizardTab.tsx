"use client";

import { useState } from "react";
import { previewCsvImport } from "@/domain/admin/csv-import";
import type { CsvImportKind, CsvImportPreview, PropertyWizardConfig } from "@/domain/admin/types";
import { PHASE4_DEMO_DATA } from "@/data/seed";
import { formatMoney } from "@/ui/i18n/format";
import { DataTable, StatusBadge, useToast, type TableColumn } from "@/ui/components/kit";
import { getMessages, type Locale } from "@/ui/i18n/messages";

interface PropertyWizardTabProps {
  readonly configs: readonly PropertyWizardConfig[];
  readonly activePropertyId: string;
  readonly locale: Locale;
  readonly onSaveWizard: (config: PropertyWizardConfig) => void;
  readonly onCloneProperty: (sourcePropertyId: string, newCode: string, newName: string) => void;
  readonly onCommitCsv: (kind: CsvImportKind, csvText: string) => void;
}

export function PropertyWizardTab({
  configs,
  activePropertyId,
  locale,
  onSaveWizard,
  onCloneProperty,
  onCommitCsv
}: PropertyWizardTabProps) {
  const t = getMessages(locale).admin;
  const { notify } = useToast();

  const currentConfig = configs.find((c) => c.propertyId === activePropertyId) ?? configs[0]!;
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [draft, setDraft] = useState<PropertyWizardConfig>(currentConfig);

  const [cloneCode, setCloneCode] = useState("");
  const [cloneName, setCloneName] = useState("");

  const [csvKind, setCsvKind] = useState<CsvImportKind>("ROOM");
  const [csvText, setCsvText] = useState<string>(PHASE4_DEMO_DATA.sampleCsv.ROOM);
  const [csvPreview, setCsvPreview] = useState<CsvImportPreview | null>(() =>
    previewCsvImport("ROOM", PHASE4_DEMO_DATA.sampleCsv.ROOM)
  );

  const summaryCols: TableColumn<PropertyWizardConfig>[] = [
    { key: "code", header: "Kod", render: (r) => <code>{r.propertyCode}</code> },
    { key: "name", header: "Tesis Adı", render: (r) => <strong>{r.propertyName}</strong> },
    {
      key: "types",
      header: "Oda Tipi",
      numeric: true,
      render: (r) => <span className="tabular-nums">{r.roomTypes.length}</span>
    },
    {
      key: "rooms",
      header: "Oda",
      numeric: true,
      render: (r) => <span className="tabular-nums">{r.rooms.length}</span>
    },
    {
      key: "depts",
      header: "Departman",
      numeric: true,
      render: (r) => <span className="tabular-nums">{r.departments.length}</span>
    },
    {
      key: "tz",
      header: "Saat Dilimi / Para",
      render: (r) => `${r.policies.timeZone} · ${r.policies.currency}`
    }
  ];

  return (
    <section aria-label={t.tabs.wizard} style={{ display: "grid", gap: "1.5rem" }}>
      {/* 1. Tesis Ayarları Sihirbazı (5 Adım) */}
      <div className="ui-card" style={{ padding: "1.25rem" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.5rem",
            marginBottom: "1rem"
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: "1.1rem" }}>
              Tesis Ayarları Sihirbazı — {draft.propertyName}
            </h2>
            <p
              style={{
                margin: "0.2rem 0 0 0",
                fontSize: "0.85rem",
                color: "var(--text-secondary)"
              }}
            >
              Kabul hedefi: Yeni bir otel arayüzden 30 dakikada kurulur.
            </p>
          </div>
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={() => {
              onSaveWizard(draft);
              notify("Tesis kurulum sihirbazı kaydedildi.", "success");
            }}
          >
            Sihirbazı Kaydet
          </button>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
          {[
            { id: 1 as const, label: "1. Oda Tipleri" },
            { id: 2 as const, label: "2. Odalar" },
            { id: 3 as const, label: "3. Departmanlar" },
            { id: 4 as const, label: "4. Vergiler" },
            { id: 5 as const, label: "5. Politikalar" }
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              className={`ui-btn ${step === s.id ? "ui-btn-primary" : ""}`}
              onClick={() => setStep(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {step === 1 && (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Kod</th>
                  <th>Oda Tipi</th>
                  <th>Kapasite</th>
                  <th>Baz Fiyat</th>
                </tr>
              </thead>
              <tbody>
                {draft.roomTypes.map((rt) => (
                  <tr key={rt.code}>
                    <td>
                      <code>{rt.code}</code>
                    </td>
                    <td>{rt.name}</td>
                    <td className="tabular-nums">
                      {rt.baseCapacity}–{rt.maxCapacity} kişi
                    </td>
                    <td className="tabular-nums">
                      {formatMoney(
                        { amountMinor: rt.baseRateMinor, currency: rt.currency },
                        locale
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {draft.rooms.map((rm) => (
              <div key={rm.roomNumber} className="ui-card" style={{ padding: "0.625rem 0.875rem" }}>
                <strong>Oda {rm.roomNumber}</strong> · {rm.roomTypeCode} · Kat {rm.floor}
              </div>
            ))}
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {draft.departments.map((d) => (
              <StatusBadge key={d.code} tone="info" label={`${d.code}: ${d.name}`} />
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Vergi Kodu</th>
                  <th>Açıklama</th>
                  <th>Oran (bps)</th>
                  <th>Geçerlilik Tarihi</th>
                </tr>
              </thead>
              <tbody>
                {draft.taxes.map((tx) => (
                  <tr key={tx.code}>
                    <td>
                      <code>{tx.code}</code>
                    </td>
                    <td>{tx.name}</td>
                    <td className="tabular-nums">
                      {tx.rateBps} bps (%{(tx.rateBps / 100).toFixed(2)})
                    </td>
                    <td className="tabular-nums">{tx.effectiveFrom}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {step === 5 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "0.75rem"
            }}
          >
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>Check-in Saati</span>
              <input
                className="ui-input"
                value={draft.policies.checkInTime}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policies: { ...draft.policies, checkInTime: e.target.value }
                  })
                }
              />
            </label>
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>Check-out Saati</span>
              <input
                className="ui-input"
                value={draft.policies.checkOutTime}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policies: { ...draft.policies, checkOutTime: e.target.value }
                  })
                }
              />
            </label>
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>Ücretsiz İptal (Saat)</span>
              <input
                type="number"
                className="ui-input"
                value={draft.policies.freeCancellationHours}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policies: { ...draft.policies, freeCancellationHours: Number(e.target.value) }
                  })
                }
              />
            </label>
          </div>
        )}
      </div>

      {/* 2. Çoklu Tesis Özeti ve Şablon Kopyalama */}
      <div className="ui-card" style={{ padding: "1.25rem" }}>
        <h2 style={{ margin: "0 0 0.75rem 0", fontSize: "1.1rem" }}>
          Çoklu Tesis Özeti &amp; {t.cloneTemplate}
        </h2>
        <DataTable
          rows={configs}
          columns={summaryCols}
          getRowId={(r) => r.propertyId}
          locale={locale}
        />
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "1rem" }}>
          <input
            className="ui-input"
            placeholder="Yeni Tesis Kodu (örn. IZM-CES)"
            value={cloneCode}
            onChange={(e) => setCloneCode(e.target.value)}
          />
          <input
            className="ui-input"
            placeholder="Yeni Tesis Adı (örn. Anadolu Çeşme)"
            value={cloneName}
            onChange={(e) => setCloneName(e.target.value)}
          />
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={() => {
              if (!cloneCode.trim() || !cloneName.trim()) {
                notify("Tesis kodu ve adı girin.", "error");
                return;
              }
              onCloneProperty(currentConfig.propertyId, cloneCode, cloneName);
              setCloneCode("");
              setCloneName("");
              notify("Yeni tesis şablondan kopyalandı.", "success");
            }}
          >
            {t.cloneTemplate}
          </button>
        </div>
      </div>

      {/* 3. CSV İçe Aktarma (Hata Önizlemeli) */}
      <div className="ui-card" style={{ padding: "1.25rem" }}>
        <h2 style={{ margin: "0 0 0.75rem 0", fontSize: "1.1rem" }}>{t.csvImportTitle}</h2>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
          {(["ROOM", "PRODUCT", "ACCOUNT"] as const).map((k) => (
            <button
              key={k}
              type="button"
              className={`ui-btn ${csvKind === k ? "ui-btn-primary" : ""}`}
              onClick={() => {
                setCsvKind(k);
                const sample = PHASE4_DEMO_DATA.sampleCsv[k];
                setCsvText(sample);
                setCsvPreview(previewCsvImport(k, sample));
              }}
            >
              {k === "ROOM" ? "Oda" : k === "PRODUCT" ? "Ürün" : "Cari"}
            </button>
          ))}
        </div>

        <textarea
          className="ui-input"
          rows={5}
          style={{ width: "100%", fontFamily: "monospace", marginBottom: "0.75rem" }}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          aria-label="CSV İçeriği"
        />

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
          <button
            type="button"
            className="ui-btn"
            onClick={() => setCsvPreview(previewCsvImport(csvKind, csvText))}
          >
            {t.validateCsv}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            disabled={!csvPreview || csvPreview.errorCount > 0 || csvPreview.validCount === 0}
            onClick={() => {
              onCommitCsv(csvKind, csvText);
              notify(`${csvPreview?.validCount ?? 0} satır içe aktarıldı.`, "success");
            }}
          >
            {t.commitCsv}
          </button>
        </div>

        {csvPreview && (
          <div>
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <StatusBadge tone="success" label={`Geçerli: ${csvPreview.validCount}`} />
              <StatusBadge
                tone={csvPreview.errorCount > 0 ? "danger" : "neutral"}
                label={`Hatalı: ${csvPreview.errorCount}`}
              />
            </div>
            {csvPreview.rows.some((r) => !r.isValid) && (
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Satır</th>
                      <th>Hata Mesajı</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvPreview.rows
                      .filter((r) => !r.isValid)
                      .map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="tabular-nums">#{r.rowNumber}</td>
                          <td style={{ color: "var(--color-energy-dark)" }}>
                            {r.errors.join("; ")}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
