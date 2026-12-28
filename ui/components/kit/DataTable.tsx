"use client";

import { useState, type ReactNode } from "react";
import { getMessages, type Locale } from "@/ui/i18n/messages";
import { EmptyState } from "@/ui/components/kit/EmptyState";
import { Skeleton } from "@/ui/components/kit/Skeleton";

export interface TableColumn<T> {
  readonly key: string;
  readonly header: string;
  readonly sortValue?: (row: T) => string | number;
  readonly render: (row: T) => ReactNode;
  readonly numeric?: boolean;
}

interface DataTableProps<T> {
  readonly rows: readonly T[];
  readonly columns: readonly TableColumn<T>[];
  readonly getRowId: (row: T) => string;
  readonly pageSize?: number;
  readonly loading?: boolean;
  readonly emptyTitle?: string;
  readonly onRowClick?: (row: T) => void;
  readonly locale?: Locale;
}

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  pageSize = 6,
  loading = false,
  emptyTitle,
  onRowClick,
  locale = "tr"
}: DataTableProps<T>) {
  const t = getMessages(locale);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);

  if (loading) {
    return <Skeleton variant="table" rows={5} />;
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle ?? t.states.empty} />;
  }

  const sortedRows = (() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = getter(a);
      const vb = getter(b);
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  })();

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedRows = sortedRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  };

  return (
    <div>
      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={col.numeric ? { textAlign: "right" } : undefined}
                  >
                    {col.sortValue ? (
                      <button
                        type="button"
                        className="ui-btn ui-btn-ghost"
                        style={{ padding: "0.25rem 0.4rem", minHeight: "36px", fontWeight: 700 }}
                        onClick={() => toggleSort(col.key)}
                        aria-sort={
                          isSorted ? (sortDir === "asc" ? "ascending" : "descending") : "none"
                        }
                      >
                        {col.header} {isSorted ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => {
              const id = getRowId(row);
              return (
                <tr
                  key={id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={onRowClick ? { cursor: "pointer" } : undefined}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={col.numeric ? "tabular-nums" : undefined}
                      style={col.numeric ? { textAlign: "right" } : undefined}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: "0.75rem",
            gap: "0.5rem",
            flexWrap: "wrap"
          }}
        >
          <span
            className="tabular-nums"
            style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}
          >
            {t.components.pageInfo} {safePage + 1} / {totalPages}
          </span>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              className="ui-btn"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              {t.components.previous}
            </button>
            <button
              type="button"
              className="ui-btn"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              {t.components.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
