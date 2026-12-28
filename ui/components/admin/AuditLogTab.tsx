"use client";

import { useState } from "react";
import type { AuditLogEntry } from "@/service/audit/audit-log";
import { diffAuditStates } from "@/service/admin/audit-query-service";
import {
  DataTable,
  FilterBar,
  SidePanel,
  StatusBadge,
  useToast,
  type TableColumn
} from "@/ui/components/kit";
import { getMessages, type Locale } from "@/ui/i18n/messages";

interface AuditLogTabProps {
  readonly entries: readonly AuditLogEntry[];
  readonly locale: Locale;
}

export function AuditLogTab({ entries, locale }: AuditLogTabProps) {
  const t = getMessages(locale).admin;
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  const filtered = entries.filter((e) => {
    if (actorFilter !== "ALL" && e.actorType !== actorFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !`${e.action} ${e.resourceType} ${e.resourceId} ${e.reason ?? ""}`.toLowerCase().includes(q)
      )
        return false;
    }
    return true;
  });

  const handleExport = () => {
    const header = "id,createdAt,actorType,action,resourceType,resourceId,reason,entryHash";
    const lines = filtered.map((r) =>
      [
        r.id,
        r.createdAt.toISOString(),
        r.actorType,
        r.action,
        r.resourceType,
        r.resourceId,
        r.reason ?? "",
        r.entryHash
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header, ...lines].join("\n");
    if (typeof window !== "undefined" && typeof Blob !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "audit-logs.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    notify(`${filtered.length} denetim kaydı CSV olarak dışa aktarıldı.`, "success");
  };

  const columns: TableColumn<AuditLogEntry>[] = [
    {
      key: "time",
      header: "Zaman (UTC)",
      sortValue: (r) => r.createdAt.getTime(),
      render: (r) => (
        <span className="tabular-nums">
          {r.createdAt.toISOString().slice(0, 19).replace("T", " ")}
        </span>
      )
    },
    {
      key: "action",
      header: "Eylem",
      sortValue: (r) => r.action,
      render: (r) => <code>{r.action}</code>
    },
    {
      key: "actor",
      header: "Aktör",
      render: (r) => <StatusBadge tone="info" label={r.actorType} />
    },
    {
      key: "resource",
      header: "Kaynak",
      render: (r) => (
        <span>
          {r.resourceType} / <code>{r.resourceId.slice(0, 12)}</code>
        </span>
      )
    },
    {
      key: "compare",
      header: "Karşılaştırma",
      render: (r) => (
        <button type="button" className="ui-btn" onClick={() => setSelectedEntry(r)}>
          {t.compareBeforeAfter}
        </button>
      )
    }
  ];

  const diffs = selectedEntry
    ? diffAuditStates(selectedEntry.beforeState, selectedEntry.afterState)
    : [];

  return (
    <section aria-label={t.tabs.audit}>
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        statusFilter={actorFilter}
        onStatusFilterChange={setActorFilter}
        statusOptions={[
          { value: "ALL", label: "Tüm Aktörler" },
          { value: "USER", label: "USER" },
          { value: "PLATFORM_ADMIN", label: "PLATFORM_ADMIN" },
          { value: "SYSTEM", label: "SYSTEM" }
        ]}
        onExport={handleExport}
        onClear={() => {
          setSearch("");
          setActorFilter("ALL");
        }}
        locale={locale}
      />

      <DataTable
        rows={filtered}
        columns={columns}
        getRowId={(r) => r.id}
        onRowClick={(row) => setSelectedEntry(row)}
        locale={locale}
      />

      <SidePanel
        open={selectedEntry !== null}
        title={selectedEntry ? selectedEntry.action : ""}
        subtitle={selectedEntry ? `Hash: ${selectedEntry.entryHash.slice(0, 20)}...` : ""}
        onClose={() => setSelectedEntry(null)}
        locale={locale}
      >
        {selectedEntry && (
          <div style={{ display: "grid", gap: "1rem" }}>
            <div style={{ fontSize: "0.875rem" }}>
              <strong>Gerekçe:</strong> {selectedEntry.reason ?? "—"}
            </div>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Alan</th>
                    <th>Önce (Before)</th>
                    <th>Sonra (After)</th>
                  </tr>
                </thead>
                <tbody>
                  {diffs.length === 0 ? (
                    <tr>
                      <td colSpan={3}>Karşılaştırılacak alan değişikliği yok.</td>
                    </tr>
                  ) : (
                    diffs.map((d) => (
                      <tr key={d.field}>
                        <td>
                          <code>{d.field}</code>
                        </td>
                        <td>{JSON.stringify(d.beforeValue)}</td>
                        <td>{JSON.stringify(d.afterValue)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SidePanel>
    </section>
  );
}
