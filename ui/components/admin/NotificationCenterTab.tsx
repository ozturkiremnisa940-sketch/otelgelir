"use client";

import { useState } from "react";
import type { NotificationItem, NotificationPriority } from "@/domain/admin/types";
import { StatusBadge, EmptyState, useToast, type BadgeTone } from "@/ui/components/kit";
import { getMessages, type Locale } from "@/ui/i18n/messages";

interface NotificationCenterTabProps {
  readonly notifications: readonly NotificationItem[];
  readonly locale: Locale;
  readonly onMarkRead: (id: string) => void;
}

const PRIORITY_TONE: Record<NotificationPriority, BadgeTone> = {
  LOW: "neutral",
  NORMAL: "info",
  HIGH: "warning",
  URGENT: "danger"
};

export function NotificationCenterTab({
  notifications,
  locale,
  onMarkRead
}: NotificationCenterTabProps) {
  const t = getMessages(locale).admin;
  const { notify } = useToast();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");

  const filtered = notifications.filter((n) => {
    if (unreadOnly && n.isRead) return false;
    if (priorityFilter !== "ALL" && n.priority !== priorityFilter) return false;
    return true;
  });

  return (
    <section aria-label={t.tabs.notifications}>
      <div
        style={{
          display: "flex",
          gap: "0.75rem",
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: "1rem"
        }}
      >
        <label
          style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", cursor: "pointer" }}
        >
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          <span>Yalnızca Okunmamışlar</span>
        </label>

        <select
          className="ui-select"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Öncelik Filtresi"
        >
          <option value="ALL">Tüm Öncelikler</option>
          <option value="URGENT">URGENT</option>
          <option value="HIGH">HIGH</option>
          <option value="NORMAL">NORMAL</option>
          <option value="LOW">LOW</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="Filtreye uygun bildirim bulunamadı." />
      ) : (
        <div style={{ display: "grid", gap: "0.75rem" }}>
          {filtered.map((item) => (
            <article
              key={item.id}
              className="ui-card"
              style={{
                padding: "1rem",
                borderLeft: item.isRead
                  ? "3px solid var(--border-subtle)"
                  : "4px solid var(--color-vivid)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "1rem",
                flexWrap: "wrap"
              }}
            >
              <div style={{ flex: "1 1 260px" }}>
                <div
                  style={{
                    display: "flex",
                    gap: "0.5rem",
                    alignItems: "center",
                    flexWrap: "wrap",
                    marginBottom: "0.35rem"
                  }}
                >
                  <StatusBadge tone={PRIORITY_TONE[item.priority]} label={item.priority} />
                  <StatusBadge
                    tone="info"
                    label={item.channel === "BOTH" ? "Uygulama + E-posta" : item.channel}
                  />
                  {item.emailStatus === "SENT" && (
                    <StatusBadge tone="success" label="E-posta Gönderildi" />
                  )}
                  {!item.isRead && <StatusBadge tone="warning" label="Okunmadı" />}
                </div>
                <h3 style={{ margin: "0 0 0.25rem 0", fontSize: "1rem" }}>{item.title}</h3>
                <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                  {item.body}
                </p>
              </div>
              {!item.isRead && (
                <button
                  type="button"
                  className="ui-btn"
                  onClick={() => {
                    onMarkRead(item.id);
                    notify("Bildirim okundu olarak işaretlendi.", "info");
                  }}
                >
                  {t.markRead}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
