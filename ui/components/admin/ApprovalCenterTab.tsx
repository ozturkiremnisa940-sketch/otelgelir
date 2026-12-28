"use client";

import { useState } from "react";
import { APPROVAL_TYPE_LABELS } from "@/domain/admin/approval";
import type { ApprovalRequest, ApprovalStatus, ApprovalType } from "@/domain/admin/types";
import { formatMoney } from "@/ui/i18n/format";
import { getMessages, type Locale } from "@/ui/i18n/messages";
import {
  DataTable,
  FilterBar,
  ReasonDialog,
  StatusBadge,
  useToast,
  type BadgeTone,
  type TableColumn
} from "@/ui/components/kit";

interface ApprovalCenterTabProps {
  readonly approvals: readonly ApprovalRequest[];
  readonly currentUserId: string;
  readonly locale: Locale;
  readonly onDecide: (requestId: string, decision: "APPROVE" | "REJECT", reason: string) => void;
  readonly onApply: (requestId: string) => void;
}

const STATUS_TONE: Record<ApprovalStatus, BadgeTone> = {
  PENDING: "warning",
  APPROVED: "info",
  REJECTED: "danger",
  EXPIRED: "neutral",
  APPLIED: "success"
};

export function ApprovalCenterTab({
  approvals,
  currentUserId,
  locale,
  onDecide,
  onApply
}: ApprovalCenterTabProps) {
  const t = getMessages(locale).admin;
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [decisionTarget, setDecisionTarget] = useState<{
    req: ApprovalRequest;
    decision: "APPROVE" | "REJECT";
  } | null>(null);

  const filtered = approvals.filter((a) => {
    if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
    if (typeFilter !== "ALL" && a.type !== typeFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !`${a.title} ${a.description} ${a.requesterName} ${a.resourceId}`.toLowerCase().includes(q)
      )
        return false;
    }
    return true;
  });

  const columns: TableColumn<ApprovalRequest>[] = [
    {
      key: "type",
      header: "Onay Tipi",
      sortValue: (r) => r.type,
      render: (r) => <StatusBadge tone="info" label={APPROVAL_TYPE_LABELS[r.type][locale]} />
    },
    {
      key: "title",
      header: "Talep",
      sortValue: (r) => r.title,
      render: (r) => (
        <div>
          <strong>{r.title}</strong>
          <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
            {r.description} · Talep eden: {r.requesterName}
          </div>
        </div>
      )
    },
    {
      key: "amount",
      header: "Tutar",
      numeric: true,
      sortValue: (r) => r.amountMinor ?? 0,
      render: (r) =>
        r.amountMinor !== null ? (
          <span className="tabular-nums">
            {formatMoney({ amountMinor: r.amountMinor, currency: r.currency }, locale)}
          </span>
        ) : (
          "—"
        )
    },
    {
      key: "status",
      header: "Durum",
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge tone={STATUS_TONE[r.status]} label={r.status} />
    },
    {
      key: "actions",
      header: "İşlem",
      render: (r) => {
        const isSelf = r.requesterUserId === currentUserId;
        if (r.status === "PENDING") {
          return (
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="ui-btn ui-btn-primary"
                disabled={isSelf}
                title={isSelf ? t.selfApprovalBlocked : undefined}
                onClick={() => setDecisionTarget({ req: r, decision: "APPROVE" })}
              >
                {t.approve}
              </button>
              <button
                type="button"
                className="ui-btn"
                disabled={isSelf}
                title={isSelf ? t.selfApprovalBlocked : undefined}
                onClick={() => setDecisionTarget({ req: r, decision: "REJECT" })}
              >
                {t.reject}
              </button>
              {isSelf && (
                <span style={{ fontSize: "0.75rem", color: "var(--color-energy-dark)" }}>
                  {t.selfApprovalBlocked}
                </span>
              )}
            </div>
          );
        }
        if (r.status === "APPROVED") {
          return (
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={() => {
                onApply(r.id);
                notify("Onaylanan talep uygulandı.", "success");
              }}
            >
              {t.apply}
            </button>
          );
        }
        return (
          <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
            {r.decisionReason ?? "—"}
          </span>
        );
      }
    }
  ];

  return (
    <section aria-label={t.tabs.approvals}>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        {(
          [
            "ALL",
            "PRICE_CHANGE",
            "FOLIO_OVERRIDE",
            "REFUND",
            "INVENTORY_VARIANCE",
            "PAYMENT"
          ] as const
        ).map((tp) => (
          <button
            key={tp}
            type="button"
            className={`ui-btn ${typeFilter === tp ? "ui-btn-primary" : ""}`}
            onClick={() => setTypeFilter(tp)}
          >
            {tp === "ALL" ? "Tüm Tipler" : APPROVAL_TYPE_LABELS[tp as ApprovalType][locale]}
          </button>
        ))}
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        statusOptions={[
          { value: "ALL", label: "Tüm Durumlar" },
          { value: "PENDING", label: "Bekleyen" },
          { value: "APPROVED", label: "Onaylandı" },
          { value: "APPLIED", label: "Uygulandı" },
          { value: "REJECTED", label: "Reddedildi" },
          { value: "EXPIRED", label: "Süre Aşımı" }
        ]}
        onClear={() => {
          setSearch("");
          setStatusFilter("ALL");
          setTypeFilter("ALL");
        }}
        locale={locale}
      />

      <DataTable rows={filtered} columns={columns} getRowId={(r) => r.id} locale={locale} />

      <ReasonDialog
        open={decisionTarget !== null}
        title={
          decisionTarget
            ? `${decisionTarget.decision === "APPROVE" ? t.approve : t.reject}: ${decisionTarget.req.title}`
            : ""
        }
        description="Onay motoru kararları denetim izine zincirleme hash ile kaydedilir."
        onCancel={() => setDecisionTarget(null)}
        onSubmit={(reason) => {
          if (decisionTarget) {
            onDecide(decisionTarget.req.id, decisionTarget.decision, reason);
            notify(
              decisionTarget.decision === "APPROVE" ? "Talep onaylandı." : "Talep reddedildi.",
              decisionTarget.decision === "APPROVE" ? "success" : "warning"
            );
          }
          setDecisionTarget(null);
        }}
        locale={locale}
      />
    </section>
  );
}
