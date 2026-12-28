"use client";

import { useState } from "react";
import { PERMISSIONS, ROLE_TEMPLATES, type RoleTemplateCode } from "@/domain/rbac/permissions";
import { StatusBadge } from "@/ui/components/kit";
import type { Locale } from "@/ui/i18n/messages";

interface RoleMatrixTabProps {
  readonly locale: Locale;
}

export function RoleMatrixTab({ locale }: RoleMatrixTabProps) {
  const [moduleFilter, setModuleFilter] = useState<string>("ALL");
  const roles = Object.values(ROLE_TEMPLATES);
  const allPermissions = Object.values(PERMISSIONS);

  const modules = Array.from(new Set(allPermissions.map((p) => p.split(".")[0]!)));
  const visiblePermissions = allPermissions.filter((p) =>
    moduleFilter === "ALL" ? true : p.startsWith(`${moduleFilter}.`)
  );

  const formatGrantBadge = (roleCode: RoleTemplateCode, perm: string) => {
    const role = ROLE_TEMPLATES[roleCode];
    const grant = role.grants.find((g) => g.permission === perm);
    if (!grant) {
      return <span style={{ color: "var(--text-muted)" }}>—</span>;
    }
    const tags: string[] = [];
    if (grant.conditions?.requireSameProperty) tags.push("Tesis");
    if (grant.conditions?.requireSameDepartment) tags.push("Dept");
    if (grant.conditions?.requireActiveShift) tags.push("Vardiya");
    if (grant.conditions?.maxAmountMinor !== undefined) {
      tags.push(`≤${Math.round(grant.conditions.maxAmountMinor / 100)} TRY`);
    }

    return (
      <div
        style={{
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "0.2rem"
        }}
      >
        <StatusBadge tone="success" label="✓" />
        {tags.length > 0 && (
          <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>
            {tags.join(" · ")}
          </span>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label={locale === "tr" ? "Görsel Rol-İzin Matrisi" : "Visual Role-Permission Matrix"}
    >
      <div
        style={{
          display: "flex",
          gap: "0.5rem",
          flexWrap: "wrap",
          marginBottom: "1rem",
          alignItems: "center"
        }}
      >
        <span style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
          Modül Filtresi:
        </span>
        <button
          type="button"
          className={`ui-btn ${moduleFilter === "ALL" ? "ui-btn-primary" : ""}`}
          onClick={() => setModuleFilter("ALL")}
        >
          Tümü ({allPermissions.length})
        </button>
        {modules.map((mod) => (
          <button
            key={mod}
            type="button"
            className={`ui-btn ${moduleFilter === mod ? "ui-btn-primary" : ""}`}
            onClick={() => setModuleFilter(mod)}
          >
            {mod.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>İzin Kodu (modül.kaynak.eylem)</th>
              {roles.map((r) => (
                <th key={r.code} style={{ textAlign: "center" }}>
                  <div>{locale === "tr" ? r.nameTr : r.nameEn}</div>
                  <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                    {r.mfaRequired ? "MFA Zorunlu" : "Standart"}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiblePermissions.map((perm) => (
              <tr key={perm}>
                <td>
                  <code>{perm}</code>
                </td>
                {roles.map((r) => (
                  <td key={r.code} style={{ textAlign: "center" }}>
                    {formatGrantBadge(r.code, perm)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
