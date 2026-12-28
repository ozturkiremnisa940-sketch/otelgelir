"use client";

import { useMemo, useState } from "react";
import {
  addDaysToBusinessDate,
  compareBusinessDate,
  type BusinessDate
} from "@/domain/shared/business-date";
import type { PmsPhysicalRoom, Reservation } from "@/domain/pms/types";
import { StatusBadge } from "@/ui/components/kit";
import { formatBusinessDate, formatMoneyMinor } from "@/ui/i18n/format";
import type { Locale } from "@/ui/i18n/messages";

interface TapeChartProps {
  readonly startDate: BusinessDate;
  readonly daysCount?: number;
  readonly rooms: readonly PmsPhysicalRoom[];
  readonly reservations: readonly Reservation[];
  readonly locale: Locale;
  readonly keyboardHint: string;
  readonly onSelectReservation: (reservation: Reservation) => void;
  readonly onMoveOrExtend: (params: {
    readonly reservationId: string;
    readonly shiftDays?: number;
    readonly extendNights?: number;
    readonly targetRoomId?: string;
  }) => void;
}

function statusTone(
  status: Reservation["status"]
): "info" | "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "CONFIRMED":
      return "info";
    case "CHECKED_IN":
      return "success";
    case "OPTION":
      return "warning";
    case "CANCELLED":
    case "NO_SHOW":
      return "danger";
    default:
      return "neutral";
  }
}

export function TapeChart({
  startDate,
  daysCount = 7,
  rooms,
  reservations,
  locale,
  keyboardHint,
  onSelectReservation,
  onMoveOrExtend
}: TapeChartProps) {
  const [draggedResId, setDraggedResId] = useState<string | null>(null);

  const dates = useMemo(() => {
    const list: BusinessDate[] = [];
    for (let i = 0; i < daysCount; i += 1) {
      list.push(addDaysToBusinessDate(startDate, i));
    }
    return list;
  }, [startDate, daysCount]);

  const activeReservations = useMemo(
    () => reservations.filter((r) => r.status !== "CANCELLED" && r.status !== "NO_SHOW"),
    [reservations]
  );

  const handleDropOnCell = (targetRoomId: string, targetDate: BusinessDate) => {
    if (!draggedResId) return;
    const res = activeReservations.find((r) => r.id === draggedResId);
    setDraggedResId(null);
    if (!res) return;

    const currentStartIdx = dates.indexOf(res.checkInDate);
    const targetIdx = dates.indexOf(targetDate);
    const shiftDays = currentStartIdx >= 0 && targetIdx >= 0 ? targetIdx - currentStartIdx : 0;

    onMoveOrExtend({
      reservationId: res.id,
      shiftDays,
      targetRoomId
    });
  };

  return (
    <div className="ui-card" style={{ padding: "1rem" }}>
      <p style={{ margin: "0 0 0.75rem", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
        {keyboardHint}
      </p>

      <div style={{ overflowX: "auto" }}>
        <table
          className="ui-table"
          role="grid"
          aria-label="Oda Takvimi"
          style={{ minWidth: "760px", borderCollapse: "collapse" }}
        >
          <thead>
            <tr>
              <th style={{ minWidth: "160px", textAlign: "left" }}>Oda / Tip / Kat</th>
              {dates.map((d) => (
                <th key={d} style={{ minWidth: "105px", textAlign: "center" }}>
                  {formatBusinessDate(d, locale)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <tr key={room.id}>
                <td style={{ fontWeight: 600 }}>
                  <div>
                    {room.roomNumber}{" "}
                    <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                      ({room.roomTypeCode})
                    </span>
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                    Kat {room.floor} · {room.zone} · {room.status}
                  </div>
                </td>
                {dates.map((date) => {
                  const res = activeReservations.find(
                    (r) =>
                      r.assignedRoomId === room.id &&
                      compareBusinessDate(r.checkInDate, date) <= 0 &&
                      compareBusinessDate(date, r.checkOutDate) < 0
                  );
                  const isStart = res ? res.checkInDate === date : false;

                  return (
                    <td
                      key={`${room.id}-${date}`}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropOnCell(room.id, date)}
                      style={{
                        padding: "0.25rem",
                        border: "1px solid var(--color-border)",
                        verticalAlign: "middle",
                        backgroundColor: res ? "rgba(37, 99, 235, 0.08)" : undefined
                      }}
                    >
                      {res && isStart ? (
                        <div
                          role="button"
                          tabIndex={0}
                          draggable
                          onDragStart={() => setDraggedResId(res.id)}
                          onClick={() => onSelectReservation(res)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelectReservation(res);
                            } else if (e.key === "ArrowRight") {
                              e.preventDefault();
                              onMoveOrExtend({ reservationId: res.id, shiftDays: 1 });
                            } else if (e.key === "ArrowLeft") {
                              e.preventDefault();
                              onMoveOrExtend({ reservationId: res.id, shiftDays: -1 });
                            } else if (e.key === "+" || e.key === "=") {
                              e.preventDefault();
                              onMoveOrExtend({ reservationId: res.id, extendNights: 1 });
                            } else if (e.key === "-") {
                              e.preventDefault();
                              onMoveOrExtend({ reservationId: res.id, extendNights: -1 });
                            }
                          }}
                          aria-label={`${res.guestName} ${res.confirmationCode} (${res.nights} gece)`}
                          style={{
                            padding: "0.35rem 0.5rem",
                            borderRadius: "6px",
                            backgroundColor: "var(--color-surface-elevated)",
                            border: "1px solid var(--color-primary)",
                            cursor: "grab",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.2rem"
                          }}
                        >
                          <div
                            style={{ fontSize: "0.75rem", fontWeight: 600, whiteSpace: "nowrap" }}
                          >
                            {res.guestName}
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.25rem",
                              flexWrap: "wrap"
                            }}
                          >
                            <StatusBadge tone={statusTone(res.status)} label={res.status} />
                            <span className="tabular-nums" style={{ fontSize: "0.7rem" }}>
                              {res.nights}G ·{" "}
                              {formatMoneyMinor(res.totalAmountMinor, res.currency, locale)}
                            </span>
                          </div>
                        </div>
                      ) : res ? (
                        <button
                          type="button"
                          className="ui-btn ui-btn-ghost"
                          style={{ width: "100%", minHeight: "44px", fontSize: "0.7rem" }}
                          onClick={() => onSelectReservation(res)}
                          aria-label={`${res.guestName} devam`}
                        >
                          ···
                        </button>
                      ) : (
                        <div style={{ minHeight: "44px" }} aria-hidden="true" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
