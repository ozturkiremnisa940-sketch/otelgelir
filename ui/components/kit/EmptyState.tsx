"use client";

import type { ReactNode } from "react";

interface EmptyStateProps {
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

export function EmptyState({ title, description, action, actionLabel, onAction }: EmptyStateProps) {
  const renderedAction =
    action ??
    (actionLabel && onAction ? (
      <button type="button" className="ui-btn ui-btn-primary" onClick={onAction}>
        {actionLabel}
      </button>
    ) : null);

  return (
    <section
      role="status"
      style={{
        padding: "2rem 1rem",
        textAlign: "center",
        border: "1px dashed var(--border-strong)",
        borderRadius: "var(--radius-md)",
        backgroundColor: "var(--bg-surface)"
      }}
    >
      <div aria-hidden="true" style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>
        ○
      </div>
      <h3 style={{ margin: "0 0 0.35rem 0", fontSize: "1rem" }}>{title}</h3>
      {description && (
        <p style={{ margin: "0 0 1rem 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
          {description}
        </p>
      )}
      {renderedAction}
    </section>
  );
}
