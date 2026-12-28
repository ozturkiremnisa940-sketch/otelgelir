"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PHASE3_DEMO_DATA, type DemoSearchRecord } from "@/data/seed";
import { getMessages, type Locale } from "@/ui/i18n/messages";
import { StatusBadge } from "@/ui/components/kit/StatusBadge";

interface CommandPaletteProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly activePropertyId: string;
  readonly locale?: Locale;
  readonly items?: readonly DemoSearchRecord[];
}

export function CommandPalette({
  open,
  onClose,
  activePropertyId,
  locale = "tr",
  items = PHASE3_DEMO_DATA.searchRecords
}: CommandPaletteProps) {
  const router = useRouter();
  const t = getMessages(locale).commandPalette;
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scoped = items.filter(
      (item) => item.kind === "page" || item.propertyId === activePropertyId
    );
    if (!q) return scoped;
    return scoped.filter(
      (item) => item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
    );
  }, [items, query, activePropertyId]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && filtered[selectedIndex]) {
        e.preventDefault();
        router.push(filtered[selectedIndex].href);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, selectedIndex, onClose, router]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        backgroundColor: "rgba(11, 16, 38, 0.65)",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "min(12vh, 5rem) 1rem 1rem"
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.title}
        onClick={(e) => e.stopPropagation()}
        className="ui-card"
        style={{
          width: "min(620px, 100%)",
          padding: "1rem",
          boxShadow: "var(--shadow-lg)"
        }}
      >
        <div
          style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginBottom: "0.75rem" }}
        >
          <input
            type="search"
            autoFocus
            className="ui-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            style={{ flex: 1 }}
          />
          <button type="button" className="ui-btn" onClick={onClose}>
            {t.close}
          </button>
        </div>

        {filtered.length === 0 ? (
          <p style={{ margin: "1rem 0", textAlign: "center", color: "var(--text-secondary)" }}>
            {t.noResults}
          </p>
        ) : (
          <ul
            role="listbox"
            aria-label={t.title}
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              maxHeight: "340px",
              overflowY: "auto",
              display: "grid",
              gap: "0.35rem"
            }}
          >
            {filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <li key={item.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={() => {
                      router.push(item.href);
                      onClose();
                    }}
                    style={{
                      width: "100%",
                      minHeight: "48px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                      padding: "0.625rem 0.75rem",
                      borderRadius: "var(--radius-sm)",
                      border: active ? "1px solid var(--color-primary)" : "1px solid transparent",
                      backgroundColor: active ? "var(--color-primary-soft)" : "transparent",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      textAlign: "left"
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{item.title}</div>
                      <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                        {item.subtitle}
                      </div>
                    </div>
                    <StatusBadge tone="info" label={t.groups[item.kind]} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
