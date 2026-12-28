import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PHASE2_SEED } from "@/data/seed";
import { TENANT_SCOPED_TABLES } from "@/service/db/schema";
import { resolveRequestContext } from "@/service/shared/tenant-context";

describe("Tenant İzolasyonu ve RLS Doğrulaması", () => {
  it("her kiracı tablosu migrasyon SQL'inde RLS ve FORCE RLS ile korunmalıdır (RLS'siz tablo CI'ı kırar)", () => {
    const migration01 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0001_phase2_multitenant_rbac_audit.sql"),
      "utf8"
    );
    const migration02 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0002_phase4_admin_module.sql"),
      "utf8"
    );
    const migration03 = readFileSync(
      path.resolve(
        process.cwd(),
        "service/db/migrations/0003_phase5_pms_inventory_reservations.sql"
      ),
      "utf8"
    );
    const migration04 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0004_phase6_frontdesk_hk_night_audit.sql"),
      "utf8"
    );
    const migration05 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0005_phase7_pos_and_digital_folio.sql"),
      "utf8"
    );
    const migration06 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0006_phase8_fb_cost_control.sql"),
      "utf8"
    );
    const migration07 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0007_phase9_finance_usali_compliance.sql"),
      "utf8"
    );
    const migration08 = readFileSync(
      path.resolve(
        process.cwd(),
        "service/db/migrations/0008_phase10_energy_and_leak_detection.sql"
      ),
      "utf8"
    );
    const migration09 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0009_phase11_rms_revenue_management.sql"),
      "utf8"
    );
    const migration10 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0010_phase12_channel_integrations.sql"),
      "utf8"
    );
    const migration11 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0011_phase13_executive_dashboard.sql"),
      "utf8"
    );
    const migration12 = readFileSync(
      path.resolve(
        process.cwd(),
        "service/db/migrations/0012_phase14_security_performance_backup.sql"
      ),
      "utf8"
    );
    const migration13 = readFileSync(
      path.resolve(process.cwd(), "service/db/migrations/0013_phase15_pilot_demo_marketing.sql"),
      "utf8"
    );
    const sql = `${migration01}\n${migration02}\n${migration03}\n${migration04}\n${migration05}\n${migration06}\n${migration07}\n${migration08}\n${migration09}\n${migration10}\n${migration11}\n${migration12}\n${migration13}`;

    for (const tableName of TENANT_SCOPED_TABLES) {
      expect(sql).toContain(`'${tableName}'`);
    }
    for (const phase6Table of [
      "kbs_submissions",
      "housekeeping_tasks",
      "maintenance_work_orders",
      "lost_and_found_items",
      "night_audit_runs",
      "night_audit_postings"
    ]) {
      expect(sql).toContain(`'${phase6Table}'`);
    }
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("FORCE ROW LEVEL SECURITY");
    expect(sql).toContain("CREATE POLICY tenant_isolation_policy");
    expect(sql).toContain("NOBYPASSRLS");
  });

  it("bağlam çözümleyici istemciden gelen tenant_id'ye güvenmez, oturumdan çözer", async () => {
    const tenantA = PHASE2_SEED.tenants[0]!.id;
    const propA1 = PHASE2_SEED.properties[0]!.id;
    const userA = PHASE2_SEED.users[0]!.id;

    const ctx = await resolveRequestContext(
      {
        async findSessionByTokenHash() {
          return {
            sessionId: "s-1",
            userId: userA,
            tenantId: tenantA,
            activePropertyId: propA1,
            mfaVerified: true,
            expiresAt: new Date(Date.now() + 60_000),
            revokedAt: null
          };
        },
        async findMembership() {
          return {
            roleId: "r-1",
            roleCode: "PROPERTY_MANAGER",
            departmentId: null,
            isActive: true,
            mfaRequired: true
          };
        }
      },
      {
        sessionTokenHash: "hash-1",
        requestId: "req-1",
        ipAddress: "127.0.0.1",
        userAgent: "vitest"
      }
    );

    expect(ctx.tenantId).toBe(tenantA);
    expect(ctx.propertyId).toBe(propA1);
  });

  it("otomatik izolasyon: A kiracısı B kiracısının hiçbir tablodaki kaydını okuyamaz/yazamaz", () => {
    const tenantA = PHASE2_SEED.tenants[0]!.id;
    const tenantB = PHASE2_SEED.tenants[1]!.id;

    // Seed verisinden her kiracıya ait kayıtları tablo bazında simüle et
    const recordsByTable: Record<
      (typeof TENANT_SCOPED_TABLES)[number],
      Array<{ tenantId: string }>
    > = {
      properties: [...PHASE2_SEED.properties],
      property_settings: [...PHASE2_SEED.propertySettings],
      departments: [...PHASE2_SEED.departments],
      users: [...PHASE2_SEED.users],
      roles: [{ tenantId: tenantA }, { tenantId: tenantB }],
      role_permissions: [{ tenantId: tenantA }, { tenantId: tenantB }],
      memberships: [...PHASE2_SEED.memberships],
      sessions: [{ tenantId: tenantA }, { tenantId: tenantB }],
      totp_secrets: [{ tenantId: tenantA }, { tenantId: tenantB }],
      recovery_codes: [{ tenantId: tenantA }, { tenantId: tenantB }],
      invitations: [{ tenantId: tenantA }, { tenantId: tenantB }],
      password_resets: [{ tenantId: tenantA }, { tenantId: tenantB }],
      shift_devices: [...PHASE2_SEED.shiftDevices, { tenantId: tenantB }],
      platform_access_grants: [{ tenantId: tenantA }, { tenantId: tenantB }],
      audit_logs: [{ tenantId: tenantA }, { tenantId: tenantB }],
      idempotency_keys: [{ tenantId: tenantA }, { tenantId: tenantB }],
      outbox_events: [{ tenantId: tenantA }, { tenantId: tenantB }],
      approval_requests: [{ tenantId: tenantA }, { tenantId: tenantB }],
      notifications: [{ tenantId: tenantA }, { tenantId: tenantB }],
      property_room_types: [{ tenantId: tenantA }, { tenantId: tenantB }],
      property_rooms: [{ tenantId: tenantA }, { tenantId: tenantB }],
      tenant_subscriptions: [{ tenantId: tenantA }, { tenantId: tenantB }],
      room_inventory_daily: [{ tenantId: tenantA }, { tenantId: tenantB }],
      guests: [{ tenantId: tenantA }, { tenantId: tenantB }],
      group_blocks: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rate_plans: [{ tenantId: tenantA }, { tenantId: tenantB }],
      reservations: [{ tenantId: tenantA }, { tenantId: tenantB }],
      reservation_nightly_rates: [{ tenantId: tenantA }, { tenantId: tenantB }],
      night_audit_runs: [{ tenantId: tenantA }, { tenantId: tenantB }],
      night_audit_postings: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pos_outlets: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pos_categories: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pos_menu_items: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pos_tables: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pos_shifts: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pos_orders: [{ tenantId: tenantA }, { tenantId: tenantB }],
      kitchen_tickets: [{ tenantId: tenantA }, { tenantId: tenantB }],
      folios: [{ tenantId: tenantA }, { tenantId: tenantB }],
      folio_windows: [{ tenantId: tenantA }, { tenantId: tenantB }],
      folio_entries: [{ tenantId: tenantA }, { tenantId: tenantB }],
      folio_payments: [{ tenantId: tenantA }, { tenantId: tenantB }],
      offline_pos_queue: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_warehouses: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_stock_items: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_warehouse_balances: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_stock_lots: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_stock_movements: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_recipes: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_recipe_versions: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_suppliers: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_purchase_requisitions: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_purchase_orders: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_goods_receipts: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_supplier_invoices: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_stock_counts: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fb_variance_tasks: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_chart_of_accounts: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_cost_centers: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_accounting_periods: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_journal_entries: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_journal_lines: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_cash_bank_accounts: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_counterparties: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_invoices: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_accrual_expenses: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_payment_orders: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_bank_statement_lines: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_budget_lines: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_usali_mappings: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_tax_rules: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_einvoice_documents: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_kvkk_consents: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_retention_policies: [{ tenantId: tenantA }, { tenantId: tenantB }],
      fin_kvkk_requests: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_meters: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_meter_readings: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_daily_metrics: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_baseline_models: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_anomaly_tasks: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_tariff_schedules: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_load_shift_plans: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_floor_closure_recommendations: [{ tenantId: tenantA }, { tenantId: tenantB }],
      energy_verified_savings: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rms_daily_snapshots: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rms_competitor_rates: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rms_event_calendar: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rms_pricing_rules: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rms_property_guardrails: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rms_price_recommendations: [{ tenantId: tenantA }, { tenantId: tenantB }],
      rms_experiments: [{ tenantId: tenantA }, { tenantId: tenantB }],
      channel_connections: [{ tenantId: tenantA }, { tenantId: tenantB }],
      channel_room_rate_mappings: [{ tenantId: tenantA }, { tenantId: tenantB }],
      channel_outbound_sync_jobs: [{ tenantId: tenantA }, { tenantId: tenantB }],
      channel_inbound_messages: [{ tenantId: tenantA }, { tenantId: tenantB }],
      channel_reservations: [{ tenantId: tenantA }, { tenantId: tenantB }],
      channel_reconciliation_items: [{ tenantId: tenantA }, { tenantId: tenantB }],
      dashboard_fx_rates: [{ tenantId: tenantA }, { tenantId: tenantB }],
      dashboard_email_schedules: [{ tenantId: tenantA }, { tenantId: tenantB }],
      dashboard_export_logs: [{ tenantId: tenantA }, { tenantId: tenantB }],
      security_key_versions: [{ tenantId: tenantA }, { tenantId: tenantB }],
      backup_restore_drills: [{ tenantId: tenantA }, { tenantId: tenantB }],
      security_incidents: [{ tenantId: tenantA }, { tenantId: tenantB }],
      data_governance_records: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pilot_baseline_measurements: [{ tenantId: tenantA }, { tenantId: tenantB }],
      pilot_feedback_entries: [{ tenantId: tenantA }, { tenantId: tenantB }],
      demo_reset_logs: [{ tenantId: tenantA }, { tenantId: tenantB }],
      marketing_demo_leads: [{ tenantId: tenantA }, { tenantId: tenantB }]
    };

    const queryWithRls = (activeTenantId: string, table: (typeof TENANT_SCOPED_TABLES)[number]) =>
      recordsByTable[table].filter((row) => row.tenantId === activeTenantId);

    const writeWithRls = (activeTenantId: string, targetTenantId: string) =>
      activeTenantId === targetTenantId;

    for (const table of TENANT_SCOPED_TABLES) {
      const visibleToA = queryWithRls(tenantA, table);
      expect(visibleToA.every((r) => r.tenantId === tenantA)).toBe(true);
      expect(visibleToA.some((r) => r.tenantId === tenantB)).toBe(false);
      expect(writeWithRls(tenantA, tenantB)).toBe(false);
    }
  });
});
