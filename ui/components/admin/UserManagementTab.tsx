"use client";

import { useState, type FormEvent } from "react";
import type { UserMembershipSummary } from "@/domain/admin/types";
import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import { PHASE2_SEED } from "@/data/seed";
import { getMessages, type Locale } from "@/ui/i18n/messages";
import {
  DataTable,
  FilterBar,
  ReasonDialog,
  SidePanel,
  StatusBadge,
  useToast,
  type TableColumn
} from "@/ui/components/kit";

interface UserManagementTabProps {
  readonly users: readonly UserMembershipSummary[];
  readonly currentUserId: string;
  readonly locale: Locale;
  readonly onInvite: (input: {
    email: string;
    fullName: string;
    propertyId: string;
    roleCode: string;
    departmentCode: string | null;
  }) => void;
  readonly onDeactivate: (userId: string, reason: string) => void;
  readonly onAssignRole: (
    userId: string,
    propertyId: string,
    roleCode: string,
    departmentCode: string | null
  ) => void;
}

export function UserManagementTab({
  users,
  currentUserId,
  locale,
  onInvite,
  onDeactivate,
  onAssignRole
}: UserManagementTabProps) {
  const t = getMessages(locale).admin;
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserMembershipSummary | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserMembershipSummary | null>(null);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [propertyId, setPropertyId] = useState<string>(PHASE2_SEED.properties[0]?.id ?? "");
  const [roleCode, setRoleCode] = useState<string>("FRONT_DESK");
  const [departmentCode, setDepartmentCode] = useState<string>("FO");

  const [editPropertyId, setEditPropertyId] = useState<string>(PHASE2_SEED.properties[0]?.id ?? "");
  const [editRoleCode, setEditRoleCode] = useState<string>("FRONT_DESK");
  const [editDeptCode, setEditDeptCode] = useState<string>("FO");

  const filtered = users.filter((u) => {
    if (statusFilter === "ACTIVE" && !u.isActive) return false;
    if (statusFilter === "INACTIVE" && u.isActive) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${u.fullName} ${u.email} ${u.roleCode} ${u.propertyName}`.toLowerCase().includes(q))
        return false;
    }
    return true;
  });

  const handleInviteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || !fullName.trim()) {
      notify("Geçerli ad soyad ve e-posta girin.", "error");
      return;
    }
    onInvite({
      email,
      fullName,
      propertyId,
      roleCode,
      departmentCode: departmentCode || null
    });
    setEmail("");
    setFullName("");
    setInviteOpen(false);
    notify("Kullanıcı daveti oluşturuldu ve denetim izine yazıldı.", "success");
  };

  const columns: TableColumn<UserMembershipSummary>[] = [
    {
      key: "fullName",
      header: "Kullanıcı",
      sortValue: (r) => r.fullName,
      render: (r) => (
        <div>
          <strong>{r.fullName}</strong>
          <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{r.email}</div>
        </div>
      )
    },
    {
      key: "property",
      header: "Tesis",
      sortValue: (r) => r.propertyName,
      render: (r) => r.propertyName
    },
    {
      key: "role",
      header: "Rol",
      sortValue: (r) => r.roleCode,
      render: (r) => <StatusBadge tone="info" label={r.roleCode} />
    },
    {
      key: "mfa",
      header: "MFA",
      render: (r) => (
        <StatusBadge
          tone={r.mfaEnabled ? "success" : "warning"}
          label={r.mfaEnabled ? "TOTP Aktif" : "Kurulmadı"}
        />
      )
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => (
        <StatusBadge
          tone={r.isActive ? "success" : "neutral"}
          label={r.isActive ? "Aktif" : "Pasif"}
        />
      )
    },
    {
      key: "actions",
      header: "İşlem",
      render: (r) => (
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="ui-btn"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedUser(r);
              setEditPropertyId(r.propertyId);
              setEditRoleCode(r.roleCode);
              setEditDeptCode(r.departmentCode ?? "");
            }}
          >
            {t.assignRole}
          </button>
          {r.isActive && r.userId !== currentUserId && (
            <button
              type="button"
              className="ui-btn"
              onClick={(e) => {
                e.stopPropagation();
                setDeactivateTarget(r);
              }}
            >
              {t.deactivate}
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <section aria-label={t.tabs.users}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "0.75rem",
          flexWrap: "wrap",
          gap: "0.75rem"
        }}
      >
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          statusOptions={[
            { value: "ALL", label: "Tüm Durumlar" },
            { value: "ACTIVE", label: "Aktif" },
            { value: "INACTIVE", label: "Pasif" }
          ]}
          onClear={() => {
            setSearch("");
            setStatusFilter("ALL");
          }}
          locale={locale}
        />
        <button type="button" className="ui-btn ui-btn-primary" onClick={() => setInviteOpen(true)}>
          + {t.inviteUser}
        </button>
      </div>

      <DataTable rows={filtered} columns={columns} getRowId={(r) => r.userId} locale={locale} />

      <SidePanel
        open={inviteOpen}
        title={t.inviteUser}
        subtitle="Davet edilen kullanıcı ilk girişte parola ve gerekiyorsa TOTP MFA kurar."
        onClose={() => setInviteOpen(false)}
        locale={locale}
      >
        <form onSubmit={handleInviteSubmit} style={{ display: "grid", gap: "0.875rem" }}>
          <label style={{ display: "grid", gap: "0.25rem" }}>
            <span>Ad Soyad</span>
            <input
              className="ui-input"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: "0.25rem" }}>
            <span>E-posta</span>
            <input
              className="ui-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: "0.25rem" }}>
            <span>Tesis</span>
            <select
              className="ui-select"
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
            >
              {PHASE2_SEED.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "grid", gap: "0.25rem" }}>
            <span>Rol Şablonu</span>
            <select
              className="ui-select"
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value)}
            >
              {Object.values(ROLE_TEMPLATES).map((role) => (
                <option key={role.code} value={role.code}>
                  {role.nameTr} ({role.code})
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "grid", gap: "0.25rem" }}>
            <span>Departman Kodu (Opsiyonel)</span>
            <input
              className="ui-input"
              value={departmentCode}
              onChange={(e) => setDepartmentCode(e.target.value)}
              placeholder="FO, HK, FB, FIN"
            />
          </label>
          <button type="submit" className="ui-btn ui-btn-primary">
            Daveti Gönder
          </button>
        </form>
      </SidePanel>

      <SidePanel
        open={selectedUser !== null}
        title={selectedUser ? `${selectedUser.fullName} — ${t.assignRole}` : ""}
        subtitle={selectedUser?.email}
        onClose={() => setSelectedUser(null)}
        locale={locale}
      >
        {selectedUser && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAssignRole(selectedUser.userId, editPropertyId, editRoleCode, editDeptCode || null);
              setSelectedUser(null);
              notify("Tesis ve rol ataması güncellendi.", "success");
            }}
            style={{ display: "grid", gap: "0.875rem" }}
          >
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>Tesis</span>
              <select
                className="ui-select"
                value={editPropertyId}
                onChange={(e) => setEditPropertyId(e.target.value)}
              >
                {PHASE2_SEED.properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>Rol</span>
              <select
                className="ui-select"
                value={editRoleCode}
                onChange={(e) => setEditRoleCode(e.target.value)}
              >
                {Object.values(ROLE_TEMPLATES).map((role) => (
                  <option key={role.code} value={role.code}>
                    {role.nameTr}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>Departman Kodu</span>
              <input
                className="ui-input"
                value={editDeptCode}
                onChange={(e) => setEditDeptCode(e.target.value)}
              />
            </label>
            <button type="submit" className="ui-btn ui-btn-primary">
              Atamayı Kaydet
            </button>
          </form>
        )}
      </SidePanel>

      <ReasonDialog
        open={deactivateTarget !== null}
        title={`${deactivateTarget?.fullName ?? ""} — ${t.deactivate}`}
        description="Pasifleştirilen kullanıcının aktif oturumları sonlandırılır ve denetim izine kaydedilir."
        onCancel={() => setDeactivateTarget(null)}
        onSubmit={(reason) => {
          if (deactivateTarget) {
            onDeactivate(deactivateTarget.userId, reason);
            notify("Kullanıcı pasifleştirildi.", "warning");
          }
          setDeactivateTarget(null);
        }}
        locale={locale}
      />
    </section>
  );
}
