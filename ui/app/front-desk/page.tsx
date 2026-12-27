"use client";

import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE5_DEMO_DATA } from "@/data/seed";
import {
  assertCanCheckOutWithBalance,
  assertRoomReadyForCheckIn,
  maskDocumentNumber
} from "@/domain/pms/front-desk";
import { computeDailyInventory } from "@/domain/pms/inventory";
import {
  NIGHT_AUDIT_STEPS,
  buildNightAuditPostingKey,
  findNightAuditBlockers
} from "@/domain/pms/night-audit";
import { filterArrivals, filterDepartures, filterInHouse } from "@/domain/pms/reservation";
import type {
  FolioBalanceSummary,
  HousekeepingTask,
  IdDocumentType,
  KbsSubmission,
  LostAndFoundItem,
  MaintenanceWorkOrder,
  NightAuditRun,
  PhysicalRoomStatus,
  PmsPhysicalRoom,
  Reservation
} from "@/domain/pms/types";
import { addDaysToBusinessDate } from "@/domain/shared/business-date";
import { StateView } from "@/ui/components/StateView";
import { useTheme } from "@/ui/components/ThemeProvider";
import {
  EmptyState,
  KpiCard,
  SidePanel,
  StatusBadge,
  useToast
} from "@/ui/components/kit";
import { AppShell } from "@/ui/components/shell/AppShell";
import type { BusinessDate } from "@/domain/shared/business-date";
import { formatBusinessDate, formatMoneyMinor } from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";

type FrontDeskTab =
  | "overview"
  | "housekeeping"
  | "maintenance"
  | "lostFound"
  | "kbs"
  | "nightAudit";

export default function FrontDeskPage() {
  const { locale } = useTheme();
  const t = getMessages(locale).frontDesk;
  const { notify } = useToast();

  const [authorized] = useState(true);
  const [loading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FrontDeskTab>("overview");
  const [activePropertyId, setActivePropertyId] = useState<string>(
    PHASE2_SEED.properties[0]!.id
  );
  const [businessDate, setBusinessDate] = useState<BusinessDate>(PHASE5_DEMO_DATA.businessDate);

  const [rooms, setRooms] = useState<readonly PmsPhysicalRoom[]>(PHASE5_DEMO_DATA.rooms);
  const [reservations, setReservations] = useState<readonly Reservation[]>(
    PHASE5_DEMO_DATA.reservations
  );
  const [foliosByRes, _setFoliosByRes] = useState<Record<string, FolioBalanceSummary>>({});
  const [hkTasks, setHkTasks] = useState<readonly HousekeepingTask[]>(() =>
    PHASE5_DEMO_DATA.rooms
      .filter((r) => r.status === "DIRTY")
      .map((r) => ({
        id: `hk-${r.id}`,
        tenantId: r.tenantId,
        propertyId: r.propertyId,
        roomId: r.id,
        roomNumber: r.roomNumber,
        floor: r.floor,
        zone: r.zone,
        taskType: "CHECKOUT_CLEAN",
        priority: "HIGH",
        status: "PENDING",
        assignedToUserId: null,
        assignedToName: "Elif Yılmaz",
        notes: "Check-out sonrası standart temizlik",
        photoAttachments: [],
        createdAt: new Date("2026-06-15T08:00:00Z"),
        completedAt: null,
        inspectedBy: null,
        version: 1
      }))
  );
  const [workOrders, setWorkOrders] = useState<readonly MaintenanceWorkOrder[]>([]);
  const [lostItems, setLostItems] = useState<readonly LostAndFoundItem[]>([]);
  const [kbsList, setKbsList] = useState<readonly KbsSubmission[]>([]);
  const [nightAuditRun, setNightAuditRun] = useState<NightAuditRun | null>(null);

  // Check-in / Check-out / Walk-in yan panel durumları
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);
  const [checkInRoomId, setCheckInRoomId] = useState<string>("");
  const [idType, setIdType] = useState<IdDocumentType>("TCKN");
  const [idNumber, setIdNumber] = useState<string>("12345678901");
  const [earlyCheckIn, setEarlyCheckIn] = useState(false);
  const [lateCheckOut, setLateCheckOut] = useState(false);
  const [moveTargetRoomId, setMoveTargetRoomId] = useState<string>("");
  const [moveReason, setMoveReason] = useState<string>("Misafir talebi (üst kat)");
  const [extendNights, setExtendNights] = useState<number>(1);

  // Housekeeping & Bakım & Kayıp Eşya formları
  const [hkFloorFilter, setHkFloorFilter] = useState<string>("ALL");
  const [woRoomId, setWoRoomId] = useState<string>("");
  const [woTitle, setWoTitle] = useState<string>("");
  const [woBlocksOoo, setWoBlocksOoo] = useState<boolean>(true);
  const [lfLocation, setLfLocation] = useState<string>("");
  const [lfItemName, setLfItemName] = useState<string>("");

  const propRooms = useMemo(
    () => rooms.filter((r) => r.propertyId === activePropertyId),
    [rooms, activePropertyId]
  );
  const propRoomTypes = useMemo(
    () => PHASE5_DEMO_DATA.roomTypes.filter((rt) => rt.propertyId === activePropertyId),
    [activePropertyId]
  );
  const propReservations = useMemo(
    () => reservations.filter((r) => r.propertyId === activePropertyId),
    [reservations, activePropertyId]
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
          activeReservations: propReservations
        })
      ),
    [propRoomTypes, activePropertyId, businessDate, propRooms, propReservations]
  );

  const sellableRooms = dailyInventory.reduce((s, d) => s + d.sellableCount, 0);
  const soldRooms = dailyInventory.reduce((s, d) => s + d.soldCount, 0);
  const occupancyPct = sellableRooms > 0 ? Math.round((soldRooms / sellableRooms) * 100) : 0;
  const readyRoomsCount = propRooms.filter(
    (r) => r.status === "CLEAN" || r.status === "INSPECTED"
  ).length;
  const oooRoomsCount = propRooms.filter((r) => r.status === "OOO" || r.status === "OOS").length;

  const propHkTasks = useMemo(
    () =>
      hkTasks.filter(
        (task) =>
          task.propertyId === activePropertyId &&
          (hkFloorFilter === "ALL" || String(task.floor) === hkFloorFilter)
      ),
    [hkTasks, activePropertyId, hkFloorFilter]
  );

  const handleCheckIn = (res: Reservation) => {
    try {
      const targetRoom = propRooms.find((r) => r.id === (checkInRoomId || res.assignedRoomId));
      if (!targetRoom) {
        notify("Lütfen check-in için hazır bir oda seçin.", "error");
        return;
      }
      assertRoomReadyForCheckIn(targetRoom);
      const masked = maskDocumentNumber(idNumber);
      const updated: Reservation = {
        ...res,
        status: "CHECKED_IN",
        assignedRoomId: targetRoom.id,
        assignedRoomNumber: targetRoom.roomNumber,
        version: res.version + 1
      };
      setReservations((prev) => prev.map((r) => (r.id === res.id ? updated : r)));
      setSelectedRes(updated);

      const kbs: KbsSubmission = {
        id: `kbs-${Date.now()}`,
        tenantId: res.tenantId,
        propertyId: res.propertyId,
        reservationId: res.id,
        guestId: res.guestId,
        roomNumber: targetRoom.roomNumber,
        submissionType: "CHECK_IN",
        status: "ACKNOWLEDGED",
        idType,
        idNumberMasked: masked,
        payloadSummary: { confirmationCode: res.confirmationCode, roomNumber: targetRoom.roomNumber },
        externalReference: `KBS-IST-${res.confirmationCode}-CHECK_IN`,
        errorMessage: null,
        submittedAt: new Date(),
        createdAt: new Date(),
        version: 1
      };
      setKbsList((prev) => [kbs, ...prev]);
      notify(`${res.confirmationCode} check-in tamamlandı (Oda ${targetRoom.roomNumber}).`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Check-in hatası", "error");
    }
  };

  const handleCheckOut = (res: Reservation) => {
    try {
      const folio: FolioBalanceSummary = foliosByRes[res.id] ?? {
        reservationId: res.id,
        chargesMinor: res.totalAmountMinor,
        paymentsMinor: res.totalAmountMinor,
        balanceMinor: 0,
        currency: res.currency,
        hasOpenItems: false
      };
      assertCanCheckOutWithBalance(folio, false);

      const updated: Reservation = {
        ...res,
        status: "CHECKED_OUT",
        version: res.version + 1
      };
      setReservations((prev) => prev.map((r) => (r.id === res.id ? updated : r)));
      setSelectedRes(updated);

      if (res.assignedRoomId) {
        setRooms((prev) =>
          prev.map((rm) =>
            rm.id === res.assignedRoomId ? { ...rm, status: "DIRTY", version: rm.version + 1 } : rm
          )
        );
        const targetRoom = propRooms.find((rm) => rm.id === res.assignedRoomId);
        if (targetRoom) {
          setHkTasks((prev) => [
            {
              id: `hk-${Date.now()}`,
              tenantId: res.tenantId,
              propertyId: res.propertyId,
              roomId: targetRoom.id,
              roomNumber: targetRoom.roomNumber,
              floor: targetRoom.floor,
              zone: targetRoom.zone,
              taskType: "CHECKOUT_CLEAN",
              priority: "HIGH",
              status: "PENDING",
              assignedToUserId: null,
              assignedToName: null,
              notes: `Check-out (${res.confirmationCode})`,
              photoAttachments: [],
              createdAt: new Date(),
              completedAt: null,
              inspectedBy: null,
              version: 1
            },
            ...prev
          ]);
        }
      }
      notify(`${res.confirmationCode} check-out tamamlandı; oda kirli işaretlendi.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Check-out hatası", "error");
    }
  };

  const handleMoveRoom = (res: Reservation) => {
    try {
      const target = propRooms.find((r) => r.id === moveTargetRoomId);
      if (!target) {
        notify("Hedef oda seçin.", "error");
        return;
      }
      assertRoomReadyForCheckIn(target);
      const prevRoomId = res.assignedRoomId;
      const updated: Reservation = {
        ...res,
        assignedRoomId: target.id,
        assignedRoomNumber: target.roomNumber,
        version: res.version + 1
      };
      setReservations((prev) => prev.map((r) => (r.id === res.id ? updated : r)));
      setSelectedRes(updated);
      if (prevRoomId) {
        setRooms((prev) =>
          prev.map((rm) =>
            rm.id === prevRoomId ? { ...rm, status: "DIRTY", version: rm.version + 1 } : rm
          )
        );
      }
      notify(`Oda değiştirildi: ${target.roomNumber} (${moveReason})`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Oda değiştirme hatası", "error");
    }
  };

  const handleExtendStay = (res: Reservation) => {
    if (extendNights <= 0) return;
    const nextCheckOut = addDaysToBusinessDate(res.checkOutDate, extendNights);
    const updated: Reservation = {
      ...res,
      checkOutDate: nextCheckOut,
      nights: res.nights + extendNights,
      version: res.version + 1
    };
    setReservations((prev) => prev.map((r) => (r.id === res.id ? updated : r)));
    setSelectedRes(updated);
    notify(`Konaklama ${extendNights} gece uzatıldı (Yeni çıkış: ${nextCheckOut}).`, "success");
  };

  const handleAdvanceHkTask = (task: HousekeepingTask) => {
    const nextStatus =
      task.status === "PENDING"
        ? "IN_PROGRESS"
        : task.status === "IN_PROGRESS"
          ? "COMPLETED"
          : task.status === "COMPLETED"
            ? "INSPECTED"
            : task.status;
    if (nextStatus === task.status) return;

    setHkTasks((prev) =>
      prev.map((item) =>
        item.id === task.id
          ? { ...item, status: nextStatus, version: item.version + 1 }
          : item
      )
    );
    const roomStatus: PhysicalRoomStatus | null =
      nextStatus === "COMPLETED" ? "CLEAN" : nextStatus === "INSPECTED" ? "INSPECTED" : null;
    if (roomStatus) {
      setRooms((prev) =>
        prev.map((rm) =>
          rm.id === task.roomId ? { ...rm, status: roomStatus, version: rm.version + 1 } : rm
        )
      );
    }
    notify(`Oda ${task.roomNumber} HK durumu: ${nextStatus}`, "success");
  };

  const handleCreateWorkOrder = () => {
    const room = propRooms.find((r) => r.id === woRoomId);
    if (!room || !woTitle.trim()) {
      notify("Oda ve arıza başlığı zorunludur.", "error");
      return;
    }
    const wo: MaintenanceWorkOrder = {
      id: `wo-${Date.now()}`,
      tenantId: room.tenantId,
      propertyId: room.propertyId,
      roomId: room.id,
      roomNumber: room.roomNumber,
      title: woTitle.trim(),
      description: "Resepsiyon / HK tarafından açıldı",
      category: "OTHER",
      priority: woBlocksOoo ? "URGENT" : "NORMAL",
      status: "OPEN",
      blocksRoomAsOoo: woBlocksOoo,
      photoUrls: [],
      reportedBy: "user-frontdesk",
      assignedTo: "Teknik Ekip",
      createdAt: new Date(),
      resolvedAt: null,
      version: 1
    };
    setWorkOrders((prev) => [wo, ...prev]);
    if (woBlocksOoo) {
      setRooms((prev) =>
        prev.map((rm) =>
          rm.id === room.id ? { ...rm, status: "OOO", version: rm.version + 1 } : rm
        )
      );
    }
    setWoTitle("");
    notify(
      `İş emri açıldı${woBlocksOoo ? " (Oda OOO olarak envanterden düşüldü)" : ""}.`,
      "success"
    );
  };

  const handleRecordLostItem = () => {
    if (!lfLocation.trim() || !lfItemName.trim()) {
      notify("Bulunan yer ve eşya adı zorunludur.", "error");
      return;
    }
    const item: LostAndFoundItem = {
      id: `lf-${Date.now()}`,
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: activePropertyId,
      roomId: null,
      roomNumber: null,
      foundLocation: lfLocation.trim(),
      itemName: lfItemName.trim(),
      description: "",
      category: "GENERAL",
      status: "FOUND",
      foundBy: "user-frontdesk",
      foundAt: new Date(),
      claimedByGuestName: null,
      claimedAt: null,
      notes: null,
      version: 1
    };
    setLostItems((prev) => [item, ...prev]);
    setLfLocation("");
    setLfItemName("");
    notify("Kayıp eşya kaydedildi.", "success");
  };

  const handleRunNightAudit = () => {
    if (nightAuditRun?.status === "COMPLETED" && nightAuditRun.businessDate === businessDate) {
      notify("Bu iş günü için gece denetimi zaten tamamlandı (çift kayıt yok).", "info");
      return;
    }

    const foliosMap = new Map(Object.entries(foliosByRes));
    const blockers = findNightAuditBlockers({
      businessDate,
      reservations: propReservations,
      foliosByReservationId: foliosMap
    });
    if (blockers.length > 0) {
      notify(blockers[0]!.message, "error");
      return;
    }

    let postedCount = 0;
    let postedMinor = 0;
    const keys: string[] = ["STEP:CHECK_OPEN_ITEMS", "STEP:POST_ROOM_CHARGES"];

    for (const res of propReservations) {
      if (res.status !== "CHECKED_IN") continue;
      const nightly = res.nightlyRates.find((n) => n.businessDate === businessDate);
      if (!nightly) continue;
      keys.push(
        buildNightAuditPostingKey({
          propertyId: activePropertyId,
          businessDate,
          type: "ROOM_CHARGE",
          reservationId: res.id
        })
      );
      postedCount += 1;
      postedMinor += nightly.totalMinor;
    }

    keys.push("STEP:PROCESS_NO_SHOWS", "STEP:CLOSE_BUSINESS_DATE");
    const nextDate = addDaysToBusinessDate(businessDate, 1);

    setNightAuditRun({
      id: `na-${Date.now()}`,
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: activePropertyId,
      businessDate,
      status: "COMPLETED",
      currentStep: "CLOSE_BUSINESS_DATE",
      completedStepKeys: keys,
      postedRoomChargesCount: postedCount,
      postedRoomChargesMinor: postedMinor,
      noShowProcessedCount: 0,
      currency: "TRY",
      startedBy: "user-frontdesk",
      startedAt: new Date(),
      completedAt: new Date(),
      lastError: null,
      version: 1
    });
    setBusinessDate(nextDate);
    notify(`Gece denetimi tamamlandı. Yeni iş günü: ${nextDate}`, "success");
  };

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      <StateView
        isLoading={loading}
        isAuthorized={authorized}
        errorMessage={errorMessage}
        onRetry={() => setErrorMessage(null)}
      >
        <div style={{ display: "grid", gap: "1.25rem" }}>
          {/* Modül Başlığı */}
          <section
            className="ui-card"
            style={{
              borderLeft: "4px solid var(--color-primary)",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem"
            }}
          >
            <div>
              <h1 style={{ margin: "0 0 0.25rem 0", fontSize: "1.35rem" }}>{t.title}</h1>
              <p style={{ margin: 0, color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                {t.subtitle} — {formatBusinessDate(businessDate, locale)}
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="ui-btn ui-btn-primary"
                onClick={() => setActiveTab("nightAudit")}
              >
                {t.tabs.nightAudit}
              </button>
            </div>
          </section>

          {/* 4 KPI Kartı */}
          <section className="ui-grid-kpi" aria-label="Resepsiyon KPI">
            <KpiCard
              title="Doluluk (OCC)"
              value={`%${occupancyPct}`}
              delta={`${soldRooms}/${sellableRooms} oda`}
              deltaDirection="up"
              formula="Satılan / Satılabilir Oda (OOO düşülmüş)"
              featured
              locale={locale}
            />
            <KpiCard
              title="Bugün Geliş"
              value={String(arrivals.length)}
              delta="Check-in bekliyor"
              deltaDirection="flat"
              locale={locale}
            />
            <KpiCard
              title="Bugün Gidiş"
              value={String(departures.length)}
              delta={`${inHouse.length} içeride`}
              deltaDirection="flat"
              locale={locale}
            />
            <KpiCard
              title="Hazır / Kapalı Oda"
              value={`${readyRoomsCount} / ${propRooms.length}`}
              delta={`${oooRoomsCount} OOO/OOS`}
              deltaDirection={oooRoomsCount > 0 ? "down" : "up"}
              locale={locale}
            />
          </section>

          {/* Sekme Çubuğu */}
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }} role="tablist">
            {(
              [
                "overview",
                "housekeeping",
                "maintenance",
                "lostFound",
                "kbs",
                "nightAudit"
              ] as const
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                className={`ui-btn ${activeTab === tab ? "ui-btn-primary" : "ui-btn-secondary"}`}
                onClick={() => setActiveTab(tab)}
              >
                {t.tabs[tab]}
              </button>
            ))}
          </div>

          {/* 1. Resepsiyon Özeti */}
          {activeTab === "overview" && (
            <div style={{ display: "grid", gap: "1rem" }}>
              <section className="ui-card">
                <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
                  Bugün İlgilenmen Gerekenler ({arrivals.length + departures.length})
                </h2>
                {arrivals.length === 0 && departures.length === 0 ? (
                  <EmptyState title={t.empty} />
                ) : (
                  <div style={{ display: "grid", gap: "0.6rem" }}>
                    {arrivals.map((r) => (
                      <div
                        key={r.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "0.65rem",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--color-border)"
                        }}
                      >
                        <div>
                          <strong>{r.confirmationCode}</strong> — {r.guestName} ({r.roomTypeCode})
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                          <StatusBadge tone="info" label={r.status} />
                          <button
                            type="button"
                            className="ui-btn ui-btn-primary"
                            onClick={() => {
                              setSelectedRes(r);
                              setCheckInRoomId(
                                r.assignedRoomId ??
                                  propRooms.find(
                                    (rm) =>
                                      rm.roomTypeCode === r.roomTypeCode &&
                                      (rm.status === "CLEAN" || rm.status === "INSPECTED")
                                  )?.id ??
                                  ""
                              );
                            }}
                          >
                            İşlem
                          </button>
                        </div>
                      </div>
                    ))}
                    {inHouse.map((r) => (
                      <div
                        key={r.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "0.65rem",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--color-border)"
                        }}
                      >
                        <div>
                          <strong>{r.confirmationCode}</strong> — {r.guestName} (Oda{" "}
                          {r.assignedRoomNumber ?? "-"})
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                          <StatusBadge tone="success" label="CHECKED_IN" />
                          <button
                            type="button"
                            className="ui-btn ui-btn-secondary"
                            onClick={() => setSelectedRes(r)}
                          >
                            Yönet
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. Housekeeping Mobil Panosu */}
          {activeTab === "housekeeping" && (
            <section className="ui-card" style={{ display: "grid", gap: "1rem" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "0.75rem"
                }}
              >
                <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{t.tabs.housekeeping}</h2>
                <select
                  aria-label="Kat Filtresi"
                  className="ui-input"
                  value={hkFloorFilter}
                  onChange={(e) => setHkFloorFilter(e.target.value)}
                  style={{ width: "auto" }}
                >
                  <option value="ALL">Tüm Katlar</option>
                  <option value="1">1. Kat</option>
                  <option value="2">2. Kat</option>
                  <option value="3">3. Kat</option>
                </select>
              </div>
              {propHkTasks.length === 0 ? (
                <EmptyState title={t.empty} />
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                    gap: "0.75rem"
                  }}
                >
                  {propHkTasks.map((task) => (
                    <div
                      key={task.id}
                      className="ui-card"
                      style={{ display: "grid", gap: "0.5rem" }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <strong>
                          Oda {task.roomNumber} (Kat {task.floor})
                        </strong>
                        <StatusBadge
                          tone={
                            task.status === "INSPECTED"
                              ? "success"
                              : task.status === "COMPLETED"
                                ? "info"
                                : "warning"
                          }
                          label={task.status}
                        />
                      </div>
                      <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                        {task.taskType} • Öncelik: {task.priority}
                      </div>
                      {task.status !== "INSPECTED" && (
                        <button
                          type="button"
                          className="ui-btn ui-btn-primary"
                          style={{ minHeight: "44px" }}
                          onClick={() => handleAdvanceHkTask(task)}
                        >
                          {task.status === "PENDING"
                            ? "Temizliğe Başla"
                            : task.status === "IN_PROGRESS"
                              ? "Temizlendi İşaretle"
                              : "Denetlendi Onayla"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. Teknik Servis */}
          {activeTab === "maintenance" && (
            <section className="ui-card" style={{ display: "grid", gap: "1rem" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{t.tabs.maintenance}</h2>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <select
                  aria-label="Arızalı Oda"
                  className="ui-input"
                  value={woRoomId}
                  onChange={(e) => setWoRoomId(e.target.value)}
                  style={{ width: "auto" }}
                >
                  <option value="">Oda Seç...</option>
                  {propRooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      {rm.roomNumber} ({rm.status})
                    </option>
                  ))}
                </select>
                <input
                  className="ui-input"
                  placeholder="Arıza başlığı (örn. Klima su akıtıyor)"
                  value={woTitle}
                  onChange={(e) => setWoTitle(e.target.value)}
                  style={{ flex: "1 1 240px" }}
                />
                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <input
                    type="checkbox"
                    checked={woBlocksOoo}
                    onChange={(e) => setWoBlocksOoo(e.target.checked)}
                  />
                  Odayı OOO (Kapalı) Yap
                </label>
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={handleCreateWorkOrder}
                >
                  {t.actions.createWorkOrder}
                </button>
              </div>
              {workOrders.length === 0 ? (
                <EmptyState title={t.empty} />
              ) : (
                <div style={{ display: "grid", gap: "0.5rem" }}>
                  {workOrders.map((wo) => (
                    <div
                      key={wo.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "0.65rem",
                        border: "1px solid var(--color-border)",
                        borderRadius: "var(--radius-sm)"
                      }}
                    >
                      <div>
                        <strong>Oda {wo.roomNumber}</strong>: {wo.title}
                      </div>
                      <StatusBadge
                        tone={wo.blocksRoomAsOoo ? "danger" : "warning"}
                        label={wo.status}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4. Kayıp Eşya */}
          {activeTab === "lostFound" && (
            <section className="ui-card" style={{ display: "grid", gap: "1rem" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{t.tabs.lostFound}</h2>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <input
                  className="ui-input"
                  placeholder="Bulunan yer (örn. Oda 101 / Lobi)"
                  value={lfLocation}
                  onChange={(e) => setLfLocation(e.target.value)}
                  style={{ flex: "1 1 180px" }}
                />
                <input
                  className="ui-input"
                  placeholder="Eşya adı (örn. Şarj aleti)"
                  value={lfItemName}
                  onChange={(e) => setLfItemName(e.target.value)}
                  style={{ flex: "1 1 180px" }}
                />
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={handleRecordLostItem}
                >
                  {t.actions.recordLostFound}
                </button>
              </div>
              {lostItems.length === 0 ? (
                <EmptyState title={t.empty} />
              ) : (
                <div style={{ display: "grid", gap: "0.5rem" }}>
                  {lostItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "0.65rem",
                        border: "1px solid var(--color-border)",
                        borderRadius: "var(--radius-sm)"
                      }}
                    >
                      <div>
                        <strong>{item.itemName}</strong> — {item.foundLocation}
                      </div>
                      <StatusBadge tone="info" label={item.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 5. KBS Bildirimleri */}
          {activeTab === "kbs" && (
            <section className="ui-card" style={{ display: "grid", gap: "0.75rem" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{t.tabs.kbs}</h2>
              {kbsList.length === 0 ? (
                <EmptyState title={t.empty} />
              ) : (
                kbsList.map((k) => (
                  <div
                    key={k.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "0.65rem",
                      border: "1px solid var(--color-border)",
                      borderRadius: "var(--radius-sm)"
                    }}
                  >
                    <div>
                      <strong>Oda {k.roomNumber}</strong> ({k.submissionType}) — {k.idType}{" "}
                      {k.idNumberMasked}
                    </div>
                    <StatusBadge
                      tone={k.status === "ACKNOWLEDGED" ? "success" : "danger"}
                      label={k.externalReference ?? k.status}
                    />
                  </div>
                ))
              )}
            </section>
          )}

          {/* 6. Gece Denetimi */}
          {activeTab === "nightAudit" && (
            <section className="ui-card" style={{ display: "grid", gap: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{t.tabs.nightAudit}</h2>
                  <p style={{ margin: "0.25rem 0 0 0", color: "var(--color-text-muted)" }}>
                    Aktif İş Günü: {formatBusinessDate(businessDate, locale)}
                  </p>
                </div>
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={handleRunNightAudit}
                >
                  {t.actions.runNightAudit}
                </button>
              </div>
              <div style={{ display: "grid", gap: "0.5rem" }}>
                {NIGHT_AUDIT_STEPS.map((step, index) => {
                  const done = nightAuditRun?.completedStepKeys.includes(`STEP:${step}`);
                  return (
                    <div
                      key={step}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "0.6rem",
                        border: "1px solid var(--color-border)",
                        borderRadius: "var(--radius-sm)"
                      }}
                    >
                      <span>
                        {index + 1}. {step}
                      </span>
                      <StatusBadge
                        tone={done ? "success" : "neutral"}
                        label={done ? "TAMAMLANDI" : "BEKLİYOR"}
                      />
                    </div>
                  );
                })}
              </div>
              {nightAuditRun && (
                <div style={{ fontSize: "0.9rem" }}>
                  Tahakkuk edilen oda ücreti: {nightAuditRun.postedRoomChargesCount} oda —{" "}
                  {formatMoneyMinor(
                    nightAuditRun.postedRoomChargesMinor,
                    nightAuditRun.currency,
                    locale
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Sağdan Açılan Rezervasyon İşlem Paneli */}
        <SidePanel
          open={Boolean(selectedRes)}
          title={selectedRes ? `${selectedRes.confirmationCode} — ${selectedRes.guestName}` : ""}
          onClose={() => setSelectedRes(null)}
        >
          {selectedRes && (
            <div style={{ display: "grid", gap: "0.85rem" }}>
              <div>
                Durum: <StatusBadge tone="info" label={selectedRes.status} />
              </div>
              <div>
                Tarihler: {selectedRes.checkInDate} → {selectedRes.checkOutDate} (
                {selectedRes.nights} gece)
              </div>

              {selectedRes.status === "CONFIRMED" && (
                <div style={{ display: "grid", gap: "0.5rem" }}>
                  <label>
                    {t.fields.roomNumber}
                    <select
                      className="ui-input"
                      value={checkInRoomId}
                      onChange={(e) => setCheckInRoomId(e.target.value)}
                    >
                      <option value="">Oda Seç...</option>
                      {propRooms
                        .filter((rm) => rm.status === "CLEAN" || rm.status === "INSPECTED")
                        .map((rm) => (
                          <option key={rm.id} value={rm.id}>
                            {rm.roomNumber} ({rm.roomTypeCode} - {rm.status})
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    {t.fields.idType}
                    <select
                      className="ui-input"
                      value={idType}
                      onChange={(e) => setIdType(e.target.value as IdDocumentType)}
                    >
                      <option value="TCKN">TCKN</option>
                      <option value="PASSPORT">PASSPORT</option>
                      <option value="DRIVING_LICENSE">DRIVING_LICENSE</option>
                    </select>
                  </label>
                  <label>
                    {t.fields.idNumber}
                    <input
                      className="ui-input"
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                    />
                  </label>
                  <label style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                    <input
                      type="checkbox"
                      checked={earlyCheckIn}
                      onChange={(e) => setEarlyCheckIn(e.target.checked)}
                    />
                    {t.fields.earlyCheckIn}
                  </label>
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    onClick={() => handleCheckIn(selectedRes)}
                  >
                    {t.actions.checkIn}
                  </button>
                </div>
              )}

              {selectedRes.status === "CHECKED_IN" && (
                <div style={{ display: "grid", gap: "0.75rem" }}>
                  <label style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                    <input
                      type="checkbox"
                      checked={lateCheckOut}
                      onChange={(e) => setLateCheckOut(e.target.checked)}
                    />
                    {t.fields.lateCheckOut}
                  </label>
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    onClick={() => handleCheckOut(selectedRes)}
                  >
                    {t.actions.checkOut}
                  </button>

                  <hr style={{ borderColor: "var(--color-border)", width: "100%" }} />

                  <label>
                    {t.actions.moveRoom}
                    <select
                      className="ui-input"
                      value={moveTargetRoomId}
                      onChange={(e) => setMoveTargetRoomId(e.target.value)}
                    >
                      <option value="">Hedef Oda Seç...</option>
                      {propRooms
                        .filter(
                          (rm) =>
                            rm.id !== selectedRes.assignedRoomId &&
                            (rm.status === "CLEAN" || rm.status === "INSPECTED")
                        )
                        .map((rm) => (
                          <option key={rm.id} value={rm.id}>
                            {rm.roomNumber} ({rm.roomTypeCode})
                          </option>
                        ))}
                    </select>
                  </label>
                  <input
                    className="ui-input"
                    value={moveReason}
                    onChange={(e) => setMoveReason(e.target.value)}
                    placeholder={t.fields.reason}
                  />
                  <button
                    type="button"
                    className="ui-btn ui-btn-secondary"
                    onClick={() => handleMoveRoom(selectedRes)}
                  >
                    {t.actions.moveRoom}
                  </button>

                  <hr style={{ borderColor: "var(--color-border)", width: "100%" }} />

                  <label>
                    {t.fields.additionalNights}
                    <input
                      type="number"
                      min={1}
                      max={30}
                      className="ui-input"
                      value={extendNights}
                      onChange={(e) => setExtendNights(Number(e.target.value))}
                    />
                  </label>
                  <button
                    type="button"
                    className="ui-btn ui-btn-secondary"
                    onClick={() => handleExtendStay(selectedRes)}
                  >
                    {t.actions.extendStay}
                  </button>
                </div>
              )}
            </div>
          )}
        </SidePanel>
      </StateView>
    </AppShell>
  );
}
