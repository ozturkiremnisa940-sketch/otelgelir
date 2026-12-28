"use client";

import { StatusBadge, type BadgeTone } from "@/ui/components/kit/StatusBadge";

export interface TimelineItem {
  readonly id: string;
  readonly timestamp: string;
  readonly actor: string;
  readonly action: string;
  readonly detail?: string;
  readonly tone?: BadgeTone;
}

export function Timeline({ items }: { readonly items: readonly TimelineItem[] }) {
  return (
    <ol
      style={{
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "grid",
        gap: "0.875rem"
      }}
    >
      {items.map((item) => (
        <li
          key={item.id}
          style={{
            display: "grid",
            gridTemplateColumns: "auto 1fr",
            gap: "0.75rem",
            alignItems: "start",
            paddingBottom: "0.875rem",
            borderBottom: "1px solid var(--border-subtle)"
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: "10px",
              height: "10px",
              marginTop: "0.45rem",
              borderRadius: "999px",
              backgroundColor: "var(--color-primary)"
            }}
          />
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }}>
              <strong style={{ fontSize: "0.9rem" }}>{item.action}</strong>
              {item.tone && <StatusBadge tone={item.tone} label={item.actor} />}
              {!item.tone && (
                <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                  {item.actor}
                </span>
              )}
              <span
                className="tabular-nums"
                style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}
              >
                {item.timestamp}
              </span>
            </div>
            {item.detail && (
              <p
                style={{
                  margin: "0.25rem 0 0 0",
                  fontSize: "0.85rem",
                  color: "var(--text-secondary)"
                }}
              >
                {item.detail}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
