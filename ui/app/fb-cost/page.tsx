"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE3_DEMO_DATA, PHASE8_DEMO_DATA } from "@/data/seed";
import {
  computeMenuEngineeringMatrix,
  computeTheoreticalVsActualVariance,
  computeWeightedAverageConsumeCostMinor,
  findExpiringLots
} from "@/domain/fb/fb-rules";
import type {
  MenuEngineeringCategory,
  NegativeStockPolicy,
  StockLot,
  StockMovementType,
  ThreeWayMatchStatus
} from "@/domain/fb/types";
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

type FbTab = "recipes" | "stock" | "procurement" | "count" | "menuMatrix";

const CATEGORY_TONE: Record<MenuEngineeringCategory, "success" | "info" | "warning" | "danger"> = {
  STAR: "success",
  PLOWHORSE: "info",
  PUZZLE: "warning",
  DOG: "danger"
};

const MATCH_TONE: Record<ThreeWayMatchStatus, "success" | "warning" | "danger"> = {
  MATCHED: "success",
  QUANTITY_MISMATCH: "warning",
  PRICE_MISMATCH: "warning",
  BOTH_MISMATCH: "danger"
};

export default function FbCostPage() {
  const { locale } = useTheme();
  const t = getMessages(locale);
  const { notify } = useToast();

  const [activePropertyId, setActivePropertyId] = useState(PHASE2_SEED.properties[0]!.id);
  const [activeTab, setActiveTab] = useState<FbTab>("recipes");
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isAuthorized] = useState(true);

  const [negativePolicy, setNegativePolicy] = useState<NegativeStockPolicy>("BLOCK");
  const [isBlindCount, setIsBlindCount] = useState(true);
  const [wasteDialogOpen, setWasteDialogOpen] = useState(false);
  const [selectedSpecialType, setSelectedSpecialType] =
    useState<Extract<StockMovementType, "WASTE" | "COMPLIMENTARY" | "STAFF_MEAL">>("WASTE");

  const [balances, setBalances] = useState(() =>
    PHASE8_DEMO_DATA.stockItems.map((item) => ({
      stockItemId: item.id,
      name: item.name,
      sku: item.sku,
      baseUnit: item.baseUnit,
      quantityBase: item.initialQtyBase,
      totalValueMinor: item.initialValueMinor,
      lotCode: item.lotCode,
      expiryDate: item.expiryDate
    }))
  );

  const [countedQtyByItem, setCountedQtyByItem] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const item of PHASE8_DEMO_DATA.stockItems) {
      map[item.id] = item.id === PHASE8_DEMO_DATA.stockItems[0]!.id ? 9500 : item.initialQtyBase;
    }
    return map;
  });

  const propertyBalances = useMemo(() => {
    const propItems = PHASE8_DEMO_DATA.stockItems.filter((i) => i.propertyId === activePropertyId);
    const ids = new Set(propItems.map((i) => i.id));
    return balances.filter((b) => ids.has(b.stockItemId));
  }, [activePropertyId, balances]);

  const expiringAlerts = useMemo(() => {
    const lots: StockLot[] = propertyBalances.map((b, idx) => ({
      id: `lot-${idx}`,
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: activePropertyId,
      warehouseId: PHASE8_DEMO_DATA.warehouses[0]!.id,
      stockItemId: b.stockItemId,
      lotCode: b.lotCode,
      expiryDate: b.expiryDate as `${number}-${number}-${number}`,
      initialBaseQty: b.quantityBase,
      remainingBaseQty: b.quantityBase,
      unitCostTotalMinor: b.totalValueMinor,
      currency: "TRY",
      receivedAt: "2026-12-20T10:00:00Z",
      createdAt: "2026-12-20T10:00:00Z",
      updatedAt: "2026-12-20T10:00:00Z",
      version: 1
    }));
    return findExpiringLots(lots, PHASE3_DEMO_DATA.activeBusinessDate, 7);
  }, [activePropertyId, propertyBalances]);

  const variances = useMemo(
    () =>
      propertyBalances.map((b) =>
        computeTheoreticalVsActualVariance({
          stockItemId: b.stockItemId,
          stockItemName: b.name,
          baseUnit: b.baseUnit,
          openingBaseQty: b.quantityBase,
          purchasesBaseQty: 0,
          closingBaseQty: countedQtyByItem[b.stockItemId] ?? b.quantityBase,
          theoreticalConsumptionBaseQty:
            b.stockItemId === PHASE8_DEMO_DATA.stockItems[0]!.id ? 200 : 0,
          totalPoolValueMinor: b.totalValueMinor,
          totalPoolBaseQty: b.quantityBase,
          thresholdBps: 500,
          thresholdMinor: 20_000,
          currency: "TRY"
        })
      ),
    [countedQtyByItem, propertyBalances]
  );

  const menuMatrix = useMemo(
    () => computeMenuEngineeringMatrix(PHASE8_DEMO_DATA.menuEngineeringSample),
    []
  );

  const totalInventoryValueMinor = useMemo(
    () => propertyBalances.reduce((sum, b) => sum + b.totalValueMinor, 0),
    [propertyBalances]
  );

  const handleRecordSpecialMovement = (reason: string) => {
    const first = propertyBalances[0];
    if (!first) return;
    const consumeQty = 200;
    const cost = computeWeightedAverageConsumeCostMinor({
      currentTotalValueMinor: first.totalValueMinor,
      currentBaseQty: first.quantityBase,
      consumeBaseQty: consumeQty
    });
    setBalances((prev) =>
      prev.map((b) =>
        b.stockItemId === first.stockItemId
          ? {
              ...b,
              quantityBase: Math.max(0, b.quantityBase - consumeQty),
              totalValueMinor: Math.max(0, b.totalValueMinor - cost)
            }
          : b
      )
    );
    setWasteDialogOpen(false);
    notify(`${selectedSpecialType}: -${consumeQty} ${first.baseUnit} (${reason})`, "info");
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
      <div style={{ display: "grid", gap: "1rem" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem"
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.5rem" }}>{t.fbCost.title}</h1>
            <p style={{ margin: "0.25rem 0 0", color: "var(--color-text-muted)" }}>
              {t.fbCost.subtitle}
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="ui-btn"
              style={{ minHeight: "44px" }}
              onClick={() => {
                setIsLoading(true);
                setHasError(false);
                setTimeout(() => setIsLoading(false), 200);
              }}
            >
              {t.fbCost.actions.refresh}
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              style={{ minHeight: "44px" }}
              onClick={() => {
                setSelectedSpecialType("WASTE");
                setWasteDialogOpen(true);
              }}
            >
              {t.fbCost.actions.waste}
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "0.75rem"
          }}
        >
          <KpiCard
            label="Toplam Stok Değeri"
            value={formatMoneyMinor(totalInventoryValueMinor, "TRY", locale)}
            delta={`${propertyBalances.length} kalem`}
          />
          <KpiCard
            label="Yaklaşan SKT Alarmı"
            value={String(expiringAlerts.length)}
            delta="7 gün eşiği (FEFO)"
          />
          <KpiCard
            label="Eşik Aşan Sapma"
            value={String(variances.filter((v) => v.thresholdExceeded).length)}
            delta="Teorik vs Fiili"
          />
          <KpiCard label="Negatif Stok Politikası" value={negativePolicy} delta="Tesis ayarı" />
        </div>

        <div
          role="tablist"
          aria-label={t.fbCost.title}
          style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
        >
          {(
            [
              ["recipes", t.fbCost.tabs.recipes],
              ["stock", t.fbCost.tabs.stock],
              ["procurement", t.fbCost.tabs.procurement],
              ["count", t.fbCost.tabs.count],
              ["menuMatrix", t.fbCost.tabs.menuMatrix]
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={activeTab === tabKey}
              className={`ui-btn ${activeTab === tabKey ? "ui-btn-primary" : ""}`}
              style={{ minHeight: "44px" }}
              onClick={() => setActiveTab(tabKey)}
            >
              {label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <Skeleton lines={5} />
        ) : hasError ? (
          <EmptyState
            title={t.states.errorTitle}
            description={t.fbCost.empty}
            actionLabel={t.states.retry}
            onAction={() => setHasError(false)}
          />
        ) : propertyBalances.length === 0 ? (
          <EmptyState title={t.states.empty} description={t.fbCost.empty} />
        ) : (
          <>
            {activeTab === "recipes" && (
              <div className="ui-card" style={{ padding: "1rem", display: "grid", gap: "0.75rem" }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem" }}>
                  Reçete & Alt Reçete Versiyon Maliyeti
                </h2>
                <p style={{ margin: 0, color: "var(--color-text-muted)" }}>
                  Satış anındaki aktif versiyonla maliyetlenir; ana malzeme tükendiğinde öncelik
                  sırasına göre alternatif malzemeye geçilir.
                </p>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%" }}>
                    <thead>
                      <tr>
                        <th>Kod</th>
                        <th>Reçete</th>
                        <th>Aktif Versiyon</th>
                        <th>Fire Oranı</th>
                        <th>Birim Maliyet</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>SOS-DEMI</td>
                        <td>Demi-Glace Sos (Alt Reçete)</td>
                        <td>v1</td>
                        <td>%10</td>
                        <td className="tabular-nums">{formatMoneyMinor(18_500, "TRY", locale)}</td>
                      </tr>
                      <tr>
                        <td>REC-BONFILE</td>
                        <td>Izgara Bonfile (POS: Bonfile)</td>
                        <td>v2</td>
                        <td>%5</td>
                        <td className="tabular-nums">{formatMoneyMinor(22_000, "TRY", locale)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "stock" && (
              <div className="ui-card" style={{ padding: "1rem", display: "grid", gap: "0.75rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem"
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Depo Stokları & FEFO Lot Takibi</h2>
                  <select
                    aria-label="Negatif stok politikası"
                    className="ui-select"
                    value={negativePolicy}
                    onChange={(e) => setNegativePolicy(e.target.value as NegativeStockPolicy)}
                  >
                    <option value="BLOCK">Negatif Stok: ENGELLE</option>
                    <option value="WARN">Negatif Stok: UYAR</option>
                    <option value="APPROVE">Negatif Stok: ONAYLA</option>
                  </select>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%" }}>
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Ürün</th>
                        <th>Miktar</th>
                        <th>Toplam Değer</th>
                        <th>Lot / SKT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {propertyBalances.map((b) => (
                        <tr key={b.stockItemId}>
                          <td>{b.sku}</td>
                          <td>{b.name}</td>
                          <td className="tabular-nums">
                            {b.quantityBase} {b.baseUnit}
                          </td>
                          <td className="tabular-nums">
                            {formatMoneyMinor(b.totalValueMinor, "TRY", locale)}
                          </td>
                          <td>
                            {b.lotCode} ({b.expiryDate})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "procurement" && (
              <div className="ui-card" style={{ padding: "1rem", display: "grid", gap: "0.75rem" }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Satın Alma & 3&apos;lü Eşleşme</h2>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%" }}>
                    <thead>
                      <tr>
                        <th>Sipariş No</th>
                        <th>Tedarikçi</th>
                        <th>Mal Kabul</th>
                        <th>Fatura</th>
                        <th>Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>PO-2026-001</td>
                        <td>Anadolu Gıda Tedarik A.Ş.</td>
                        <td>GR-2026-001 (Kısmi / Lotlu)</td>
                        <td>INV-2026-881</td>
                        <td>
                          <StatusBadge tone={MATCH_TONE.MATCHED} label="MATCHED" />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "count" && (
              <div className="ui-card" style={{ padding: "1rem", display: "grid", gap: "0.75rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem"
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "1.1rem" }}>
                    Mobil Sayım & Teorik–Fiili Sapma
                  </h2>
                  <button
                    type="button"
                    className="ui-btn"
                    style={{ minHeight: "44px" }}
                    onClick={() => setIsBlindCount((prev) => !prev)}
                  >
                    {isBlindCount ? "Kör Sayım: AÇIK" : "Kör Sayım: KAPALI"}
                  </button>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%" }}>
                    <thead>
                      <tr>
                        <th>Ürün</th>
                        {!isBlindCount && <th>Sistem</th>}
                        <th>Sayılan</th>
                        <th>Teorik Tüketim</th>
                        <th>Sapma Tutarı</th>
                        <th>Eşik</th>
                      </tr>
                    </thead>
                    <tbody>
                      {variances.map((v) => (
                        <tr key={v.stockItemId}>
                          <td>{v.stockItemName}</td>
                          {!isBlindCount && (
                            <td className="tabular-nums">
                              {v.openingBaseQty} {v.baseUnit}
                            </td>
                          )}
                          <td>
                            <input
                              type="number"
                              aria-label={`${v.stockItemName} sayılan miktar`}
                              className="ui-input"
                              style={{ width: "110px", minHeight: "44px" }}
                              value={countedQtyByItem[v.stockItemId] ?? v.closingBaseQty}
                              onChange={(e) =>
                                setCountedQtyByItem((prev) => ({
                                  ...prev,
                                  [v.stockItemId]: Number(e.target.value) || 0
                                }))
                              }
                            />
                          </td>
                          <td className="tabular-nums">
                            {v.theoreticalConsumptionBaseQty} {v.baseUnit}
                          </td>
                          <td className="tabular-nums">
                            {formatMoneyMinor(v.varianceCostMinor, v.currency, locale)}
                          </td>
                          <td>
                            <StatusBadge
                              tone={v.thresholdExceeded ? "danger" : "success"}
                              label={v.thresholdExceeded ? "Eşik Aşıldı" : "Normal"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "menuMatrix" && (
              <div className="ui-card" style={{ padding: "1rem", display: "grid", gap: "0.75rem" }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem" }}>
                  Menü Mühendisliği Matrisi (Kârlılık × Popülerlik)
                </h2>
                <div style={{ overflowX: "auto" }}>
                  <table className="ui-table" style={{ width: "100%" }}>
                    <thead>
                      <tr>
                        <th>Ürün</th>
                        <th>Adet</th>
                        <th>Satış Fiyatı</th>
                        <th>Birim Maliyet</th>
                        <th>Katkı Payı</th>
                        <th>Sınıf</th>
                      </tr>
                    </thead>
                    <tbody>
                      {menuMatrix.map((m) => (
                        <tr key={m.posMenuItemId}>
                          <td>{m.name}</td>
                          <td className="tabular-nums">{m.unitsSold}</td>
                          <td className="tabular-nums">
                            {formatMoneyMinor(m.sellingPriceMinor, "TRY", locale)}
                          </td>
                          <td className="tabular-nums">
                            {formatMoneyMinor(m.unitCostMinor, "TRY", locale)}
                          </td>
                          <td className="tabular-nums">
                            {formatMoneyMinor(m.unitMarginMinor, "TRY", locale)}
                          </td>
                          <td>
                            <StatusBadge tone={CATEGORY_TONE[m.category]} label={m.category} />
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
      </div>

      <ReasonDialog
        open={wasteDialogOpen}
        title={t.fbCost.actions.waste}
        description="Zayi / ikram / personel yemeği çıkışı değişmez stok defterine ve audit log'a yazılır."
        confirmLabel="Kaydet"
        onCancel={() => setWasteDialogOpen(false)}
        onConfirm={handleRecordSpecialMovement}
      />
    </AppShell>
  );
}
