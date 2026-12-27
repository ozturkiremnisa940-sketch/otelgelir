"use client";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

interface StatusBadgeProps {
  readonly tone: BadgeTone;
  readonly label: string;
}

const TONE_ICONS: Record<BadgeTone, string> = {
  success: "✓",
  warning: "!",
  danger: "✕",
  info: "i",
  neutral: "•"
};

/**
 * Durum rozeti: yalnızca renk değil, ikon ve metin birlikte sunulur (docs/TASARIM.md).
 */
export function StatusBadge({ tone, label }: StatusBadgeProps) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.375rem",
        padding: "0.25rem 0.625rem",
        borderRadius: "999px",
        fontSize: "0.78rem",
        fontWeight: 600,
        lineHeight: 1.2,
        backgroundColor: `var(--status-${tone}-bg)`,
        color: `var(--status-${tone}-text)`,
        border: `1px solid var(--status-${tone}-border)`,
        whiteSpace: "nowrap"
      }}
    >
      <span aria-hidden="true" style={{ fontWeight: 800 }}>
        {TONE_ICONS[tone]}
      </span>
      <span>{label}</span>
    </span>
  );
}
