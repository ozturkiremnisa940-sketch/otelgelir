"use client";

import { getMessages, type Locale } from "@/ui/i18n/messages";

export type ViewStatus = "loading" | "empty" | "error" | "unauthorized" | "ready";

interface StateViewProps {
  readonly status: Exclude<ViewStatus, "ready">;
  readonly locale?: Locale;
  readonly errorMessage?: string;
  readonly onRetry?: () => void;
}

export function StateView({ status, locale = "tr", errorMessage, onRetry }: StateViewProps) {
  const t = getMessages(locale).states;

  return (
    <section
      role={status === "error" || status === "unauthorized" ? "alert" : "status"}
      aria-live="polite"
      style={{
        padding: "1.5rem",
        borderRadius: "0.75rem",
        border: "1px solid #d1d5db",
        backgroundColor: status === "error" ? "#fef2f2" : status === "unauthorized" ? "#fffbeb" : "#f9fafb",
        maxWidth: "36rem",
        margin: "1rem auto"
      }}
    >
      {status === "loading" && <p>{t.loading}</p>}
      {status === "empty" && <p>{t.empty}</p>}
      {status === "unauthorized" && (
        <div>
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.125rem" }}>{t.unauthorizedTitle}</h2>
          <p style={{ margin: 0 }}>{t.unauthorizedDesc}</p>
        </div>
      )}
      {status === "error" && (
        <div>
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.125rem" }}>{t.errorTitle}</h2>
          <p style={{ margin: "0 0 1rem 0" }}>{errorMessage ?? t.errorTitle}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.5rem",
                border: "1px solid #111827",
                background: "#111827",
                color: "#ffffff",
                cursor: "pointer"
              }}
            >
              {t.retry}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
