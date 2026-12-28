"use client";

import { useMemo, useState } from "react";
import { PHASE3_DEMO_DATA, type DemoReservationRow } from "@/data/seed";
import { createMoney } from "@/domain/shared/money";
import { formatCurrencyForLocale } from "@/ui/i18n/format";
import { useTheme } from "@/ui/components/ThemeProvider";
import { AppShell } from "@/ui/components/shell/AppShell";
import { StateView } from "@/ui/components/StateView";
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterBar,
  KpiCard,
  ReasonDialog,
  SidePanel,
  Skeleton,
  StatusBadge,
  Timeline,
  useToast,
  type TableColumn
} from "@/ui/components/kit";
import { BarChart, HeatmapChart, LineChart, WaterfallChart } from "@/ui/components/charts/Charts";

export default function UiKitPage() {
  const { locale } = useTheme();
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PHASE3_DEMO_DATA.reservations.filter((r) => {
      const matchesSearch =
        !q ||
        r.guestName.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.roomNumber.includes(q);
      const matchesStatus = !statusFilter || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter]);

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
      render: (r) => (
        <StatusBadge tone={r.status === "BALANCE_DUE" ? "danger" : "success"} label={r.status} />
      )
    }
  ];

  return (
    <AppShell>
      <div style={{ display: "grid", gap: "1.5rem" }}>
        <section
          className="ui-card"
          style={{
            background: "var(--gradient-signature)",
            color: "#ffffff",
            borderColor: "transparent"
          }}
        >
          <h1 style={{ margin: "0 0 0.35rem 0", fontSize: "1.5rem" }}>
            OtelOS UI Kit Vitrini (/ui-kit)
          </h1>
          <p style={{ margin: 0, opacity: 0.92 }}>
            Faz 3 tasarım sistemi: renk tokenları, açık/koyu tema, 11 çekirdek bileşen, 4 grafik
            tipi ve WCAG 2.2 AA erişilebilirlik.
          </p>
        </section>

        {/* 1. Renk Tokenları & Durum Rozetleri */}
        <section className="ui-card">
          <h2 style={{ fontSize: "1.1rem", marginBottom: "0.75rem" }}>
            1. Tasarım Renkleri ve Durum Rozetleri
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.625rem", marginBottom: "1rem" }}>
            <StatusBadge tone="success" label="Temiz / Onaylı" />
            <StatusBadge tone="warning" label="Bakım Bekliyor" />
            <StatusBadge tone="danger" label="Bakiye Açık / Hata" />
            <StatusBadge tone="info" label="VIP / Bilgi" />
            <StatusBadge tone="neutral" label="Taslak" />
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.625rem" }}>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={() => setPanelOpen(true)}
            >
              Yan Paneli Aç
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-energy"
              onClick={() => setConfirmOpen(true)}
            >
              Onay Penceresi
            </button>
            <button type="button" className="ui-btn" onClick={() => setReasonOpen(true)}>
              Gerekçe Penceresi
            </button>
            <button
              type="button"
              className="ui-btn"
              onClick={() => notify("Örnek bildirim tetiklendi", "success")}
            >
              Bildirim Göster
            </button>
            <button type="button" className="ui-btn" onClick={() => setShowSkeleton((s) => !s)}>
              İskelet Yükleyici: {showSkeleton ? "Açık" : "Kapalı"}
            </button>
          </div>
        </section>

        {/* 2. KPI Kartları */}
        <section>
          <h2 style={{ fontSize: "1.1rem", marginBottom: "0.75rem" }}>2. KPI Kartları</h2>
          <div className="ui-grid-kpi">
            <KpiCard
              title="RevPAR"
              value={formatCurrencyForLocale(createMoney(318500, "TRY"), locale)}
              delta="+6.4%"
              deltaDirection="up"
              sparkline={[270, 285, 295, 310, 318.5]}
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
              title="F&B Maliyet"
              value="%28.4"
              delta="-0.9%"
              deltaDirection="down"
              locale={locale}
            />
          </div>
        </section>

        {/* 3. Filtre Çubuğu & Veri Tablosu */}
        <section className="ui-card">
          <h2 style={{ fontSize: "1.1rem", marginBottom: "0.75rem" }}>
            3. Filtre Çubuğu ve Veri Tablosu
          </h2>
          <FilterBar
            search={search}
            onSearchChange={setSearch}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            statusOptions={[
              { value: "", label: "Tüm Durumlar" },
              { value: "CHECKED_IN", label: "CHECKED_IN" },
              { value: "VIP", label: "VIP" },
              { value: "BALANCE_DUE", label: "BALANCE_DUE" },
              { value: "ARRIVING", label: "ARRIVING" }
            ]}
            savedViews={[{ value: "vip", label: "VIP Misafirler" }]}
            onSelectView={(v) => {
              if (v === "vip") setStatusFilter("VIP");
            }}
            onClear={() => {
              setSearch("");
              setStatusFilter("");
            }}
            onExport={() => notify("CSV dışa aktarma hazırlandı", "info")}
            locale={locale}
          />
          <DataTable
            rows={filteredRows}
            columns={columns}
            getRowId={(r) => r.id}
            loading={showSkeleton}
            pageSize={3}
            locale={locale}
          />
        </section>

        {/* 4. Grafik Teması (4 Tip) */}
        <section>
          <h2 style={{ fontSize: "1.1rem", marginBottom: "0.75rem" }}>
            4. Grafik Teması (Çizgi, Sütun, Şelale, Isı Haritası)
          </h2>
          <div className="ui-grid-2">
            <LineChart
              title="Çizgi Grafik — Doluluk (%)"
              unit="%"
              data={[
                { label: "Pzt", value: 74 },
                { label: "Sal", value: 79 },
                { label: "Çar", value: 84 },
                { label: "Per", value: 88 }
              ]}
            />
            <BarChart
              title="Sütun Grafik — Kanal Geliri (x1000)"
              data={[
                { label: "Direkt", value: 92 },
                { label: "Booking", value: 64 },
                { label: "Expedia", value: 38 },
                { label: "Kurumsal", value: 51 }
              ]}
            />
            <WaterfallChart
              title="Şelale Grafik — Ciro → Net Kâr Köprüsü"
              steps={[
                { label: "Brüt Ciro", delta: 240, isTotal: true },
                { label: "F&B Mal.", delta: -48 },
                { label: "Personel", delta: -62 },
                { label: "Enerji", delta: -24 },
                { label: "GOP", delta: 106, isTotal: true }
              ]}
            />
            <HeatmapChart
              title="Isı Haritası — RMS Oda Fiyatları (EUR)"
              cells={[
                { row: "Standard", col: "Cum", value: 110 },
                { row: "Standard", col: "Cmt", value: 145 },
                { row: "Deluxe", col: "Cum", value: 165 },
                { row: "Deluxe", col: "Cmt", value: 210 }
              ]}
            />
          </div>
        </section>

        {/* 5. Zaman Çizelgesi, Boş Durum, İskelet & Durum Ekranları */}
        <section className="ui-grid-2">
          <div className="ui-card">
            <h2 style={{ fontSize: "1.1rem", marginBottom: "0.75rem" }}>5. Zaman Çizelgesi</h2>
            <Timeline
              items={[
                {
                  id: "1",
                  timestamp: "15:10",
                  actor: "Ayşe Demir",
                  action: "Tesis Ayarı Güncellendi",
                  detail: "KDV oranı %10 doğrulandı",
                  tone: "info"
                },
                {
                  id: "2",
                  timestamp: "14:30",
                  actor: "Mehmet Kaya",
                  action: "Folio Ödemesi",
                  detail: "4.250,00 TRY tahsil edildi",
                  tone: "success"
                }
              ]}
            />
          </div>

          <div style={{ display: "grid", gap: "1rem" }}>
            <EmptyState
              title="Örnek Boş Durum"
              description="Filtrelere uygun kayıt bulunamadığında gösterilir."
            />
            <Skeleton variant="card" />
            <StateView status="unauthorized" locale={locale} />
          </div>
        </section>
      </div>

      <SidePanel
        open={panelOpen}
        title="Örnek Sağ Detay Paneli"
        onClose={() => setPanelOpen(false)}
        locale={locale}
      >
        <p>Sayfa değiştirmeden rezervasyon veya folio işlemini buradan tamamlayabilirsiniz.</p>
      </SidePanel>

      <ConfirmDialog
        open={confirmOpen}
        title="İşlemi Onayla"
        description="Seçili rezervasyon için check-in işlemini başlatmak istiyor musunuz?"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          notify("İşlem onaylandı", "success");
        }}
        locale={locale}
      />

      <ReasonDialog
        open={reasonOpen}
        title="Gerekçeli İşlem"
        description="İndirim veya fiyat geçersiz kılma için denetim izi gerekçesi zorunludur."
        onCancel={() => setReasonOpen(false)}
        onSubmit={(reason) => {
          setReasonOpen(false);
          notify(`Gerekçe kaydedildi (${reason.length} karakter)`, "info");
        }}
        locale={locale}
      />
    </AppShell>
  );
}
