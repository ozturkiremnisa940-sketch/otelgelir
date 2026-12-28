"use client";

export interface ChartPoint {
  readonly label: string;
  readonly value: number;
}

export interface WaterfallStep {
  readonly label: string;
  readonly delta: number;
  readonly isTotal?: boolean;
}

export interface HeatmapCell {
  readonly row: string;
  readonly col: string;
  readonly value: number;
}

const CHART_PALETTE = {
  primary: "var(--color-primary)",
  vivid: "var(--color-vivid)",
  energy: "var(--color-energy)",
  positive: "var(--status-success-text)",
  negative: "var(--status-danger-text)"
} as const;

export function LineChart({
  title,
  data,
  unit = ""
}: {
  readonly title: string;
  readonly data: readonly ChartPoint[];
  readonly unit?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const min = Math.min(...data.map((d) => d.value), 0);
  const span = max - min || 1;
  const width = 360;
  const height = 150;
  const padX = 24;
  const padY = 18;

  const points = data.map((d, i) => {
    const x = padX + (i / Math.max(1, data.length - 1)) * (width - padX * 2);
    const y = height - padY - ((d.value - min) / span) * (height - padY * 2);
    return { ...d, x, y };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <figure className="ui-card" style={{ margin: 0 }}>
      <figcaption style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: "0.75rem" }}>
        {title}
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={title}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="var(--border-subtle)"
        />
        <polyline
          fill="none"
          stroke={CHART_PALETTE.primary}
          strokeWidth="3"
          strokeLinecap="round"
          points={polyline}
        />
        {points.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="4.5" fill={CHART_PALETTE.vivid} />
            <text x={p.x} y={height - 4} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "0.78rem",
          color: "var(--text-secondary)",
          marginTop: "0.35rem"
        }}
      >
        <span className="tabular-nums">
          Min: {min}
          {unit}
        </span>
        <span className="tabular-nums">
          Maks: {max}
          {unit}
        </span>
      </div>
    </figure>
  );
}

export function BarChart({
  title = "",
  data,
  unit = ""
}: {
  readonly title?: string;
  readonly data: readonly ChartPoint[];
  readonly unit?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const width = 360;
  const height = 150;
  const padX = 20;
  const padY = 22;
  const barSlot = (width - padX * 2) / Math.max(1, data.length);
  const barWidth = Math.max(14, barSlot * 0.6);

  return (
    <figure className="ui-card" style={{ margin: 0 }}>
      <figcaption style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: "0.75rem" }}>
        {title}
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={title}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        {data.map((d, i) => {
          const barHeight = (d.value / max) * (height - padY * 2);
          const x = padX + i * barSlot + (barSlot - barWidth) / 2;
          const y = height - padY - barHeight;
          const fill = i % 2 === 0 ? CHART_PALETTE.primary : CHART_PALETTE.energy;
          return (
            <g key={d.label}>
              <rect x={x} y={y} width={barWidth} height={barHeight} rx="4" fill={fill} />
              <text
                x={x + barWidth / 2}
                y={y - 4}
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--text-secondary)"
              >
                {d.value}
                {unit}
              </text>
              <text
                x={x + barWidth / 2}
                y={height - 6}
                textAnchor="middle"
                fontSize="10"
                fill="var(--text-muted)"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/**
 * Şelale grafiği (F&B teorik-fiili sapma, Ciro -> Net Kâr köprüsü).
 */
export function WaterfallChart({
  title,
  steps
}: {
  readonly title: string;
  readonly steps: readonly WaterfallStep[];
}) {
  let running = 0;
  const computed = steps.map((s) => {
    const start = s.isTotal ? 0 : running;
    const end = s.isTotal ? s.delta : running + s.delta;
    running = end;
    return { ...s, start, end };
  });

  const maxVal = Math.max(...computed.flatMap((c) => [c.start, c.end]), 1);
  const minVal = Math.min(...computed.flatMap((c) => [c.start, c.end]), 0);
  const span = maxVal - minVal || 1;
  const width = 360;
  const height = 160;
  const padX = 16;
  const padY = 24;
  const slot = (width - padX * 2) / Math.max(1, computed.length);
  const barW = Math.max(16, slot * 0.62);

  const toY = (val: number) => height - padY - ((val - minVal) / span) * (height - padY * 2);

  return (
    <figure className="ui-card" style={{ margin: 0 }}>
      <figcaption style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: "0.75rem" }}>
        {title}
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={title}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        {computed.map((c, i) => {
          const y1 = toY(c.start);
          const y2 = toY(c.end);
          const top = Math.min(y1, y2);
          const h = Math.max(4, Math.abs(y2 - y1));
          const x = padX + i * slot + (slot - barW) / 2;
          const fill = c.isTotal
            ? CHART_PALETTE.primary
            : c.delta >= 0
              ? CHART_PALETTE.positive
              : CHART_PALETTE.negative;
          return (
            <g key={c.label}>
              <rect x={x} y={top} width={barW} height={h} rx="4" fill={fill} />
              <text
                x={x + barW / 2}
                y={top - 4}
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--text-secondary)"
              >
                {c.delta >= 0 && !c.isTotal ? `+${c.delta}` : c.delta}
              </text>
              <text
                x={x + barW / 2}
                y={height - 6}
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--text-muted)"
              >
                {c.label}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/**
 * Isı haritası (RMS fiyat takvimi veya Enerji kat/bölge tüketimi).
 */
export function HeatmapChart({
  title,
  cells
}: {
  readonly title: string;
  readonly cells: readonly HeatmapCell[];
}) {
  const rows = Array.from(new Set(cells.map((c) => c.row)));
  const cols = Array.from(new Set(cells.map((c) => c.col)));
  const max = Math.max(...cells.map((c) => c.value), 1);

  const colorFor = (value: number) => {
    const ratio = value / max;
    if (ratio >= 0.75) return "var(--color-vivid)";
    if (ratio >= 0.5) return "var(--color-energy)";
    if (ratio >= 0.25) return "var(--color-primary)";
    return "var(--bg-surface-muted)";
  };

  const textFor = (value: number) => {
    const ratio = value / max;
    if (ratio >= 0.5 && ratio < 0.75) return "var(--color-energy-contrast)";
    if (ratio >= 0.25) return "#ffffff";
    return "var(--text-primary)";
  };

  return (
    <figure className="ui-card" style={{ margin: 0 }}>
      <figcaption style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: "0.75rem" }}>
        {title}
      </figcaption>
      <div style={{ overflowX: "auto" }}>
        <table className="ui-table" aria-label={title}>
          <thead>
            <tr>
              <th scope="col" />
              {cols.map((col) => (
                <th key={col} scope="col" style={{ textAlign: "center" }}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <th scope="row" style={{ whiteSpace: "nowrap" }}>
                  {row}
                </th>
                {cols.map((col) => {
                  const cell = cells.find((c) => c.row === row && c.col === col);
                  const val = cell?.value ?? 0;
                  return (
                    <td
                      key={col}
                      className="tabular-nums"
                      style={{
                        textAlign: "center",
                        fontWeight: 700,
                        backgroundColor: colorFor(val),
                        color: textFor(val)
                      }}
                    >
                      {val}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
