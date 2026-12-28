"use client";

import { getMessages, type Locale } from "@/ui/i18n/messages";

interface KpiCardProps {
  readonly title?: string;
  readonly label?: string;
  readonly value: string;
  readonly delta?: string;
  readonly trend?: string;
  readonly tone?: string;
  readonly deltaDirection?: "up" | "down" | "flat";
  readonly sparkline?: readonly number[];
  readonly formula?: string;
  readonly featured?: boolean;
  readonly locale?: Locale;
}

export function KpiCard({
  title,
  label,
  value,
  delta,
  trend,
  deltaDirection = "flat",
  sparkline,
  formula,
  featured = false,
  locale = "tr"
}: KpiCardProps) {
  const resolvedTitle = title ?? label ?? "";
  const resolvedDelta = delta ?? trend;
  const t = getMessages(locale).components;

  const sparkPoints = (() => {
    if (!sparkline || sparkline.length < 2) return null;
    const min = Math.min(...sparkline);
    const max = Math.max(...sparkline);
    const span = max - min || 1;
    return sparkline
      .map((v, idx) => {
        const x = (idx / (sparkline.length - 1)) * 100;
        const y = 26 - ((v - min) / span) * 22;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  })();

  const deltaColor = featured
    ? "#ffffff"
    : deltaDirection === "up"
      ? "var(--status-success-text)"
      : deltaDirection === "down"
        ? "var(--status-danger-text)"
        : "var(--text-secondary)";

  const deltaArrow = deltaDirection === "up" ? "▲" : deltaDirection === "down" ? "▼" : "■";

  return (
    <article
      className="ui-card"
      style={
        featured
          ? {
              background: "var(--gradient-signature)",
              color: "#ffffff",
              borderColor: "transparent"
            }
          : undefined
      }
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "0.5rem"
        }}
      >
        <span
          style={{
            fontSize: "0.85rem",
            fontWeight: 600,
            color: featured ? "rgba(255,255,255,0.92)" : "var(--text-secondary)"
          }}
        >
          {resolvedTitle}
        </span>
        {resolvedDelta && (
          <span
            className="tabular-nums"
            style={{ fontSize: "0.78rem", fontWeight: 700, color: deltaColor }}
          >
            <span aria-hidden="true">{deltaArrow} </span>
            {resolvedDelta}
          </span>
        )}
      </div>

      <div
        className="tabular-nums"
        style={{
          fontFamily: "var(--font-heading)",
          fontSize: "1.65rem",
          fontWeight: 700,
          margin: "0.5rem 0"
        }}
      >
        {value}
      </div>

      {sparkPoints && (
        <svg
          viewBox="0 0 100 30"
          aria-hidden="true"
          style={{ width: "100%", height: "30px", display: "block", marginBottom: "0.4rem" }}
        >
          <polyline
            fill="none"
            stroke={featured ? "#ffffff" : "var(--color-primary)"}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={sparkPoints}
          />
        </svg>
      )}

      {formula && (
        <p
          style={{
            margin: 0,
            fontSize: "0.75rem",
            color: featured ? "rgba(255,255,255,0.88)" : "var(--text-muted)"
          }}
        >
          <strong>{t.formula}:</strong> {formula}
        </p>
      )}
    </article>
  );
}
