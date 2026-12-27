"use client";

import type { ReactNode } from "react";
import { getMessages, type Locale } from "@/ui/i18n/messages";

export type ViewStatus = "loading" | "empty" | "error" | "unauthorized" | "ready";

interface StateViewProps {
  readonly status?: Exclude<ViewStatus, "ready">;
  readonly loading?: boolean;
  readonly isLoading?: boolean;
  readonly authorized?: boolean;
  readonly isAuthorized?: boolean;
  readonly empty?: boolean;
  readonly children?: ReactNode;
  readonly locale?: Locale;
  readonly errorMessage?: string | null;
  readonly onRetry?: () => void;
}

export function StateView({
  status,
  loading,
  isLoading,
  authorized,
  isAuthorized,
  empty,
  children,
  locale = "tr",
  errorMessage,
  onRetry
}: StateViewProps) {
  const resolvedStatus: ViewStatus | undefined =
    status ??
    (authorized === false || isAuthorized === false
      ? "unauthorized"
      : errorMessage
        ? "error"
        : loading || isLoading
          ? "loading"
          : empty
            ? "empty"
            : children !== undefined
              ? "ready"
              : undefined);

  if (resolvedStatus === "ready" || !resolvedStatus) {
    return <>{children}</>;
  }

  const t = getMessages(locale).states;

  return (
    <section
      role={resolvedStatus === "error" || resolvedStatus === "unauthorized" ? "alert" : "status"}
      aria-live="polite"
      style={{
        padding: "1.5rem",
        borderRadius: "0.75rem",
        border: "1px solid #d1d5db",
        backgroundColor:
          resolvedStatus === "error"
            ? "#fef2f2"
            : resolvedStatus === "unauthorized"
              ? "#fffbeb"
              : "#f9fafb",
        maxWidth: "36rem",
        margin: "1rem auto"
      }}
    >
      {resolvedStatus === "loading" && <p>{t.loading}</p>}
      {resolvedStatus === "empty" && <p>{t.empty}</p>}
      {resolvedStatus === "unauthorized" && (
        <div>
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.125rem" }}>{t.unauthorizedTitle}</h2>
          <p style={{ margin: 0 }}>{t.unauthorizedDesc}</p>
        </div>
      )}
      {resolvedStatus === "error" && (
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
