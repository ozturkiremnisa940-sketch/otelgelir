"use client";

import { useState } from "react";
import { getMessages } from "@/ui/i18n/messages";
import { StateView, type ViewStatus } from "@/ui/components/StateView";

interface SessionRow {
  readonly id: string;
  readonly device: string;
  readonly ip: string;
  readonly active: boolean;
}

export default function SessionsPage() {
  const t = getMessages("tr").sessions;
  const [viewStatus, setViewStatus] = useState<ViewStatus>("ready");
  const [sessions, setSessions] = useState<SessionRow[]>([
    { id: "sess-1", device: "Chrome / Windows (Resepsiyon)", ip: "192.168.1.20", active: true }
  ]);

  function revoke(id: string) {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, active: false } : s)));
  }

  return (
    <main
      style={{
        maxWidth: "48rem",
        margin: "0 auto",
        padding: "1.5rem",
        fontFamily: "system-ui, sans-serif"
      }}
    >
      <h1>{t.title}</h1>
      <p>{t.subtitle}</p>

      {viewStatus !== "ready" ? (
        <StateView status={viewStatus} onRetry={() => setViewStatus("ready")} />
      ) : sessions.length === 0 ? (
        <StateView status="empty" />
      ) : (
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
          {sessions.map((s) => (
            <li
              key={s.id}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: "0.5rem",
                padding: "1rem",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.5rem"
              }}
            >
              <div>
                <strong>{s.device}</strong>
                <div style={{ fontSize: "0.875rem", color: "#4b5563" }}>
                  {s.ip} · {s.active ? t.active : t.revoked}
                </div>
              </div>
              {s.active && (
                <button
                  type="button"
                  onClick={() => revoke(s.id)}
                  style={{ padding: "0.5rem 0.75rem", cursor: "pointer" }}
                >
                  {t.revoke}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
