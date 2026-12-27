"use client";

import { getMessages, type Locale } from "@/ui/i18n/messages";

export interface FilterOption {
  readonly value: string;
  readonly label: string;
}

interface FilterBarProps {
  readonly search: string;
  readonly onSearchChange: (value: string) => void;
  readonly statusFilter?: string;
  readonly onStatusFilterChange?: (value: string) => void;
  readonly statusOptions?: readonly FilterOption[];
  readonly savedViews?: readonly FilterOption[];
  readonly selectedView?: string;
  readonly onSelectView?: (viewId: string) => void;
  readonly onExport?: () => void;
  readonly onClear?: () => void;
  readonly locale?: Locale;
}

export function FilterBar({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  statusOptions,
  savedViews,
  selectedView,
  onSelectView,
  onExport,
  onClear,
  locale = "tr"
}: FilterBarProps) {
  const t = getMessages(locale).components;

  return (
    <div
      role="search"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.625rem",
        alignItems: "center",
        marginBottom: "1rem"
      }}
    >
      <input
        type="search"
        className="ui-input"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={t.filterSearchPlaceholder}
        aria-label={t.filterSearchPlaceholder}
        style={{ flex: "1 1 220px", minWidth: "0" }}
      />

      {statusOptions && onStatusFilterChange && (
        <select
          className="ui-select"
          value={statusFilter ?? ""}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          aria-label="Durum filtresi"
        >
          {statusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}

      {savedViews && onSelectView && (
        <select
          className="ui-select"
          value={selectedView ?? ""}
          onChange={(e) => onSelectView(e.target.value)}
          aria-label={t.savedViews}
        >
          <option value="">{t.savedViews}</option>
          {savedViews.map((v) => (
            <option key={v.value} value={v.value}>
              {v.label}
            </option>
          ))}
        </select>
      )}

      {onClear && (
        <button type="button" className="ui-btn" onClick={onClear}>
          {t.clearFilters}
        </button>
      )}

      {onExport && (
        <button type="button" className="ui-btn ui-btn-primary" onClick={onExport}>
          {t.exportCsv}
        </button>
      )}
    </div>
  );
}
