"use client";

import Link from "next/link";
import { useState } from "react";
import { applyApprovalRequest, decideApprovalRequest } from "@/domain/admin/approval";
import { clonePropertyTemplate } from "@/domain/admin/property-wizard";
import type {
  ApprovalRequest,
  CsvImportKind,
  NotificationItem,
  PropertyWizardConfig,
  UserMembershipSummary
} from "@/domain/admin/types";
import { PHASE2_SEED, PHASE4_DEMO_DATA } from "@/data/seed";
import { InMemoryAuditStore, type AuditLogEntry } from "@/service/audit/audit-log";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { KpiCard, StatusBadge } from "@/ui/components/kit";
import { StateView } from "@/ui/components/StateView";
import { UserManagementTab } from "@/ui/components/admin/UserManagementTab";
import { RoleMatrixTab } from "@/ui/components/admin/RoleMatrixTab";
import { ApprovalCenterTab } from "@/ui/components/admin/ApprovalCenterTab";
import { NotificationCenterTab } from "@/ui/components/admin/NotificationCenterTab";
import { AuditLogTab } from "@/ui/components/admin/AuditLogTab";
import { PropertyWizardTab } from "@/ui/components/admin/PropertyWizardTab";
import { getMessages } from "@/ui/i18n/messages";

type AdminTab = "users" | "matrix" | "approvals" | "notifications" | "audit" | "wizard";

function createInitialAuditEntries(): AuditLogEntry[] {
  const store = new InMemoryAuditStore();
  const tenantId = PHASE2_SEED.tenants[0]!.id;
  const propertyId = PHASE2_SEED.properties[0]!.id;
  const adminId = PHASE4_DEMO_DATA.users[0]!.userId;

  store.append("51000000-0000-4000-8000-000000000001", {
    tenantId,
    propertyId,
    actorUserId: adminId,
    actorType: "USER",
    action: "admin.property.wizard_saved",
    resourceType: "property_wizard",
    resourceId: propertyId,
    ipAddress: "10.0.1.12",
    userAgent: "OtelOS-Web/1.0",
    beforeState: { roomsCount: 3, taxRateBps: 800 },
    afterState: { roomsCount: 4, taxRateBps: 1000 },
    createdAt: new Date("2026-12-27T08:30:00Z")
  });
  store.append("51000000-0000-4000-8000-000000000002", {
    tenantId,
    propertyId,
    actorUserId: PHASE4_DEMO_DATA.users[2]!.userId,
    actorType: "USER",
    action: "admin.approval.approved",
    resourceType: "approval_request",
    resourceId: PHASE4_DEMO_DATA.approvals[2]!.id,
    reason: "Misafir sağlık gerekçesiyle erken ayrıldı, onaylandı.",
    ipAddress: "10.0.1.18",
    userAgent: "OtelOS-Web/1.0",
    beforeState: { status: "PENDING", version: 1 },
    afterState: { status: "APPROVED", version: 2 },
    createdAt: new Date("2026-12-27T12:05:00Z")
  });

  return [...store.listByTenant(tenantId)];
}

export default function AdminPage() {
  const { locale } = useTheme();
  const t = getMessages(locale).admin;

  const [authorized] = useState(true);
  const [loading] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("approvals");
  const [activePropertyId, setActivePropertyId] = useState<string>(PHASE2_SEED.properties[0]!.id);

  const currentUser = PHASE4_DEMO_DATA.users[0]!;
  const [users, setUsers] = useState<readonly UserMembershipSummary[]>(PHASE4_DEMO_DATA.users);
  const [approvals, setApprovals] = useState<readonly ApprovalRequest[]>(
    PHASE4_DEMO_DATA.approvals
  );
  const [notifications, setNotifications] = useState<readonly NotificationItem[]>(
    PHASE4_DEMO_DATA.notifications
  );
  const [propertyConfigs, setPropertyConfigs] = useState<readonly PropertyWizardConfig[]>(
    PHASE4_DEMO_DATA.propertyConfigs
  );
  const [auditEntries, setAuditEntries] =
    useState<readonly AuditLogEntry[]>(createInitialAuditEntries);

  const appendAudit = (
    action: string,
    resourceType: string,
    resourceId: string,
    beforeState?: unknown,
    afterState?: unknown,
    reason?: string
  ) => {
    const store = new InMemoryAuditStore();
    for (const e of auditEntries) {
      store.append(e.id, e);
    }
    const added = store.append(crypto.randomUUID(), {
      tenantId: currentUser.tenantId,
      propertyId: activePropertyId,
      actorUserId: currentUser.userId,
      actorType: "USER",
      action,
      resourceType,
      resourceId,
      reason: reason ?? null,
      ipAddress: "127.0.0.1",
      userAgent: "OtelOS-UI",
      beforeState,
      afterState
    });
    setAuditEntries((prev) => [added, ...prev]);
  };

  if (!authorized) {
    return (
      <AppShell>
        <StateView status="unauthorized" locale={locale} />
      </AppShell>
    );
  }

  if (loading) {
    return (
      <AppShell>
        <StateView status="loading" locale={locale} />
      </AppShell>
    );
  }

  const pendingApprovalsCount = approvals.filter((a) => a.status === "PENDING").length;
  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;
  const activeUsersCount = users.filter((u) => u.isActive).length;

  return (
    <AppShell activePropertyId={activePropertyId} onPropertyChange={setActivePropertyId}>
      {/* Modül 9 Pembe Vurgu Başlığı (docs/TASARIM.md) */}
      <header
        className="ui-card"
        style={{
          padding: "1.25rem 1.5rem",
          marginBottom: "1rem",
          borderTop: "4px solid var(--color-vivid)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem"
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              marginBottom: "0.25rem"
            }}
          >
            <StatusBadge tone="vivid" label="Modül 9 · Yönetim" />
            <StatusBadge tone="info" label="Pembe Vurgu" />
          </div>
          <h1 style={{ margin: 0, fontSize: "1.5rem" }}>{t.title}</h1>
          <p
            style={{ margin: "0.25rem 0 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}
          >
            {t.subtitle}
          </p>
        </div>

        <Link href="/platform-admin" className="ui-btn">
          Platform Paneli →
        </Link>
      </header>

      {/* 4 KPI Kartı */}
      <section className="kpi-grid" style={{ marginBottom: "1rem" }}>
        <KpiCard
          label={t.kpis.activeUsers}
          value={String(activeUsersCount)}
          delta="+1 bu hafta"
          tone="info"
          locale={locale}
        />
        <KpiCard
          label={t.kpis.pendingApprovals}
          value={String(pendingApprovalsCount)}
          delta="5 onay tipi aktif"
          tone="warning"
          locale={locale}
        />
        <KpiCard
          label={t.kpis.unreadNotifications}
          value={String(unreadNotificationsCount)}
          delta="Uygulama + E-posta"
          tone="vivid"
          locale={locale}
        />
        <KpiCard
          label={t.kpis.setupReadiness}
          value="%100"
          delta="< 30 dk kurulum"
          tone="success"
          locale={locale}
        />
      </section>

      {/* Bugün ilgilenmen gerekenler */}
      <section
        className="ui-card"
        style={{
          padding: "0.75rem 1rem",
          marginBottom: "1rem",
          display: "flex",
          gap: "0.5rem",
          flexWrap: "wrap",
          alignItems: "center"
        }}
      >
        <strong style={{ fontSize: "0.875rem" }}>Bugün ilgilenmen gerekenler:</strong>
        <button type="button" className="ui-btn" onClick={() => setActiveTab("approvals")}>
          {pendingApprovalsCount} bekleyen onay talebi
        </button>
        <button type="button" className="ui-btn" onClick={() => setActiveTab("notifications")}>
          {unreadNotificationsCount} okunmamış bildirim
        </button>
      </section>

      {/* Sekmeler */}
      <nav
        aria-label="Yönetim Sekmeleri"
        style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}
      >
        {(
          [
            ["users", t.tabs.users],
            ["matrix", t.tabs.matrix],
            ["approvals", t.tabs.approvals],
            ["notifications", t.tabs.notifications],
            ["audit", t.tabs.audit],
            ["wizard", t.tabs.wizard]
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`ui-btn ${activeTab === key ? "ui-btn-primary" : ""}`}
            aria-pressed={activeTab === key}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Sekme İçerikleri */}
      {activeTab === "users" && (
        <UserManagementTab
          users={users}
          currentUserId={currentUser.userId}
          locale={locale}
          onInvite={(input) => {
            const prop = PHASE2_SEED.properties.find((p) => p.id === input.propertyId);
            const newUser: UserMembershipSummary = {
              userId: crypto.randomUUID(),
              tenantId: currentUser.tenantId,
              email: input.email.trim().toLowerCase(),
              fullName: input.fullName.trim(),
              isActive: true,
              mfaEnabled: false,
              propertyId: input.propertyId,
              propertyName: prop?.name ?? "Tesis",
              roleCode: input.roleCode,
              departmentCode: input.departmentCode,
              invitedAt: new Date()
            };
            setUsers((prev) => [newUser, ...prev]);
            appendAudit("admin.user.invited", "user", newUser.userId, null, {
              email: newUser.email,
              roleCode: newUser.roleCode
            });
          }}
          onDeactivate={(userId, reason) => {
            setUsers((prev) =>
              prev.map((u) => (u.userId === userId ? { ...u, isActive: false } : u))
            );
            appendAudit(
              "admin.user.deactivated",
              "user",
              userId,
              { isActive: true },
              { isActive: false },
              reason
            );
          }}
          onAssignRole={(userId, propertyId, roleCode, departmentCode) => {
            const prop = PHASE2_SEED.properties.find((p) => p.id === propertyId);
            setUsers((prev) =>
              prev.map((u) =>
                u.userId === userId
                  ? {
                      ...u,
                      propertyId,
                      propertyName: prop?.name ?? u.propertyName,
                      roleCode,
                      departmentCode
                    }
                  : u
              )
            );
            appendAudit("admin.user.role_assigned", "membership", userId, null, {
              propertyId,
              roleCode,
              departmentCode
            });
          }}
        />
      )}

      {activeTab === "matrix" && <RoleMatrixTab locale={locale} />}

      {activeTab === "approvals" && (
        <ApprovalCenterTab
          approvals={approvals}
          currentUserId={currentUser.userId}
          locale={locale}
          onDecide={(requestId, decision, reason) => {
            setApprovals((prev) =>
              prev.map((r) => {
                if (r.id !== requestId) return r;
                const next = decideApprovalRequest(r, {
                  approverUserId: currentUser.userId,
                  approverName: currentUser.fullName,
                  decision,
                  reason
                });
                appendAudit(
                  decision === "APPROVE" ? "admin.approval.approved" : "admin.approval.rejected",
                  "approval_request",
                  requestId,
                  { status: r.status },
                  { status: next.status },
                  reason
                );
                return next;
              })
            );
          }}
          onApply={(requestId) => {
            setApprovals((prev) =>
              prev.map((r) => {
                if (r.id !== requestId) return r;
                const next = applyApprovalRequest(r);
                appendAudit(
                  "admin.approval.applied",
                  "approval_request",
                  requestId,
                  { status: r.status },
                  { status: next.status }
                );
                return next;
              })
            );
          }}
        />
      )}

      {activeTab === "notifications" && (
        <NotificationCenterTab
          notifications={notifications}
          locale={locale}
          onMarkRead={(id) =>
            setNotifications((prev) =>
              prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: new Date() } : n))
            )
          }
        />
      )}

      {activeTab === "audit" && <AuditLogTab entries={auditEntries} locale={locale} />}

      {activeTab === "wizard" && (
        <PropertyWizardTab
          configs={propertyConfigs}
          activePropertyId={activePropertyId}
          locale={locale}
          onSaveWizard={(cfg) => {
            setPropertyConfigs((prev) =>
              prev.map((p) => (p.propertyId === cfg.propertyId ? cfg : p))
            );
            appendAudit("admin.property.wizard_saved", "property_wizard", cfg.propertyId, null, {
              rooms: cfg.rooms.length,
              roomTypes: cfg.roomTypes.length
            });
          }}
          onCloneProperty={(sourcePropertyId, newCode, newName) => {
            const source = propertyConfigs.find((p) => p.propertyId === sourcePropertyId);
            if (!source) return;
            const cloned = clonePropertyTemplate(source, {
              propertyId: crypto.randomUUID(),
              propertyCode: newCode,
              propertyName: newName,
              includeRooms: false
            });
            setPropertyConfigs((prev) => [...prev, cloned]);
            appendAudit(
              "admin.property.cloned_from_template",
              "property",
              cloned.propertyId,
              null,
              {
                sourcePropertyId,
                propertyCode: cloned.propertyCode
              }
            );
          }}
          onCommitCsv={(kind: CsvImportKind, csvText: string) => {
            const lineCount = csvText.trim().split(/\r?\n/).length - 1;
            appendAudit("admin.csv.imported", `csv_${kind.toLowerCase()}`, activePropertyId, null, {
              kind,
              rows: lineCount
            });
          }}
        />
      )}
    </AppShell>
  );
}
