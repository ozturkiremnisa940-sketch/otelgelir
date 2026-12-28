"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE4_DEMO_DATA, PHASE5_DEMO_DATA } from "@/data/seed";
import { computeDailyInventory } from "@/domain/pms/inventory";
import { createGuestProfile, mergeGuestProfiles } from "@/domain/pms/guest";
import {
  calculateNightlyRates,
  calculateNetPickup,
  computeMovedOrExtendedDates,
  filterArrivals,
  filterDepartures,
  filterInHouse
} from "@/domain/pms/reservation";
import type {
  GuestProfile,
  Reservation,
  ReservationChangeHistoryEntry,
  ReservationStatus
} from "@/domain/pms/types";
import { addDaysToBusinessDate } from "@/domain/shared/business-date";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { StateView } from "@/ui/components/StateView";
import { EmptyState, KpiCard, SidePanel, StatusBadge, useToast } from "@/ui/components/kit";
import { TapeChart } from "@/ui/components/pms/TapeChart";
import { NewReservationWizard } from "@/ui/components/pms/NewReservationWizard";
import { formatMoneyMinor } from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";

type PmsTab = "tapeChart" | "lists" | "inventory" | "guests";

export default function PmsPage() {
  const { locale } = useTheme();
  const t = getMessages(locale).pms;
  const { notify } = useToast();

  const [authorized] = useState(true);
  const [loading] = useState(false);
  const [activeTab, setActiveTab] = useState<PmsTab>("tapeChart");
  const [activePropertyId, setActivePropertyId] = useState<string>(PHASE2_SEED.properties[0]!.id);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

  const businessDate = PHASE5_DEMO_DATA.businessDate;
  const [reservations, setReservations] = useState<readonly Reservation[]>(
    PHASE5_DEMO_DATA.reservations
  );
  const [guests, setGuests] = useState<readonly GuestProfile[]>(PHASE5_DEMO_DATA.guests);
  const [changeHistory, setChangeHistory] = useState<readonly ReservationChangeHistoryEntry[]>(
    PHASE5_DEMO_DATA.changeHistory
  );
  const [overbookingLimits, setOverbookingLimits] = useState<Record<string, number>>({
    STD: 1,
    DLX: 0,
    SUI: 0
  });

  const propRoomTypes = useMemo(
    () => PHASE5_DEMO_DATA.roomTypes.filter((rt) => rt.propertyId === activePropertyId),
    [activePropertyId]
  );
  const propRooms = useMemo(
    () => PHASE5_DEMO_DATA.rooms.filter((rm) => rm.propertyId === activePropertyId),
    [activePropertyId]
  );
  const propReservations = useMemo(
    () => reservations.filter((r) => r.propertyId === activePropertyId),
    [reservations, activePropertyId]
  );
  const propGuests = useMemo(
    () => guests.filter((g) => g.propertyId === activePropertyId && g.mergedIntoGuestId === null),
    [guests, activePropertyId]
  );
  const propRatePlans = useMemo(
    () => PHASE5_DEMO_DATA.ratePlans.filter((rp) => rp.propertyId === activePropertyId),
    [activePropertyId]
  );

  const arrivals = useMemo(
    () => filterArrivals(propReservations, businessDate),
    [propReservations, businessDate]
  );
  const departures = useMemo(
    () => filterDepartures(propReservations, businessDate),
    [propReservations, businessDate]
  );
  const inHouse = useMemo(
    () => filterInHouse(propReservations, businessDate),
    [propReservations, businessDate]
  );

  const dailyInventory = useMemo(
    () =>
      propRoomTypes.map((rt) =>
        computeDailyInventory({
          tenantId: PHASE2_SEED.tenants[0]!.id,
          propertyId: activePropertyId,
          businessDate,
          roomType: rt,
          rooms: propRooms,
          activeReservations: propReservations,
          overbookingLimitOverride: overbookingLimits[rt.code]
        })
      ),
    [propRoomTypes, activePropertyId, businessDate, propRooms, propReservations, overbookingLimits]
  );

  const totalAvailableToSell = useMemo(
    () => dailyInventory.reduce((sum, item) => sum + Math.max(0, item.availableToSell), 0),
    [dailyInventory]
  );

  const pickupSummary = useMemo(
    () => calculateNetPickup(changeHistory, businessDate),
    [changeHistory, businessDate]
  );

  const handleStatusChange = (resId: string, nextStatus: ReservationStatus) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === resId ? { ...r, status: nextStatus, version: r.version + 1 } : r))
    );
    setSelectedReservation((prev) =>
      prev && prev.id === resId ? { ...prev, status: nextStatus } : prev
    );
    notify(`Rezervasyon durumu güncellendi: ${nextStatus}`, "success");
  };

  const handleMoveOrExtend = (params: {
    readonly reservationId: string;
    readonly shiftDays?: number;
    readonly extendNights?: number;
    readonly targetRoomId?: string;
  }) => {
    try {
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== params.reservationId) return r;
          const nextDates = computeMovedOrExtendedDates({
            checkInDate: r.checkInDate,
            checkOutDate: r.checkOutDate,
            shiftDays: params.shiftDays,
            extendNights: params.extendNights
          });
          const ratePlan =
            propRatePlans.find((rp) => rp.code === r.ratePlanCode) ?? propRatePlans[0]!;
          const pricing = calculateNightlyRates({
            checkInDate: nextDates.checkInDate,
            checkOutDate: nextDates.checkOutDate,
            ratePlan
          });
          const targetRoom = params.targetRoomId
            ? propRooms.find((rm) => rm.id === params.targetRoomId)
            : undefined;
          return {
            ...r,
            checkInDate: nextDates.checkInDate,
            checkOutDate: nextDates.checkOutDate,
            nights: pricing.nights,
            nightlyRates: pricing.nightlyRates,
            totalAmountMinor: pricing.totalAmountMinor,
            assignedRoomId: targetRoom ? targetRoom.id : r.assignedRoomId,
            assignedRoomNumber: targetRoom ? targetRoom.roomNumber : r.assignedRoomNumber,
            version: r.version + 1
          };
        })
      );
      notify("Rezervasyon tarih/oda bilgisi güncellendi.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Taşıma/uzatma başarısız.", "error");
    }
  };

  const handleMergeDuplicateGuest = (primaryId: string, duplicateId: string) => {
    const primary = guests.find((g) => g.id === primaryId);
    const duplicate = guests.find((g) => g.id === duplicateId);
    if (!primary || !duplicate) return;
    const { mergedPrimary, archivedDuplicate } = mergeGuestProfiles(primary, duplicate);
    setGuests((prev) =>
      prev.map((g) => {
        if (g.id === mergedPrimary.id) return mergedPrimary;
        if (g.id === archivedDuplicate.id) return archivedDuplicate;
        return g;
      })
    );
    notify("Mükerrer misafir profili birleştirildi.", "success");
  };

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <StateView loading={loading} authorized={authorized} empty={false}>
        <div style={{ display: "grid", gap: "1rem" }}>
          <header
            className="ui-card"
            style={{
              background: "linear-gradient(135deg, #2563EB, #1D4ED8)",
              color: "#ffffff",
              padding: "1.25rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "1rem"
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: "1.35rem" }}>{t.title}</h1>
              <p style={{ margin: "0.25rem 0 0", opacity: 0.9 }}>{t.subtitle}</p>
            </div>
            <button
              type="button"
              className="ui-btn"
              style={{
                backgroundColor: "#ffffff",
                color: "#1D4ED8",
                fontWeight: 700,
                minHeight: "44px"
              }}
              onClick={() => setWizardOpen(true)}
            >
              + {t.newReservation}
            </button>
          </header>

          <section
            style={{
              display: "grid",
              gap: "1rem",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))"
            }}
          >
            <KpiCard
              title={t.kpis.arrivals}
              value={String(arrivals.length)}
              delta="Bugün"
              formula="check_in = iş günü"
            />
            <KpiCard
              title={t.kpis.departures}
              value={String(departures.length)}
              delta="Bugün"
              formula="check_out = iş günü"
            />
            <KpiCard
              title={t.kpis.inHouse}
              value={String(inHouse.length)}
              delta="Aktif"
              formula="CHECKED_IN"
            />
            <KpiCard
              title={t.kpis.availableToSell}
              value={String(totalAvailableToSell)}
              delta={`Pickup +${pickupSummary.netRoomNights}G`}
              formula="Satılabilir + Overbooking - Satılan"
            />
          </section>

          <nav
            aria-label="PMS Sekmeleri"
            style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
          >
            {(["tapeChart", "lists", "inventory", "guests"] as const).map((tabKey) => (
              <button
                key={tabKey}
                type="button"
                className={activeTab === tabKey ? "ui-btn ui-btn-primary" : "ui-btn ui-btn-ghost"}
                onClick={() => setActiveTab(tabKey)}
                style={{ minHeight: "44px" }}
              >
                {t.tabs[tabKey]}
              </button>
            ))}
          </nav>

          {activeTab === "tapeChart" &&
            (propRooms.length === 0 ? (
              <EmptyState
                title="Bu tesis için fiziksel oda bulunamadı"
                description="Yönetim modülünden oda ekleyin."
              />
            ) : (
              <TapeChart
                startDate={addDaysToBusinessDate(businessDate, -1)}
                rooms={propRooms}
                reservations={propReservations}
                locale={locale}
                keyboardHint={t.keyboardHint}
                onSelectReservation={setSelectedReservation}
                onMoveOrExtend={handleMoveOrExtend}
              />
            ))}

          {activeTab === "lists" && (
            <div
              style={{
                display: "grid",
                gap: "1rem",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))"
              }}
            >
              {[
                {
                  title: t.lists.arrivals,
                  items: arrivals,
                  actionLabel: "Check-In",
                  nextStatus: "CHECKED_IN" as const
                },
                {
                  title: t.lists.departures,
                  items: departures,
                  actionLabel: "Check-Out",
                  nextStatus: "CHECKED_OUT" as const
                },
                { title: t.lists.inHouse, items: inHouse, actionLabel: null, nextStatus: null }
              ].map((group) => (
                <div key={group.title} className="ui-card" style={{ padding: "1rem" }}>
                  <h2 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>
                    {group.title} ({group.items.length})
                  </h2>
                  {group.items.length === 0 ? (
                    <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
                      Kayıt yok.
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "0.5rem" }}>
                      {group.items.map((res) => (
                        <div
                          key={res.id}
                          style={{
                            padding: "0.65rem",
                            border: "1px solid var(--color-border)",
                            borderRadius: "8px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "0.5rem"
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 600 }}>{res.guestName}</div>
                            <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                              {res.confirmationCode} · Oda {res.assignedRoomNumber ?? "Atanmadı"} (
                              {res.roomTypeCode})
                            </div>
                          </div>
                          {group.actionLabel && group.nextStatus && (
                            <button
                              type="button"
                              className="ui-btn ui-btn-primary"
                              style={{ minHeight: "44px" }}
                              onClick={() => handleStatusChange(res.id, group.nextStatus)}
                            >
                              {group.actionLabel}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeTab === "inventory" && (
            <div className="ui-card" style={{ padding: "1rem", overflowX: "auto" }}>
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Oda Tipi</th>
                    <th>Fiziksel</th>
                    <th>Bakım (OOO/OOS)</th>
                    <th>Satılabilir</th>
                    <th>Satılan</th>
                    <th>Overbooking Limiti</th>
                    <th>Kalan</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyInventory.map((inv) => (
                    <tr key={inv.roomTypeCode} className="tabular-nums">
                      <td>{inv.roomTypeCode}</td>
                      <td>{inv.physicalCount}</td>
                      <td>{inv.outOfOrderCount}</td>
                      <td>{inv.sellableCount}</td>
                      <td>{inv.soldCount}</td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          aria-label={`${inv.roomTypeCode} overbooking limiti`}
                          className="ui-input"
                          style={{ width: "80px" }}
                          value={inv.overbookingLimit}
                          onChange={(e) =>
                            setOverbookingLimits((prev) => ({
                              ...prev,
                              [inv.roomTypeCode]: Math.max(0, Number(e.target.value))
                            }))
                          }
                        />
                      </td>
                      <td>
                        <StatusBadge
                          tone={inv.availableToSell > 0 ? "success" : "danger"}
                          label={String(inv.availableToSell)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "guests" && (
            <div style={{ display: "grid", gap: "1rem" }}>
              <div className="ui-card" style={{ padding: "1rem" }}>
                <h2 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>
                  Misafir Profilleri & KVKK
                </h2>
                <div style={{ display: "grid", gap: "0.5rem" }}>
                  {propGuests.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        padding: "0.75rem",
                        border: "1px solid var(--color-border)",
                        borderRadius: "8px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "0.5rem"
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          {g.fullName} · <StatusBadge tone="info" label={g.vipLevel} />
                        </div>
                        <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
                          {g.email} · {g.phone} · Konaklama: {g.stayHistory.length} · KVKK:{" "}
                          {g.kvkkConsentGiven ? "Onaylı" : "Eksik"}
                        </div>
                      </div>
                      {g.id === "64000000-0000-4000-8000-000000000003" && (
                        <button
                          type="button"
                          className="ui-btn ui-btn-ghost"
                          style={{ minHeight: "44px" }}
                          onClick={() =>
                            handleMergeDuplicateGuest("64000000-0000-4000-8000-000000000001", g.id)
                          }
                        >
                          Emre Karahan ile Birleştir
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <SidePanel
          open={Boolean(selectedReservation)}
          title={
            selectedReservation
              ? `${selectedReservation.confirmationCode} — ${selectedReservation.guestName}`
              : ""
          }
          onClose={() => setSelectedReservation(null)}
        >
          {selectedReservation && (
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <div>
                <StatusBadge tone="info" label={selectedReservation.status} />{" "}
                <span style={{ fontSize: "0.85rem" }}>
                  {selectedReservation.channel} · {selectedReservation.segment}
                </span>
              </div>
              <div className="tabular-nums" style={{ fontSize: "0.875rem" }}>
                Tarih: {selectedReservation.checkInDate} → {selectedReservation.checkOutDate} (
                {selectedReservation.nights} gece)
              </div>
              <div className="tabular-nums" style={{ fontSize: "0.875rem" }}>
                Toplam:{" "}
                {formatMoneyMinor(
                  selectedReservation.totalAmountMinor,
                  selectedReservation.currency,
                  locale
                )}
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {selectedReservation.status === "CONFIRMED" && (
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    onClick={() => handleStatusChange(selectedReservation.id, "CHECKED_IN")}
                  >
                    Check-In
                  </button>
                )}
                {selectedReservation.status === "CHECKED_IN" && (
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    onClick={() => handleStatusChange(selectedReservation.id, "CHECKED_OUT")}
                  >
                    Check-Out
                  </button>
                )}
                {(selectedReservation.status === "OPTION" ||
                  selectedReservation.status === "CONFIRMED") && (
                  <button
                    type="button"
                    className="ui-btn ui-btn-ghost"
                    onClick={() => handleStatusChange(selectedReservation.id, "CANCELLED")}
                  >
                    İptal Et
                  </button>
                )}
              </div>
            </div>
          )}
        </SidePanel>

        <NewReservationWizard
          open={wizardOpen}
          defaultCheckIn={businessDate}
          roomTypes={propRoomTypes}
          rooms={propRooms}
          guests={propGuests}
          ratePlans={propRatePlans}
          locale={locale}
          labels={t.wizard}
          onClose={() => setWizardOpen(false)}
          onSubmit={(payload) => {
            const ratePlan =
              propRatePlans.find((rp) => rp.code === payload.ratePlanCode) ?? propRatePlans[0]!;
            const pricing = calculateNightlyRates({
              checkInDate: payload.checkInDate,
              checkOutDate: payload.checkOutDate,
              ratePlan
            });

            let guestId = payload.guestId ?? "";
            let guestName = propGuests.find((g) => g.id === guestId)?.fullName ?? "Yeni Misafir";

            if (!guestId && payload.newGuest) {
              const createdGuest = createGuestProfile({
                id: crypto.randomUUID(),
                tenantId: PHASE2_SEED.tenants[0]!.id,
                propertyId: activePropertyId,
                fullName: payload.newGuest.fullName,
                email: payload.newGuest.email,
                phone: payload.newGuest.phone,
                nationality: "TR",
                idNumberMasked: "***",
                kvkkConsentGiven: payload.newGuest.kvkkConsentGiven
              });
              setGuests((prev) => [...prev, createdGuest]);
              guestId = createdGuest.id;
              guestName = createdGuest.fullName;
            }

            const assignedRoom = payload.assignedRoomId
              ? propRooms.find((rm) => rm.id === payload.assignedRoomId)
              : undefined;

            const newRes: Reservation = {
              id: crypto.randomUUID(),
              tenantId: PHASE2_SEED.tenants[0]!.id,
              propertyId: activePropertyId,
              confirmationCode: `RES-2026-${Math.floor(5100 + Math.random() * 899)}`,
              status: payload.status,
              channel: payload.channel,
              segment: payload.segment,
              roomTypeCode: payload.roomTypeCode,
              assignedRoomId: assignedRoom?.id ?? null,
              assignedRoomNumber: assignedRoom?.roomNumber ?? null,
              guestId,
              guestName,
              groupBlockId: null,
              checkInDate: payload.checkInDate,
              checkOutDate: payload.checkOutDate,
              nights: pricing.nights,
              adults: payload.adults,
              children: payload.children,
              ratePlanCode: ratePlan.code,
              nightlyRates: pricing.nightlyRates,
              totalAmountMinor: pricing.totalAmountMinor,
              currency: pricing.currency,
              deposit: {
                requiredMinor: 0,
                paidMinor: 0,
                currency: pricing.currency,
                status: "NOT_REQUIRED"
              },
              cancellationPolicy: ratePlan.cancellationPolicy,
              penaltyAppliedMinor: 0,
              optionExpiresAt: null,
              notes: null,
              version: 1,
              createdAt: new Date(),
              updatedAt: new Date()
            };

            setReservations((prev) => [...prev, newRes]);
            setChangeHistory((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                tenantId: newRes.tenantId,
                propertyId: newRes.propertyId,
                reservationId: newRes.id,
                changeType: "CREATED",
                changedAt: new Date(),
                businessDate,
                previousStatus: null,
                newStatus: newRes.status,
                previousNights: 0,
                newNights: newRes.nights,
                previousAmountMinor: 0,
                newAmountMinor: newRes.totalAmountMinor,
                nightsDelta: newRes.nights,
                amountDeltaMinor: newRes.totalAmountMinor,
                actorUserId: PHASE4_DEMO_DATA.users[0]!.userId,
                reason: null
              }
            ]);
            notify(`Rezervasyon oluşturuldu: ${newRes.confirmationCode}`, "success");
          }}
        />
      </StateView>
    </AppShell>
  );
}
