"use client";

import { useEffect, type ReactNode } from "react";
import { getMessages, type Locale } from "@/ui/i18n/messages";

interface SidePanelProps {
  readonly open: boolean;
  readonly title: string;
  readonly subtitle?: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly locale?: Locale;
}

/**
 * Sağdan açılan detay paneli: sayfa değiştirmeden işlem yapmayı sağlar (docs/TASARIM.md).
 */
export function SidePanel({
  open,
  title,
  subtitle,
  onClose,
  children,
  locale = "tr"
}: SidePanelProps) {
  const t = getMessages(locale).components;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        backgroundColor: "rgba(11, 16, 38, 0.55)",
        display: "flex",
        justifyContent: "flex-end"
      }}
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(460px, 100vw)",
          height: "100%",
          backgroundColor: "var(--bg-surface)",
          borderLeft: "1px solid var(--border-subtle)",
          boxShadow: "var(--shadow-lg)",
          display: "flex",
          flexDirection: "column"
        }}
      >
        <header
          style={{
            padding: "1rem 1.25rem",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "0.75rem"
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: "1.125rem" }}>{title}</h2>
            {subtitle && (
              <p
                style={{
                  margin: "0.25rem 0 0 0",
                  fontSize: "0.85rem",
                  color: "var(--text-secondary)"
                }}
              >
                {subtitle}
              </p>
            )}
          </div>
          <button type="button" className="ui-btn" onClick={onClose} aria-label={t.closePanel}>
            ✕
          </button>
        </header>
        <div style={{ padding: "1.25rem", overflowY: "auto", flex: 1 }}>{children}</div>
      </aside>
    </div>
  );
}
