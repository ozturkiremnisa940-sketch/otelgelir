"use client";

import { useState, type FormEvent } from "react";
import type {
  PlatformModuleCode,
  SubscriptionPlan,
  TenantSubscription
} from "@/domain/admin/types";
import { PHASE4_DEMO_DATA } from "@/data/seed";
import { getMessages } from "@/ui/i18n/messages";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { StateView } from "@/ui/components/StateView";
import { StatusBadge, useToast } from "@/ui/components/kit";

const ALL_MODULES: readonly PlatformModuleCode[] = [
  "pms",
  "pos",
  "fb",
  "finance",
  "rms",
  "channels",
  "energy",
  "dashboard",
  "admin"
];

export default function PlatformAdminPage() {
  const { locale } = useTheme();
  const t = getMessages(locale).platform;
  const { notify } = useToast();

  const [authorized] = useState(true);
  const [tab, setTab] = useState<"tenants" | "support">("tenants");

  const [tenants, setTenants] = useState<readonly TenantSubscription[]>(
    PHASE4_DEMO_DATA.platformSubscriptions
  );
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newPlan, setNewPlan] = useState<SubscriptionPlan>("PRO");

  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState(30);
  const [submitted, setSubmitted] = useState(false);

  if (!authorized) {
    return (
      <AppShell>
        <StateView status="unauthorized" locale={locale} />
      </AppShell>
    );
  }

  const handleCreateTenant = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSlug.trim()) return;
    const created: TenantSubscription = {
      tenantId: crypto.randomUUID(),
      tenantName: newName.trim(),
      tenantSlug: newSlug.trim().toLowerCase(),
      plan: newPlan,
      isActive: true,
      enabledModules: ["pms", "pos", "finance", "dashboard", "admin"],
      usage: { propertiesCount: 1, roomsCount: 0, activeUsersCount: 1, monthlyReservations: 0 },
      updatedAt: new Date(),
      version: 1
    };
    setTenants((prev) => [created, ...prev]);
    setNewName("");
    setNewSlug("");
    notify(`Kiracı '${created.tenantName}' oluşturuldu.`, "success");
  };

  const toggleModule = (tenantId: string, mod: PlatformModuleCode) => {
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.tenantId !== tenantId) return ten;
        const exists = ten.enabledModules.includes(mod);
        const nextModules = exists
          ? ten.enabledModules.filter((m) => m !== mod)
          : [...ten.enabledModules, mod];
        return {
          ...ten,
          enabledModules: nextModules,
          version: ten.version + 1,
          updatedAt: new Date()
        };
      })
    );
  };

  const updatePlan = (tenantId: string, plan: SubscriptionPlan) => {
    setTenants((prev) =>
      prev.map((ten) =>
        ten.tenantId === tenantId ? { ...ten, plan, version: ten.version + 1 } : ten
      )
    );
    notify(`Paket '${plan}' olarak güncellendi.`, "info");
  };

  return (
    <AppShell>
      <div style={{ display: "grid", gap: "1rem" }}>
        <header
          className="ui-card"
          style={{ padding: "1.25rem", borderTop: "4px solid var(--color-primary)" }}
        >
          <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Platform Yönetici Paneli (SaaS)</h1>
          <p style={{ margin: "0.25rem 0 0 0", color: "var(--text-secondary)" }}>
            Kiracı açma, paket ve modül yetkilendirme, kullanım metrikleri ve gerekçeli destek
            erişimi.
          </p>
        </header>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            type="button"
            className={`ui-btn ${tab === "tenants" ? "ui-btn-primary" : ""}`}
            onClick={() => setTab("tenants")}
          >
            {t.tenantsTab}
          </button>
          <button
            type="button"
            className={`ui-btn ${tab === "support" ? "ui-btn-primary" : ""}`}
            onClick={() => setTab("support")}
          >
            {t.supportTab}
          </button>
        </div>

        {tab === "tenants" && (
          <div style={{ display: "grid", gap: "1rem" }}>
            <form
              onSubmit={handleCreateTenant}
              className="ui-card"
              style={{
                padding: "1rem",
                display: "flex",
                gap: "0.625rem",
                flexWrap: "wrap",
                alignItems: "flex-end"
              }}
            >
              <label style={{ display: "grid", gap: "0.25rem", flex: "1 1 200px" }}>
                <span>{t.tenantName}</span>
                <input
                  className="ui-input"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Örn. Kapadokya Taş Oteller"
                />
              </label>
              <label style={{ display: "grid", gap: "0.25rem", flex: "1 1 160px" }}>
                <span>{t.tenantSlug}</span>
                <input
                  className="ui-input"
                  required
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="kapadokya-hotels"
                />
              </label>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>{t.plan}</span>
                <select
                  className="ui-select"
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value as SubscriptionPlan)}
                >
                  <option value="STARTER">STARTER</option>
                  <option value="PRO">PRO</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </label>
              <button type="submit" className="ui-btn ui-btn-primary">
                + {t.createTenant}
              </button>
            </form>

            {tenants.map((ten) => (
              <article
                key={ten.tenantId}
                className="ui-card"
                style={{ padding: "1rem", display: "grid", gap: "0.75rem" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem"
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{ten.tenantName}</h2>
                    <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      <code>{ten.tenantSlug}</code> · v{ten.version}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    <StatusBadge
                      tone="success"
                      label={`${ten.usage.propertiesCount} Tesis · ${ten.usage.roomsCount} Oda · ${ten.usage.activeUsersCount} Kullanıcı · ${ten.usage.monthlyReservations} Rez/ay`}
                    />
                    <select
                      className="ui-select"
                      aria-label={`${ten.tenantName} ${t.plan}`}
                      value={ten.plan}
                      onChange={(e) => updatePlan(ten.tenantId, e.target.value as SubscriptionPlan)}
                    >
                      <option value="STARTER">STARTER</option>
                      <option value="PRO">PRO</option>
                      <option value="ENTERPRISE">ENTERPRISE</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                  {ALL_MODULES.map((mod) => {
                    const enabled = ten.enabledModules.includes(mod);
                    return (
                      <button
                        key={mod}
                        type="button"
                        className={`ui-btn ${enabled ? "ui-btn-primary" : ""}`}
                        aria-pressed={enabled}
                        onClick={() => toggleModule(ten.tenantId, mod)}
                      >
                        {mod.toUpperCase()} {enabled ? "✓" : "✕"}
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === "support" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="ui-card"
            style={{ maxWidth: "36rem", padding: "1.25rem", display: "grid", gap: "0.875rem" }}
          >
            <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{t.title}</h2>
            <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              {t.subtitle}
            </p>
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>{t.reasonLabel}</span>
              <textarea
                className="ui-input"
                required
                minLength={10}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </label>
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>{t.durationLabel}</span>
              <input
                className="ui-input"
                type="number"
                min={1}
                max={120}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </label>
            <button type="submit" className="ui-btn ui-btn-primary">
              {t.grantButton}
            </button>
            {submitted && <p role="status">Destek erişim talebi denetim izine kaydedildi.</p>}
          </form>
        )}
      </div>
    </AppShell>
  );
}
