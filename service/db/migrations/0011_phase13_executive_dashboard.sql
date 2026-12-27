-- Faz 13: Modül 8 - Yönetim Dashboard
-- Her kiracı tablosunda tenant_id + property_id + FORCE ROW LEVEL SECURITY zorunludur.

CREATE TABLE IF NOT EXISTS dashboard_fx_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  from_currency TEXT NOT NULL,
  to_currency TEXT NOT NULL,
  rate_scaled_10000 INTEGER NOT NULL,
  effective_date DATE NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_dashboard_fx_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_dashboard_fx_pair_date UNIQUE (tenant_id, property_id, from_currency, to_currency, effective_date)
);

CREATE TABLE IF NOT EXISTS dashboard_email_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  recipient_emails_json JSONB NOT NULL,
  frequency TEXT NOT NULL,
  format TEXT NOT NULL,
  include_leak_radar BOOLEAN NOT NULL DEFAULT true,
  include_multi_property BOOLEAN NOT NULL DEFAULT true,
  send_hour_utc INTEGER NOT NULL DEFAULT 7,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_sent_at_utc TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  created_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_dashboard_sched_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS dashboard_export_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  exported_by_user_id UUID NOT NULL,
  format TEXT NOT NULL,
  business_date DATE NOT NULL,
  reporting_currency TEXT NOT NULL,
  finality_status TEXT NOT NULL,
  created_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_dashboard_export_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase13_tables TEXT[] := ARRAY[
    'dashboard_fx_rates',
    'dashboard_email_schedules',
    'dashboard_export_logs'
  ];
BEGIN
  FOREACH t IN ARRAY phase13_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
