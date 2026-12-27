"use client";

import { useEffect } from "react";
import { getMessages, type Locale } from "@/ui/i18n/messages";

interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
  readonly danger?: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly locale?: Locale;
}

export function ConfirmDialog({
  open,
  title,
  description,
  danger = false,
  onCancel,
  onConfirm,
  locale = "tr"
}: ConfirmDialogProps) {
  const t = getMessages(locale).components;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 70,
        backgroundColor: "rgba(11, 16, 38, 0.6)",
        display: "grid",
        placeItems: "center",
        padding: "1rem"
      }}
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="ui-card"
        style={{ width: "min(440px, 100%)", boxShadow: "var(--shadow-lg)", padding: "1.25rem" }}
      >
        <h2 id="confirm-dialog-title" style={{ margin: "0 0 0.5rem 0", fontSize: "1.125rem" }}>
          {title}
        </h2>
        <p style={{ margin: "0 0 1.25rem 0", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
          {description}
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.625rem" }}>
          <button type="button" className="ui-btn" onClick={onCancel}>
            {t.confirmCancel}
          </button>
          <button
            type="button"
            className={`ui-btn ${danger ? "ui-btn-danger" : "ui-btn-primary"}`}
            onClick={onConfirm}
          >
            {t.confirmProceed}
          </button>
        </div>
      </div>
    </div>
  );
}
