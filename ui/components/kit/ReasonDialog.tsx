"use client";

import { useEffect, useState } from "react";
import { getMessages, type Locale } from "@/ui/i18n/messages";

interface ReasonDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly confirmLabel?: string;
  readonly onCancel: () => void;
  readonly onSubmit?: (reason: string) => void;
  readonly onConfirm?: (reason: string) => void;
  readonly locale?: Locale;
}

/**
 * Kritik ve denetim izine yazılan işlemler için zorunlu gerekçe penceresi.
 */
export function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onSubmit,
  onConfirm,
  locale = "tr"
}: ReasonDialogProps) {
  const t = getMessages(locale).components;
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const handleConfirm = () => {
    const trimmed = reason.trim();
    if (trimmed.length < 10) {
      setError(t.reasonRequired);
      return;
    }
    setError(null);
    setReason("");
    (onSubmit ?? onConfirm)?.(trimmed);
  };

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
        role="dialog"
        aria-modal="true"
        aria-labelledby="reason-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="ui-card"
        style={{ width: "min(480px, 100%)", boxShadow: "var(--shadow-lg)", padding: "1.25rem" }}
      >
        <h2 id="reason-dialog-title" style={{ margin: "0 0 0.5rem 0", fontSize: "1.125rem" }}>
          {title}
        </h2>
        {description && (
          <p
            style={{
              margin: "0 0 0.875rem 0",
              fontSize: "0.875rem",
              color: "var(--text-secondary)"
            }}
          >
            {description}
          </p>
        )}

        <label style={{ display: "grid", gap: "0.4rem", marginBottom: "0.75rem" }}>
          <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>{t.reasonLabel}</span>
          <textarea
            className="ui-input"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t.reasonPlaceholder}
            style={{ minHeight: "88px", resize: "vertical" }}
          />
        </label>

        {error && (
          <p
            role="alert"
            style={{
              margin: "0 0 0.75rem 0",
              color: "var(--status-danger-text)",
              fontSize: "0.85rem"
            }}
          >
            {error}
          </p>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.625rem" }}>
          <button type="button" className="ui-btn" onClick={onCancel}>
            {t.confirmCancel}
          </button>
          <button type="button" className="ui-btn ui-btn-energy" onClick={handleConfirm}>
            {confirmLabel ?? t.confirmProceed}
          </button>
        </div>
      </div>
    </div>
  );
}
