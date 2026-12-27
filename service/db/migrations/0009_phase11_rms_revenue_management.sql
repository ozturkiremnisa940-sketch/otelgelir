-- Faz 11: Modül 2 - RMS (Gelir Yönetimi)
-- Her kiracı tablosunda tenant_id + property_id + FORCE ROW LEVEL SECURITY zorunludur.

CREATE TABLE IF NOT EXISTS rms_daily_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  business_date DATE NOT NULL,
  room_type_code TEXT NOT NULL,
  total_physical_rooms INTEGER NOT NULL,
  ooo_rooms INTEGER NOT NULL DEFAULT 0,
  sellable_rooms INTEGER NOT NULL,
  sold_rooms INTEGER NOT NULL,
  cancelled_rooms INTEGER NOT NULL DEFAULT 0,
  no_show_rooms INTEGER NOT NULL DEFAULT 0,
  total_nights_sold INTEGER NOT NULL DEFAULT 0,
  room_revenue_minor INTEGER NOT NULL DEFAULT 0,
  current_rate_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  net_pickup_3h INTEGER NOT NULL DEFAULT 0,
  net_pickup_24h INTEGER NOT NULL DEFAULT 0,
  pace_vs_last_year_bps INTEGER NOT NULL DEFAULT 0,
  booking_velocity_per_hour_x100 INTEGER NOT NULL DEFAULT 0,
  channel_breakdown_json JSONB NOT NULL,
  segment_breakdown_json JSONB NOT NULL,
  captured_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_rms_snapshots_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_rms_snapshots_date_room UNIQUE (tenant_id, property_id, business_date, room_type_code)
);

CREATE TABLE IF NOT EXISTS rms_competitor_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  competitor_name TEXT NOT NULL,
  business_date DATE NOT NULL,
  room_type_code TEXT NOT NULL,
  rate_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  source TEXT NOT NULL,
  is_permitted_source BOOLEAN NOT NULL DEFAULT true,
  entered_by_user_id UUID,
  captured_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_rms_competitor_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_rms_competitor_date
  ON rms_competitor_rates (tenant_id, property_id, business_date);

CREATE TABLE IF NOT EXISTS rms_event_calendar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  title TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  impact_level TEXT NOT NULL,
  is_holiday BOOLEAN NOT NULL DEFAULT false,
  expected_demand_lift_bps INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT fk_rms_event_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS rms_pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  priority INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  min_days_to_arrival INTEGER,
  max_days_to_arrival INTEGER,
  min_occupancy_bps INTEGER,
  max_occupancy_bps INTEGER,
  min_net_pickup_3h INTEGER,
  action_type TEXT NOT NULL,
  change_bps INTEGER NOT NULL,
  package_suggestion_code TEXT,
  trigger_alert BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT fk_rms_rules_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_rms_rules_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS rms_property_guardrails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  min_rate_minor INTEGER NOT NULL,
  max_rate_minor INTEGER NOT NULL,
  step_increment_minor INTEGER NOT NULL,
  max_daily_change_bps INTEGER NOT NULL,
  rounding_unit_minor INTEGER NOT NULL,
  auto_publish_allowed BOOLEAN NOT NULL DEFAULT false,
  variable_cost_per_room_minor INTEGER NOT NULL,
  commission_bps INTEGER NOT NULL,
  tax_bps INTEGER NOT NULL,
  min_contribution_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_rms_guardrails_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_rms_guardrails_property UNIQUE (tenant_id, property_id)
);

CREATE TABLE IF NOT EXISTS rms_price_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  business_date DATE NOT NULL,
  room_type_code TEXT NOT NULL,
  current_rate_minor INTEGER NOT NULL,
  recommended_rate_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  snapshot_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PROPOSED',
  explanation_json JSONB NOT NULL,
  approved_by_user_id UUID,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  reverted_by_user_id UUID,
  reverted_at TIMESTAMPTZ,
  revert_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_rms_rec_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_rms_rec_date_status
  ON rms_price_recommendations (tenant_id, property_id, business_date, status);

CREATE TABLE IF NOT EXISTS rms_experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  control_revpar_minor INTEGER NOT NULL DEFAULT 0,
  treatment_revpar_minor INTEGER NOT NULL DEFAULT 0,
  measured_uplift_bps INTEGER NOT NULL DEFAULT 0,
  sample_nights INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'TRY',
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_rms_exp_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase11_tables TEXT[] := ARRAY[
    'rms_daily_snapshots',
    'rms_competitor_rates',
    'rms_event_calendar',
    'rms_pricing_rules',
    'rms_property_guardrails',
    'rms_price_recommendations',
    'rms_experiments'
  ];
BEGIN
  FOREACH t IN ARRAY phase11_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
