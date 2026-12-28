"use client";

import { useState } from "react";
import { PHASE3_DEMO_DATA, type DemoReservationRow } from "@/data/seed";
import { createMoney } from "@/domain/shared/money";
import { formatCurrencyForLocale } from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";
import { useTheme } from "@/ui/components/ThemeProvider";
import {
  DataTable,
  KpiCard,
  ReasonDialog,
  SidePanel,
  StatusBadge,
  Timeline,
  useToast,
  type TableColumn
} from "@/ui/components/kit";
import { BarChart, HeatmapChart, LineChart, WaterfallChart } from "@/ui/components/charts/Charts";

export type HomeRoleView = "FRONT_DESK" | "POS_CASHIER" | "ACCOUNTANT" | "PROPERTY_MANAGER";

export function RoleHome() {
  const { locale } = useTheme();
  const { notify } = useToast();
  const t = getMessages(locale);

  const [role, setRole] = useState<HomeRoleView>("PROPERTY_MANAGER");
  const [selectedRes, setSelectedRes] = useState<DemoReservationRow | null>(null);
  const [reasonOpen, setReasonOpen] = useState(false);

  const columns: readonly TableColumn<DemoReservationRow>[] = [
    {
      key: "code",
      header: "Kod",
      sortValue: (r) => r.code,
      render: (r) => <strong>{r.code}</strong>
    },
    { key: "guest", header: "Misafir", sortValue: (r) => r.guestName, render: (r) => r.guestName },
    { key: "room", header: "Oda", sortValue: (r) => r.roomNumber, render: (r) => r.roomNumber },
    {
      key: "balance",
      header: "Bakiye",
      numeric: true,
      sortValue: (r) => r.balanceMinor,
      render: (r) => formatCurrencyForLocale(createMoney(r.balanceMinor, r.currency), locale)
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => {
        const tone =
          r.status === "CHECKED_IN"
            ? "success"
            : r.status === "VIP"
              ? "info"
              : r.status === "BALANCE_DUE"
                ? "danger"
                : "warning";
        return <StatusBadge tone={tone} label={r.status} />;
      }
    }
  ];

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      {/* Modül Başlığı */}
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
          <h1 style={{ margin: "0 0 0.25rem 0", fontSize: "1.35rem" }}>{t.appTitle}</h1>
          <p style={{ margin: 0, opacity: 0.92, fontSize: "0.9rem" }}>
            {t.roles[role]} — {t.components.todayAttention}
          </p>
        </div>

        <div
          style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}
          role="tablist"
          aria-label="Rol Yerleşimi"
        >
          {(["FRONT_DESK", "POS_CASHIER", "ACCOUNTANT", "PROPERTY_MANAGER"] as const).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={role === r}
              className="ui-btn"
              style={{
                backgroundColor: role === r ? "#0b1026" : "rgba(255,255,255,0.92)",
                color: role === r ? "#ffffff" : "#0b1026",
                borderColor: "transparent"
              }}
              onClick={() => setRole(r)}
            >
              {t.roles[r]}
            </button>
          ))}
        </div>
      </section>

      {/* Rol Bazlı KPI Satırı */}
      {role === "FRONT_DESK" && (
        <section className="ui-grid-kpi" aria-label="Resepsiyon KPI">
          <KpiCard
            title="Doluluk (OCC)"
            value="%83.3"
            delta="+4.2%"
            deltaDirection="up"
            sparkline={[72, 75, 79, 81, 83.3]}
            formula="50 Dolu / 60 Satılabilir Oda"
            featured
            locale={locale}
          />
          <KpiCard
            title="Bugün Giriş"
            value="14"
            delta="3 VIP"
            deltaDirection="up"
            locale={locale}
          />
          <KpiCard
            title="Bugün Çıkış"
            value="11"
            delta="2 Bakiye"
            deltaDirection="down"
            locale={locale}
          />
          <KpiCard
            title="Temiz / Hazır Oda"
            value="44 / 60"
            delta="6 Kirli"
            deltaDirection="flat"
            locale={locale}
          />
        </section>
      )}

      {role === "POS_CASHIER" && (
        <section className="ui-grid-kpi" aria-label="Mutfak ve POS KPI">
          <KpiCard
            title="Açık Adisyon"
            value="18"
            delta="+5 Masa"
            deltaDirection="up"
            sparkline={[9, 12, 14, 15, 18]}
            featured
            locale={locale}
          />
          <KpiCard
            title="Günlük F&B Ciro"
            value={formatCurrencyForLocale(createMoney(4820000, "TRY"), locale)}
            locale={locale}
          />
          <KpiCard
            title="Teorik–Fiili Sapma"
            value="%1.8"
            delta="Eşik %2.5"
            deltaDirection="up"
            locale={locale}
          />
          <KpiCard
            title="Bekleyen Mutfak Fişi"
            value="7"
            delta="Ort. 11 dk"
            deltaDirection="flat"
            locale={locale}
          />
        </section>
      )}

      {role === "ACCOUNTANT" && (
        <section className="ui-grid-kpi" aria-label="Muhasebe KPI">
          <KpiCard
            title="Günlük Toplam Ciro"
            value={formatCurrencyForLocale(createMoney(21450000, "TRY"), locale)}
            delta="+8.1%"
            deltaDirection="up"
            featured
            locale={locale}
          />
          <KpiCard
            title="Açık Folio Bakiyesi"
            value={formatCurrencyForLocale(createMoney(610000, "TRY"), locale)}
            locale={locale}
          />
          <KpiCard
            title="Mutabakat Durumu"
            value="3 / 3"
            delta="Tamam"
            deltaDirection="up"
            locale={locale}
          />
          <KpiCard
            title="Gece Denetimi"
            value="Hazır"
            delta="00:00 bekleniyor"
            deltaDirection="flat"
            locale={locale}
          />
        </section>
      )}

      {role === "PROPERTY_MANAGER" && (
        <section className="ui-grid-kpi" aria-label="Yönetici KPI">
          <KpiCard
            title="RevPAR"
            value={formatCurrencyForLocale(createMoney(318500, "TRY"), locale)}
            delta="+6.4%"
            deltaDirection="up"
            sparkline={[275, 290, 302, 310, 318.5]}
            formula="Oda Geliri / Satılabilir Oda"
            featured
            locale={locale}
          />
          <KpiCard
            title="ADR"
            value={formatCurrencyForLocale(createMoney(382200, "TRY"), locale)}
            delta="+2.1%"
            deltaDirection="up"
            formula="Oda Geliri / Satılan Oda"
            locale={locale}
          />
          <KpiCard
            title="Doluluk (OCC)"
            value="%83.3"
            delta="+4.2%"
            deltaDirection="up"
            locale={locale}
          />
          <KpiCard
            title="F&B Maliyet Oranı"
            value="%28.4"
            delta="-0.9%"
            deltaDirection="up"
            locale={locale}
          />
        </section>
      )}

      {/* Rol Bazlı Ana Çalışma Alanı */}
      <div className="ui-grid-2">
        <section className="ui-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "0.75rem",
              gap: "0.5rem"
            }}
          >
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Aktif Operasyon Listesi</h2>
            <button
              type="button"
              className="ui-btn ui-btn-energy"
              onClick={() => setReasonOpen(true)}
            >
              Gerekçeli İşlem Testi
            </button>
          </div>
          <DataTable
            rows={PHASE3_DEMO_DATA.reservations}
            columns={columns}
            getRowId={(r) => r.id}
            onRowClick={(r) => setSelectedRes(r)}
            locale={locale}
          />
        </section>

        {role === "POS_CASHIER" && (
          <WaterfallChart
            title="F&B Teorik–Fiili Maliyet Köprüsü (x1000 TRY)"
            steps={[
              { label: "Teorik", delta: 140, isTotal: true },
              { label: "Fire", delta: 8 },
              { label: "Porsiyon", delta: 5 },
              { label: "Sayım", delta: -3 },
              { label: "Fiili", delta: 150, isTotal: true }
            ]}
          />
        )}

        {role === "ACCOUNTANT" && (
          <BarChart
            title="Departman Ciro Dağılımı (x1000 TRY)"
            data={[
              { label: "Oda", value: 162 },
              { label: "F&B", value: 48 },
              { label: "Spa", value: 19 },
              { label: "Diğer", value: 11 }
            ]}
          />
        )}

        {(role === "FRONT_DESK" || role === "PROPERTY_MANAGER") && (
          <LineChart
            title="Haftalık Doluluk Trendi (%)"
            unit="%"
            data={[
              { label: "Pzt", value: 74 },
              { label: "Sal", value: 78 },
              { label: "Çar", value: 81 },
              { label: "Per", value: 85 },
              { label: "Cum", value: 89 },
              { label: "Cmt", value: 92 },
              { label: "Paz", value: 83 }
            ]}
          />
        )}
      </div>

      {role === "PROPERTY_MANAGER" && (
        <div className="ui-grid-2">
          <HeatmapChart
            title="Kat / Bölge Enerji Tüketim İndeksi (kWh)"
            cells={[
              { row: "Kat 1", col: "08:00", value: 42 },
              { row: "Kat 1", col: "14:00", value: 68 },
              { row: "Kat 1", col: "20:00", value: 91 },
              { row: "Kat 2", col: "08:00", value: 38 },
              { row: "Kat 2", col: "14:00", value: 55 },
              { row: "Kat 2", col: "20:00", value: 82 }
            ]}
          />
          <section className="ui-card">
            <h2 style={{ margin: "0 0 0.75rem 0", fontSize: "1.05rem" }}>Son Denetim İzi</h2>
            <Timeline
              items={[
                {
                  id: "t1",
                  timestamp: "15:20",
                  actor: "Ayşe Demir",
                  action: "Fiyat Eşitleme Onayı",
                  detail: "Oda 304 • Gerekçe: VIP kurumsal sözleşme",
                  tone: "info"
                },
                {
                  id: "t2",
                  timestamp: "14:45",
                  actor: "Mehmet Kaya",
                  action: "Check-in Tamamlandı",
                  detail: "RES-2026-1042 • Oda 304",
                  tone: "success"
                }
              ]}
            />
          </section>
        </div>
      )}

      <SidePanel
        open={selectedRes !== null}
        title={selectedRes ? `${selectedRes.code} — ${selectedRes.guestName}` : ""}
        subtitle={
          selectedRes ? `Oda ${selectedRes.roomNumber} • ${selectedRes.nights} gece` : undefined
        }
        onClose={() => setSelectedRes(null)}
        locale={locale}
      >
        {selectedRes && (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <StatusBadge tone="info" label={selectedRes.status} />
            <p className="tabular-nums" style={{ margin: 0 }}>
              Bakiye:{" "}
              <strong>
                {formatCurrencyForLocale(
                  createMoney(selectedRes.balanceMinor, selectedRes.currency),
                  locale
                )}
              </strong>
            </p>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={() => {
                notify(`${selectedRes.code} işlemi kaydedildi`, "success");
                setSelectedRes(null);
              }}
            >
              Folio İşlemi Yap
            </button>
          </div>
        )}
      </SidePanel>

      <ReasonDialog
        open={reasonOpen}
        title="Kritik İşlem Gerekçesi"
        description="Bu işlem audit_logs tablosuna SHA-256 zinciri ile yazılır."
        onCancel={() => setReasonOpen(false)}
        onSubmit={(reason) => {
          setReasonOpen(false);
          notify(`Denetim izine kaydedildi: ${reason.slice(0, 28)}...`, "success");
        }}
        locale={locale}
      />
    </div>
  );
}
