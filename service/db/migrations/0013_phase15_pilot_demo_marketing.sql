-- Faz 15: Pilot, Demo ve Pazarlama
-- Her kiracı tablosunda tenant_id + property_id + FORCE ROW LEVEL SECURITY zorunludur.

CREATE TABLE IF NOT EXISTS pilot_baseline_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  label TEXT NOT NULL,
  measured_at_date TEXT NOT NULL,
  pilot_status TEXT NOT NULL,
  fb_waste_rate_bps INTEGER NOT NULL,
  energy_cost_per_occupied_room_minor INTEGER NOT NULL,
  adr_minor INTEGER NOT NULL,
  revpar_minor INTEGER NOT NULL,
  month_close_duration_minutes INTEGER NOT NULL,
  parallel_run_match_rate_bps INTEGER NOT NULL DEFAULT 0,
  rollback_plan_ready BOOLEAN NOT NULL DEFAULT true,
  rollback_trigger_notes TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_pilot_baseline_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS pilot_feedback_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  author_user_id UUID NOT NULL,
  role_code TEXT NOT NULL,
  module_code TEXT NOT NULL,
  severity TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_pilot_feedback_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS demo_reset_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  triggered_by_user_id UUID NOT NULL,
  triggered_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  months_generated INTEGER NOT NULL,
  total_reservations_seeded INTEGER NOT NULL,
  total_folio_entries_seeded INTEGER NOT NULL,
  status TEXT NOT NULL,
  CONSTRAINT fk_demo_reset_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS marketing_demo_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  hotel_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  room_count INTEGER NOT NULL,
  interested_package TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'NEW',
  created_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_marketing_leads_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase15_tables TEXT[] := ARRAY[
    'pilot_baseline_measurements',
    'pilot_feedback_entries',
    'demo_reset_logs',
    'marketing_demo_leads'
  ];
BEGIN
  FOREACH t IN ARRAY phase15_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
