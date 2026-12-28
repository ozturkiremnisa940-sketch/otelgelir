"use client";

interface SkeletonProps {
  readonly variant?: "text" | "card" | "table";
  readonly rows?: number;
  readonly lines?: number;
  readonly height?: string | number;
}

export function Skeleton({ variant = "text", rows, lines, height }: SkeletonProps) {
  const count = rows ?? lines ?? 3;
  const resolvedHeight =
    typeof height === "number"
      ? `${height}px`
      : (height ?? (variant === "table" ? "40px" : "16px"));
  if (variant === "card") {
    return (
      <div className="ui-card" aria-busy="true" aria-label="Yükleniyor">
        <div
          className="ui-skeleton"
          style={{ height: "14px", width: "45%", marginBottom: "0.75rem" }}
        />
        <div
          className="ui-skeleton"
          style={{ height: "28px", width: "65%", marginBottom: "0.75rem" }}
        />
        <div className="ui-skeleton" style={{ height: "12px", width: "85%" }} />
      </div>
    );
  }

  return (
    <div aria-busy="true" aria-label="Yükleniyor" style={{ display: "grid", gap: "0.625rem" }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="ui-skeleton" style={{ height: resolvedHeight, width: "100%" }} />
      ))}
    </div>
  );
}
