-- Faz 10: Modül 7 - Enerji ve Kayıp/Kaçak
-- Her kiracı tablosunda tenant_id + property_id + FORCE ROW LEVEL SECURITY zorunludur.

CREATE TABLE IF NOT EXISTS energy_meters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  utility_type TEXT NOT NULL,
  level TEXT NOT NULL,
  parent_meter_id UUID,
  zone_name TEXT NOT NULL,
  floor_number INTEGER,
  unit TEXT NOT NULL,
  multiplier INTEGER NOT NULL DEFAULT 1,
  rollover_max_value INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT fk_energy_meters_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_energy_meters_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS energy_meter_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  meter_id UUID NOT NULL,
  business_date DATE NOT NULL,
  reading_timestamp_utc TIMESTAMPTZ NOT NULL,
  raw_index INTEGER NOT NULL,
  previous_index INTEGER,
  consumption_units INTEGER NOT NULL,
  source TEXT NOT NULL,
  quality_flag TEXT NOT NULL DEFAULT 'OK',
  is_interpolated BOOLEAN NOT NULL DEFAULT false,
  note TEXT,
  created_by_user_id UUID,
  CONSTRAINT fk_energy_readings_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_energy_readings_meter_date
  ON energy_meter_readings (tenant_id, property_id, meter_id, business_date);

CREATE TABLE IF NOT EXISTS energy_daily_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  business_date DATE NOT NULL,
  occupied_rooms INTEGER NOT NULL,
  total_rooms INTEGER NOT NULL,
  occupancy_rate_bps INTEGER NOT NULL,
  avg_temp_celsius INTEGER NOT NULL,
  heating_degree_days INTEGER NOT NULL,
  cooling_degree_days INTEGER NOT NULL,
  operating_hours INTEGER NOT NULL,
  season TEXT NOT NULL,
  CONSTRAINT fk_energy_metrics_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_energy_metrics_date UNIQUE (tenant_id, property_id, business_date)
);

CREATE TABLE IF NOT EXISTS energy_baseline_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  meter_id UUID NOT NULL,
  utility_type TEXT NOT NULL,
  coefficients_json JSONB NOT NULL,
  residual_std_dev_scaled INTEGER NOT NULL,
  r_squared_bps INTEGER NOT NULL,
  sample_count INTEGER NOT NULL,
  z_threshold_scaled INTEGER NOT NULL DEFAULT 200,
  trained_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_energy_baseline_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_energy_baseline_meter
  ON energy_baseline_models (tenant_id, property_id, meter_id);

CREATE TABLE IF NOT EXISTS energy_anomaly_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  meter_id UUID NOT NULL,
  business_date DATE NOT NULL,
  utility_type TEXT NOT NULL,
  actual_units INTEGER NOT NULL,
  expected_units INTEGER NOT NULL,
  upper_bound_units INTEGER NOT NULL,
  excess_units INTEGER NOT NULL,
  estimated_loss_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  status TEXT NOT NULL DEFAULT 'OPEN',
  assigned_to_user_id UUID,
  field_note TEXT,
  photo_url TEXT,
  verified_by_user_id UUID,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_energy_anomaly_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_energy_anomaly_status
  ON energy_anomaly_tasks (tenant_id, property_id, status);

CREATE TABLE IF NOT EXISTS energy_tariff_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  utility_type TEXT NOT NULL,
  period TEXT NOT NULL,
  start_hour INTEGER NOT NULL,
  end_hour INTEGER NOT NULL,
  rate_minor_per_unit INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  effective_from DATE NOT NULL,
  CONSTRAINT fk_energy_tariff_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS energy_load_shift_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  meter_id UUID NOT NULL,
  equipment_name TEXT NOT NULL,
  from_period TEXT NOT NULL,
  to_period TEXT NOT NULL,
  shiftable_units_per_day INTEGER NOT NULL,
  days_per_month INTEGER NOT NULL,
  estimated_monthly_savings_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  status TEXT NOT NULL DEFAULT 'PROPOSED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_energy_load_shift_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS energy_floor_closure_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  floor_number INTEGER NOT NULL,
  business_date_start DATE NOT NULL,
  business_date_end DATE NOT NULL,
  occupancy_rate_bps INTEGER NOT NULL,
  existing_reservations_on_floor INTEGER NOT NULL,
  can_close_safely BOOLEAN NOT NULL,
  estimated_daily_savings_minor INTEGER NOT NULL,
  estimated_total_savings_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  status TEXT NOT NULL DEFAULT 'PROPOSED',
  approved_by_user_id UUID,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_energy_floor_closure_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS energy_verified_savings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  source_type TEXT NOT NULL,
  source_id UUID NOT NULL,
  description TEXT NOT NULL,
  saved_units INTEGER NOT NULL,
  unit TEXT NOT NULL,
  saved_amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  verified_date DATE NOT NULL,
  verified_by_user_id UUID NOT NULL,
  CONSTRAINT fk_energy_savings_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase10_tables TEXT[] := ARRAY[
    'energy_meters',
    'energy_meter_readings',
    'energy_daily_metrics',
    'energy_baseline_models',
    'energy_anomaly_tasks',
    'energy_tariff_schedules',
    'energy_load_shift_plans',
    'energy_floor_closure_recommendations',
    'energy_verified_savings'
  ];
BEGIN
  FOREACH t IN ARRAY phase10_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
