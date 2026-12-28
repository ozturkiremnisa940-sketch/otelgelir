"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE3_DEMO_DATA, PHASE5_DEMO_DATA, PHASE7_DEMO_DATA } from "@/data/seed";
import {
  computeFolioBalances,
  computePosLineAmounts,
  computeShiftCashVariance
} from "@/domain/pos/pos-rules";
import type {
  FolioEntry,
  FolioWindow,
  KitchenTicket,
  OfflinePosQueueItem,
  OutletType,
  PaymentMethod
} from "@/domain/pos/types";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { getMessages } from "@/ui/i18n/messages";
import { formatMoneyMinor } from "@/ui/i18n/format";
import { KpiCard } from "@/ui/components/kit/KpiCard";
import { StatusBadge } from "@/ui/components/kit/StatusBadge";
import { EmptyState } from "@/ui/components/kit/EmptyState";
import { Skeleton } from "@/ui/components/kit/Skeleton";
import { ReasonDialog } from "@/ui/components/kit/ReasonDialog";
import { useToast } from "@/ui/components/kit/Toast";

type PosTab = "terminal" | "kitchen" | "folio" | "shift";

interface CartLine {
  readonly id: string;
  readonly menuItemId: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPriceMinor: number;
  readonly taxRateBps: number;
  readonly sendToKitchen: boolean;
}

const OUTLET_BADGE: Record<OutletType, string> = {
  RESTAURANT: "Restoran",
  BAR: "Bar",
  MINIBAR: "Minibar",
  TRANSFER: "Transfer",
  SPA: "Spa",
  EXTRA_SERVICE: "Ekstra"
};

export default function PosPage() {
  const { locale } = useTheme();
  const t = getMessages(locale);
  const { notify } = useToast();

  const [activePropertyId, setActivePropertyId] = useState(PHASE2_SEED.properties[0]!.id);
  const [activeTab, setActiveTab] = useState<PosTab>("terminal");
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isAuthorized] = useState(true);

  const [selectedOutletId, setSelectedOutletId] = useState(PHASE7_DEMO_DATA.outlets[0]!.id);
  const [selectedTableId, setSelectedTableId] = useState<string>(PHASE7_DEMO_DATA.tables[0]!.id);
  const [cart, setCart] = useState<CartLine[]>([
    {
      id: "cart-init-1",
      menuItemId: PHASE7_DEMO_DATA.menuItems[0]!.id,
      name: PHASE7_DEMO_DATA.menuItems[0]!.name,
      quantity: 1,
      unitPriceMinor: PHASE7_DEMO_DATA.menuItems[0]!.priceMinor,
      taxRateBps: 1000,
      sendToKitchen: true
    }
  ]);

  const [discountMinor, setDiscountMinor] = useState(0);
  const [discountReason, setDiscountReason] = useState("");
  const [discountDialogOpen, setDiscountDialogOpen] = useState(false);
  const [selectedRoomResId, setSelectedRoomResId] = useState(
    PHASE5_DEMO_DATA.reservations[0]?.id ?? ""
  );

  // Mutfak ekranı state
  const [kitchenTickets, setKitchenTickets] = useState<KitchenTicket[]>([
    {
      id: "kt-demo-1",
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: PHASE2_SEED.properties[0]!.id,
      outletId: PHASE7_DEMO_DATA.outlets[0]!.id,
      orderId: "ord-demo-1",
      tableNumber: "M-01",
      items: [{ orderItemId: "oi-1", name: "Izgara Levrek", quantity: 2 }],
      status: "NEW",
      createdAt: "2026-12-27T12:15:00Z",
      updatedAt: "2026-12-27T12:15:00Z"
    }
  ]);

  // Dijital Folio çoklu pencere & append-only hareketler
  const folioWindows: FolioWindow[] = [
    {
      id: "win-guest",
      folioId: "folio-demo-1",
      windowNumber: 1,
      windowType: "GUEST",
      label: "Pencere 1: Misafir"
    },
    {
      id: "win-company",
      folioId: "folio-demo-1",
      windowNumber: 2,
      windowType: "COMPANY",
      label: "Pencere 2: Firma Cari",
      companyName: "Anadolu Teknoloji A.Ş.",
      taxId: "1234567890"
    }
  ];
  const [activeWindowId, setActiveWindowId] = useState("win-guest");
  const [folioEntries, setFolioEntries] = useState<FolioEntry[]>([
    {
      id: "fe-1",
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: PHASE2_SEED.properties[0]!.id,
      folioId: "folio-demo-1",
      windowId: "win-guest",
      entryType: "CHARGE",
      sourceModule: "PMS",
      sourceRefId: "res-101",
      description: "Konaklama Bedeli (1 Gece)",
      signedAmountMinor: 420_000,
      currency: "TRY",
      businessDate: PHASE3_DEMO_DATA.businessDate,
      createdBy: PHASE2_SEED.users[0]!.id,
      createdAt: "2026-12-27T04:00:00Z"
    },
    {
      id: "fe-2",
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: PHASE2_SEED.properties[0]!.id,
      folioId: "folio-demo-1",
      windowId: "win-guest",
      entryType: "CHARGE",
      sourceModule: "POS",
      sourceRefId: "ord-demo-1",
      description: "Ana Restoran — M-01",
      signedAmountMinor: 143_000,
      currency: "TRY",
      businessDate: PHASE3_DEMO_DATA.businessDate,
      createdBy: PHASE2_SEED.users[0]!.id,
      createdAt: "2026-12-27T12:20:00Z"
    }
  ]);
  const [reverseTargetId, setReverseTargetId] = useState<string | null>(null);
  const [partialPayMinor, setPartialPayMinor] = useState(100_000);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("CARD");

  // Vardiya & Offline Kuyruk
  const [shiftOpen, setShiftOpen] = useState(true);
  const [openingFloatMinor] = useState(200_000);
  const [cashInMinor, setCashInMinor] = useState(65_000);
  const [countedCashMinor, setCountedCashMinor] = useState(265_000);
  const [isOffline, setIsOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflinePosQueueItem[]>([]);

  const outlets = useMemo(
    () => PHASE7_DEMO_DATA.outlets.filter((o) => o.propertyId === activePropertyId),
    [activePropertyId]
  );

  const menuItems = useMemo(
    () =>
      PHASE7_DEMO_DATA.menuItems.filter(
        (m) => m.propertyId === activePropertyId && m.outletId === selectedOutletId
      ),
    [activePropertyId, selectedOutletId]
  );

  const tables = useMemo(
    () =>
      PHASE7_DEMO_DATA.tables.filter(
        (tbl) => tbl.propertyId === activePropertyId && tbl.outletId === selectedOutletId
      ),
    [activePropertyId, selectedOutletId]
  );

  const cartSummary = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const line of cart) {
      const calc = computePosLineAmounts({
        unitPriceMinor: line.unitPriceMinor,
        optionsTotalMinor: 0,
        quantity: line.quantity,
        discountMinor: 0,
        taxRateBps: line.taxRateBps,
        currency: "TRY"
      });
      subtotal += calc.lineSubtotalMinor;
      tax += calc.taxMinor;
    }
    const netTotal = Math.max(0, subtotal + tax - discountMinor);
    return { subtotal, tax, netTotal };
  }, [cart, discountMinor]);

  const folioTotals = useMemo(() => computeFolioBalances(folioEntries), [folioEntries]);

  const shiftVariance = useMemo(
    () =>
      computeShiftCashVariance({
        openingFloatMinor,
        cashPaymentsInMinor: cashInMinor,
        cashRefundsOutMinor: 0,
        countedCashMinor
      }),
    [openingFloatMinor, cashInMinor, countedCashMinor]
  );

  const addToCart = (item: (typeof PHASE7_DEMO_DATA.menuItems)[number]) => {
    const taxRateBps = item.taxGroupCode === "KDV_10" ? 1000 : 2000;
    setCart((prev) => {
      const existing = prev.find((l) => l.menuItemId === item.id);
      if (existing) {
        return prev.map((l) => (l.menuItemId === item.id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          id: `cart-${Date.now()}-${item.id}`,
          menuItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPriceMinor: item.priceMinor,
          taxRateBps,
          sendToKitchen: item.sendToKitchen
        }
      ];
    });
  };

  const handleCheckout = (mode: "CASH" | "CARD" | "ROOM_CHARGE") => {
    if (cart.length === 0) return;

    if (isOffline) {
      const queued: OfflinePosQueueItem = {
        id: `off-${Date.now()}`,
        tenantId: PHASE2_SEED.tenants[0]!.id,
        propertyId: activePropertyId,
        idempotencyKey: `idem-off-${Date.now()}`,
        outletId: selectedOutletId,
        shiftId: "shift-demo-1",
        items: cart.map((c) => ({ menuItemId: c.menuItemId, quantity: c.quantity })),
        tableId: selectedTableId,
        paymentMethod: mode,
        status: "PENDING",
        createdAt: new Date().toISOString()
      };
      setOfflineQueue((prev) => [queued, ...prev]);
      setCart([]);
      setDiscountMinor(0);
      notify("Bağlantı yok: Satış çevrimdışı kuyruğa alındı (idempotent).", "warning");
      return;
    }

    const kitchenLines = cart.filter((c) => c.sendToKitchen);
    if (kitchenLines.length > 0) {
      const tableNum = tables.find((tbl) => tbl.id === selectedTableId)?.tableNumber ?? "TEZGAH";
      setKitchenTickets((prev) => [
        {
          id: `kt-${Date.now()}`,
          tenantId: PHASE2_SEED.tenants[0]!.id,
          propertyId: activePropertyId,
          outletId: selectedOutletId,
          orderId: `ord-${Date.now()}`,
          tableNumber: tableNum,
          items: kitchenLines.map((k) => ({
            orderItemId: k.id,
            name: k.name,
            quantity: k.quantity
          })),
          status: "NEW",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        ...prev
      ]);
    }

    if (mode === "ROOM_CHARGE") {
      if (!selectedRoomResId) {
        notify("Odaya yazma için aktif (CHECKED_IN) konaklama seçin.", "error");
        return;
      }
      setFolioEntries((prev) => [
        ...prev,
        {
          id: `fe-${Date.now()}`,
          tenantId: PHASE2_SEED.tenants[0]!.id,
          propertyId: activePropertyId,
          folioId: "folio-demo-1",
          windowId: activeWindowId,
          entryType: "CHARGE",
          sourceModule: "POS",
          sourceRefId: `ord-${Date.now()}`,
          description: `POS Odaya Yazma (${cart.length} kalem)${discountReason ? ` — İndirim: ${discountReason}` : ""}`,
          signedAmountMinor: cartSummary.netTotal,
          currency: "TRY",
          businessDate: PHASE3_DEMO_DATA.businessDate,
          createdBy: PHASE2_SEED.users[0]!.id,
          createdAt: new Date().toISOString()
        }
      ]);
      notify("Adisyon odaya yazıldı ve folioya işlendi (sale.posted).", "success");
    } else {
      if (mode === "CASH") {
        setCashInMinor((prev) => prev + cartSummary.netTotal);
      }
      notify(
        mode === "CARD"
          ? "Kart tahsilatı sağlayıcı token'ı ile onaylandı (sale.posted)."
          : "Nakit tahsilat alındı (sale.posted).",
        "success"
      );
    }

    setCart([]);
    setDiscountMinor(0);
    setDiscountReason("");
  };

  const handleFolioPayment = () => {
    if (partialPayMinor <= 0) return;
    setFolioEntries((prev) => [
      ...prev,
      {
        id: `fe-pay-${Date.now()}`,
        tenantId: PHASE2_SEED.tenants[0]!.id,
        propertyId: activePropertyId,
        folioId: "folio-demo-1",
        windowId: activeWindowId,
        entryType: "PAYMENT",
        sourceModule: "POS",
        sourceRefId: `pay-${Date.now()}`,
        description: `Tahsilat (${payMethod})`,
        signedAmountMinor: -partialPayMinor,
        currency: "TRY",
        businessDate: PHASE3_DEMO_DATA.businessDate,
        createdBy: PHASE2_SEED.users[0]!.id,
        createdAt: new Date().toISOString()
      }
    ]);
    if (payMethod === "CASH") {
      setCashInMinor((prev) => prev + partialPayMinor);
    }
    notify("Folio tahsilatı işlendi.", "success");
  };

  const handleReverseEntry = (reason: string) => {
    if (!reverseTargetId) return;
    const orig = folioEntries.find((e) => e.id === reverseTargetId);
    if (!orig) return;

    setFolioEntries((prev) => [
      ...prev,
      {
        id: `fe-rev-${Date.now()}`,
        tenantId: orig.tenantId,
        propertyId: orig.propertyId,
        folioId: orig.folioId,
        windowId: orig.windowId,
        entryType: "REVERSAL",
        sourceModule: orig.sourceModule,
        sourceRefId: orig.sourceRefId,
        reversedEntryId: orig.id,
        description: `TERS KAYIT: ${orig.description} (${reason})`,
        signedAmountMinor: -orig.signedAmountMinor,
        currency: orig.currency,
        businessDate: PHASE3_DEMO_DATA.businessDate,
        reason,
        createdBy: PHASE2_SEED.users[0]!.id,
        createdAt: new Date().toISOString()
      }
    ]);
    setReverseTargetId(null);
    notify("Ters kayıt oluşturuldu; orijinal hareket korundu (sale.reversed).", "info");
  };

  const handleTransferToCompany = () => {
    const win2 = folioWindows.find((w) => w.windowNumber === 2);
    if (!win2) return;
    const transferAmount = 50_000;
    const now = new Date().toISOString();
    setFolioEntries((prev) => [
      ...prev,
      {
        id: `fe-tout-${Date.now()}`,
        tenantId: PHASE2_SEED.tenants[0]!.id,
        propertyId: activePropertyId,
        folioId: "folio-demo-1",
        windowId: "win-guest",
        entryType: "TRANSFER_OUT",
        sourceModule: "POS",
        sourceRefId: `tr-${Date.now()}`,
        description: "Aktarım Çıkış -> Firma Cari",
        signedAmountMinor: -transferAmount,
        currency: "TRY",
        businessDate: PHASE3_DEMO_DATA.businessDate,
        createdBy: PHASE2_SEED.users[0]!.id,
        createdAt: now
      },
      {
        id: `fe-tin-${Date.now() + 1}`,
        tenantId: PHASE2_SEED.tenants[0]!.id,
        propertyId: activePropertyId,
        folioId: "folio-demo-1",
        windowId: win2.id,
        entryType: "TRANSFER_IN",
        sourceModule: "POS",
        sourceRefId: `tr-${Date.now()}`,
        description: "Aktarım Giriş <- Misafir Penceresi",
        signedAmountMinor: transferAmount,
        currency: "TRY",
        businessDate: PHASE3_DEMO_DATA.businessDate,
        createdBy: PHASE2_SEED.users[0]!.id,
        createdAt: now
      }
    ]);
    notify("500,00 TL Firma Cari penceresine aktarıldı.", "success");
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
      <section className="module-hero" style={{ borderLeft: "6px solid var(--brand-energy)" }}>
        <div>
          <h1 style={{ margin: 0 }}>{t.pos.title}</h1>
          <p className="muted" style={{ margin: "0.25rem 0 0" }}>
            {t.pos.subtitle}
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className={`ui-btn ${isOffline ? "ui-btn-danger" : "ui-btn-secondary"}`}
            style={{ minHeight: "44px" }}
            onClick={() => setIsOffline((v) => !v)}
          >
            {isOffline ? "Çevrimdışı Mod (Aktif)" : "Çevrimiçi Mod"}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            style={{ minHeight: "44px" }}
            onClick={() => {
              setIsLoading(true);
              setHasError(false);
              setTimeout(() => setIsLoading(false), 250);
            }}
          >
            Yenile
          </button>
        </div>
      </section>

      <section className="kpi-grid" aria-label="POS KPI Özeti">
        <KpiCard
          title={t.pos.kpis.dailyRevenue}
          value={formatMoneyMinor(folioTotals.totalChargesMinor, "TRY", locale)}
          delta="+14,2%"
          formula="POS + Odaya Yazılan Toplam"
        />
        <KpiCard
          title={t.pos.kpis.openChecks}
          value={String(cart.length > 0 ? 1 : 0)}
          formula="Aktif açık masa adisyonu"
        />
        <KpiCard
          title={t.pos.kpis.kitchenPending}
          value={String(kitchenTickets.filter((k) => k.status !== "SERVED").length)}
          formula="NEW + PREPARING + READY"
        />
        <KpiCard
          title={t.pos.kpis.shiftCash}
          value={formatMoneyMinor(shiftVariance.expectedCashMinor, "TRY", locale)}
          formula="Açılış avansı + nakit tahsilat"
        />
      </section>

      <div
        className="ui-card"
        style={{
          padding: "0.75rem 1rem",
          display: "flex",
          gap: "0.75rem",
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: "1rem"
        }}
      >
        <strong>Bugün ilgilenmen gerekenler:</strong>
        <StatusBadge
          tone={offlineQueue.some((q) => q.status === "PENDING") ? "warning" : "success"}
          label={`Bekleyen Çevrimdışı: ${offlineQueue.filter((q) => q.status === "PENDING").length}`}
        />
        <StatusBadge
          tone="info"
          label={`Açık Folio Bakiyesi: ${formatMoneyMinor(folioTotals.totalBalanceMinor, "TRY", locale)}`}
        />
        <StatusBadge
          tone={shiftOpen ? "success" : "neutral"}
          label={shiftOpen ? "Vardiya Açık" : "Vardiya Kapalı"}
        />
      </div>

      <div
        role="tablist"
        aria-label="POS Sekmeleri"
        style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}
      >
        {(["terminal", "kitchen", "folio", "shift"] as const).map((tabKey) => (
          <button
            key={tabKey}
            type="button"
            role="tab"
            aria-selected={activeTab === tabKey}
            className={`ui-btn ${activeTab === tabKey ? "ui-btn-primary" : "ui-btn-secondary"}`}
            style={{ minHeight: "44px" }}
            onClick={() => setActiveTab(tabKey)}
          >
            {t.pos.tabs[tabKey]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="ui-card" style={{ padding: "1.25rem" }}>
          <Skeleton height="28px" />
          <Skeleton height="120px" />
        </div>
      ) : hasError ? (
        <EmptyState
          title={t.states.errorTitle}
          description="Veriler yüklenirken bir hata oluştu."
          actionLabel={t.states.retry}
          onAction={() => setHasError(false)}
        />
      ) : activeTab === "terminal" ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "1rem"
          }}
        >
          <div className="ui-card" style={{ padding: "1rem" }}>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
              {outlets.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={`ui-btn ${selectedOutletId === o.id ? "ui-btn-primary" : "ui-btn-secondary"}`}
                  style={{ minHeight: "44px" }}
                  onClick={() => setSelectedOutletId(o.id)}
                >
                  {o.name} ({OUTLET_BADGE[o.outletType]})
                </button>
              ))}
            </div>

            {tables.length > 0 && (
              <div
                style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}
              >
                {tables.map((tbl) => (
                  <button
                    key={tbl.id}
                    type="button"
                    className={`ui-btn ${selectedTableId === tbl.id ? "ui-btn-primary" : "ui-btn-ghost"}`}
                    style={{ minHeight: "44px", border: "1px solid var(--border-subtle)" }}
                    onClick={() => setSelectedTableId(tbl.id)}
                  >
                    Masa {tbl.tableNumber}
                  </button>
                ))}
              </div>
            )}

            {menuItems.length === 0 ? (
              <EmptyState title={t.pos.empty} description="Bu satış noktasında henüz ürün yok." />
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                  gap: "0.75rem"
                }}
              >
                {menuItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="ui-card"
                    style={{
                      padding: "0.85rem",
                      textAlign: "left",
                      cursor: "pointer",
                      minHeight: "88px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between"
                    }}
                    onClick={() => addToCart(item)}
                  >
                    <strong>{item.name}</strong>
                    <span
                      className="tabular-nums"
                      style={{ color: "var(--brand-energy-text)", fontWeight: 700 }}
                    >
                      {formatMoneyMinor(item.priceMinor, item.currency, locale)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="ui-card" style={{ padding: "1rem" }}>
            <h2 style={{ marginTop: 0 }}>Canlı Adisyon</h2>
            {cart.length === 0 ? (
              <EmptyState title="Adisyon boş" description="Sol taraftan dokunarak ürün ekleyin." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {cart.map((line) => (
                  <div
                    key={line.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.5rem 0",
                      borderBottom: "1px solid var(--border-subtle)"
                    }}
                  >
                    <div>
                      <div>{line.name}</div>
                      <small className="muted">Adet: {line.quantity}</small>
                    </div>
                    <strong className="tabular-nums">
                      {formatMoneyMinor(line.unitPriceMinor * line.quantity, "TRY", locale)}
                    </strong>
                  </div>
                ))}

                <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.25rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Ara Toplam</span>
                    <span className="tabular-nums">
                      {formatMoneyMinor(cartSummary.subtotal, "TRY", locale)}
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Vergi (KDV)</span>
                    <span className="tabular-nums">
                      {formatMoneyMinor(cartSummary.tax, "TRY", locale)}
                    </span>
                  </div>
                  {discountMinor > 0 && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        color: "var(--brand-accent-text)"
                      }}
                    >
                      <span>İndirim ({discountReason})</span>
                      <span className="tabular-nums">
                        -{formatMoneyMinor(discountMinor, "TRY", locale)}
                      </span>
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "1.15rem",
                      fontWeight: 700
                    }}
                  >
                    <span>Genel Toplam</span>
                    <span className="tabular-nums">
                      {formatMoneyMinor(cartSummary.netTotal, "TRY", locale)}
                    </span>
                  </div>
                </div>

                <div style={{ display: "grid", gap: "0.5rem", marginTop: "0.75rem" }}>
                  <label>
                    <small>Odaya Yazılacak Aktif Konaklama</small>
                    <select
                      className="ui-input"
                      value={selectedRoomResId}
                      onChange={(e) => setSelectedRoomResId(e.target.value)}
                    >
                      {PHASE5_DEMO_DATA.reservations.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.confirmationCode} — {r.status}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="ui-btn ui-btn-secondary"
                      style={{ minHeight: "44px" }}
                      onClick={() => setDiscountDialogOpen(true)}
                    >
                      {t.pos.actions.applyDiscount}
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn-primary"
                      style={{ minHeight: "44px" }}
                      onClick={() => handleCheckout("ROOM_CHARGE")}
                    >
                      {t.pos.actions.postRoomCharge}
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn-secondary"
                      style={{ minHeight: "44px" }}
                      onClick={() => handleCheckout("CASH")}
                    >
                      {t.pos.actions.payCash}
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn-secondary"
                      style={{ minHeight: "44px" }}
                      onClick={() => handleCheckout("CARD")}
                    >
                      {t.pos.actions.payCard}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === "kitchen" ? (
        <div className="ui-card" style={{ padding: "1rem" }}>
          <h2 style={{ marginTop: 0 }}>{t.pos.tabs.kitchen}</h2>
          {kitchenTickets.length === 0 ? (
            <EmptyState title={t.pos.empty} description="Bekleyen mutfak fişi yok." />
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                gap: "0.75rem"
              }}
            >
              {kitchenTickets.map((ticket) => (
                <div key={ticket.id} className="ui-card" style={{ padding: "0.85rem" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: "0.5rem"
                    }}
                  >
                    <strong>Masa {ticket.tableNumber}</strong>
                    <StatusBadge
                      tone={
                        ticket.status === "READY"
                          ? "success"
                          : ticket.status === "NEW"
                            ? "warning"
                            : "info"
                      }
                      label={ticket.status}
                    />
                  </div>
                  <ul style={{ margin: "0 0 0.75rem", paddingLeft: "1.2rem" }}>
                    {ticket.items.map((it) => (
                      <li key={it.orderItemId}>
                        {it.quantity}x {it.name}
                      </li>
                    ))}
                  </ul>
                  {ticket.status !== "SERVED" && (
                    <button
                      type="button"
                      className="ui-btn ui-btn-primary"
                      style={{ minHeight: "44px", width: "100%" }}
                      onClick={() => {
                        const next =
                          ticket.status === "NEW"
                            ? "PREPARING"
                            : ticket.status === "PREPARING"
                              ? "READY"
                              : "SERVED";
                        setKitchenTickets((prev) =>
                          prev.map((k) => (k.id === ticket.id ? { ...k, status: next } : k))
                        );
                      }}
                    >
                      İlerlet
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === "folio" ? (
        <div className="ui-card" style={{ padding: "1rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginBottom: "1rem"
            }}
          >
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {folioWindows.map((win) => (
                <button
                  key={win.id}
                  type="button"
                  className={`ui-btn ${activeWindowId === win.id ? "ui-btn-primary" : "ui-btn-secondary"}`}
                  style={{ minHeight: "44px" }}
                  onClick={() => setActiveWindowId(win.id)}
                >
                  {win.label} ({formatMoneyMinor(folioTotals.byWindow[win.id] ?? 0, "TRY", locale)})
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ui-btn ui-btn-secondary"
              style={{ minHeight: "44px" }}
              onClick={handleTransferToCompany}
            >
              {t.pos.actions.transferWindow} (500 TL)
            </button>
          </div>

          <div
            style={{
              display: "flex",
              gap: "0.5rem",
              flexWrap: "wrap",
              alignItems: "flex-end",
              marginBottom: "1rem"
            }}
          >
            <label>
              <small>Tahsilat Tutarı (Kuruş)</small>
              <input
                type="number"
                className="ui-input"
                value={partialPayMinor}
                onChange={(e) => setPartialPayMinor(Number(e.target.value))}
              />
            </label>
            <label>
              <small>Yöntem</small>
              <select
                className="ui-input"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              >
                <option value="CARD">Kart (Token)</option>
                <option value="CASH">Nakit</option>
                <option value="BANK_TRANSFER">Havale / EFT</option>
                <option value="CORPORATE_AR">Firma Cari</option>
              </select>
            </label>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              style={{ minHeight: "44px" }}
              onClick={handleFolioPayment}
            >
              Kısmi / Tam Tahsilat Al
            </button>
          </div>

          <table className="ui-table">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Tür</th>
                <th>Açıklama</th>
                <th style={{ textAlign: "right" }}>Tutar</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {folioEntries
                .filter((e) => e.windowId === activeWindowId)
                .map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.businessDate}</td>
                    <td>
                      <StatusBadge
                        tone={
                          entry.entryType === "REVERSAL"
                            ? "warning"
                            : entry.signedAmountMinor >= 0
                              ? "info"
                              : "success"
                        }
                        label={entry.entryType}
                      />
                    </td>
                    <td>{entry.description}</td>
                    <td style={{ textAlign: "right" }} className="tabular-nums">
                      {formatMoneyMinor(entry.signedAmountMinor, entry.currency, locale)}
                    </td>
                    <td>
                      {entry.entryType !== "REVERSAL" && (
                        <button
                          type="button"
                          className="ui-btn ui-btn-ghost"
                          style={{ minHeight: "44px" }}
                          onClick={() => setReverseTargetId(entry.id)}
                        >
                          {t.pos.actions.reverseEntry}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="ui-card" style={{ padding: "1rem", display: "grid", gap: "1rem" }}>
          <h2 style={{ margin: 0 }}>{t.pos.tabs.shift}</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "0.75rem"
            }}
          >
            <div>
              <small className="muted">Açılış Avansı</small>
              <div className="tabular-nums" style={{ fontWeight: 700 }}>
                {formatMoneyMinor(openingFloatMinor, "TRY", locale)}
              </div>
            </div>
            <div>
              <small className="muted">Beklenen Kasa</small>
              <div className="tabular-nums" style={{ fontWeight: 700 }}>
                {formatMoneyMinor(shiftVariance.expectedCashMinor, "TRY", locale)}
              </div>
            </div>
            <div>
              <small className="muted">Sayım Farkı</small>
              <div className="tabular-nums" style={{ fontWeight: 700 }}>
                {formatMoneyMinor(shiftVariance.varianceMinor, "TRY", locale)}
              </div>
            </div>
          </div>

          <div
            style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "flex-end" }}
          >
            <label>
              <small>Sayılan Kasa (Kuruş)</small>
              <input
                type="number"
                className="ui-input"
                value={countedCashMinor}
                onChange={(e) => setCountedCashMinor(Number(e.target.value))}
              />
            </label>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              style={{ minHeight: "44px" }}
              onClick={() => {
                setShiftOpen((v) => !v);
                notify(
                  shiftOpen
                    ? `Vardiya kapatıldı. Fark: ${formatMoneyMinor(shiftVariance.varianceMinor, "TRY", locale)}`
                    : "Yeni vardiya açıldı.",
                  "info"
                );
              }}
            >
              {shiftOpen ? t.pos.actions.closeShift : t.pos.actions.openShift}
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-secondary"
              style={{ minHeight: "44px" }}
              onClick={() => {
                setOfflineQueue((prev) =>
                  prev.map((q) => ({ ...q, status: "SYNCED", syncedAt: new Date().toISOString() }))
                );
                notify("Çevrimdışı bekleyen satışlar idempotent olarak eşitlendi.", "success");
              }}
            >
              {t.pos.actions.syncOffline} (
              {offlineQueue.filter((q) => q.status === "PENDING").length})
            </button>
          </div>
        </div>
      )}

      <ReasonDialog
        open={discountDialogOpen}
        title="İndirim Uygula (100 TL)"
        description="İndirim ve override işlemleri için gerekçe zorunludur; limit üstünde yönetici onayı istenir."
        onCancel={() => setDiscountDialogOpen(false)}
        onConfirm={(reason) => {
          setDiscountMinor(10_000);
          setDiscountReason(reason);
          setDiscountDialogOpen(false);
          notify("100,00 TL indirim uygulandı.", "info");
        }}
      />

      <ReasonDialog
        open={reverseTargetId !== null}
        title="Ters Kayıt (İptal / İade)"
        description="Orijinal folio kaydı silinmez; ters kayıtla dengelenir."
        onCancel={() => setReverseTargetId(null)}
        onConfirm={handleReverseEntry}
      />
    </AppShell>
  );
}
