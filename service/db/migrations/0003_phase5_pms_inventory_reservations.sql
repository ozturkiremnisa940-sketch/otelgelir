-- Faz 5: Modül 1A — PMS Oda Envanteri, Rezervasyon, Misafir Profili ve RLS

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE property_room_types
  ADD COLUMN IF NOT EXISTS features jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS default_overbooking_limit integer NOT NULL DEFAULT 0;

ALTER TABLE property_rooms
  ADD COLUMN IF NOT EXISTS zone text NOT NULL DEFAULT 'MAIN',
  ADD COLUMN IF NOT EXISTS features jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS room_inventory_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  business_date date NOT NULL,
  room_type_code text NOT NULL,
  physical_count integer NOT NULL,
  out_of_order_count integer NOT NULL DEFAULT 0,
  sellable_count integer NOT NULL,
  sold_count integer NOT NULL DEFAULT 0,
  overbooking_limit integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_inventory_daily_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_inventory_daily_tenant_prop_date_type UNIQUE (tenant_id, property_id, business_date, room_type_code),
  CONSTRAINT chk_inventory_sold_within_limit CHECK (sold_count >= 0 AND sold_count <= sellable_count + overbooking_limit)
);

CREATE TABLE IF NOT EXISTS guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  nationality text NOT NULL DEFAULT 'TR',
  id_number_masked text NOT NULL DEFAULT '',
  vip_level text NOT NULL DEFAULT 'NONE',
  kvkk_consent_given boolean NOT NULL DEFAULT false,
  kvkk_consent_at timestamptz,
  kvkk_consent_version text,
  merged_into_guest_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_guests_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_guests_tenant_prop_name
  ON guests(tenant_id, property_id, full_name);

CREATE TABLE IF NOT EXISTS group_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  group_name text NOT NULL,
  contact_name text NOT NULL,
  contact_email text NOT NULL,
  segment text NOT NULL DEFAULT 'GROUP',
  check_in_date date NOT NULL,
  check_out_date date NOT NULL,
  allocations jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'TENTATIVE',
  created_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_group_blocks_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS rate_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  base_rate_minor integer NOT NULL,
  currency text NOT NULL DEFAULT 'TRY',
  deposit_required_bps integer NOT NULL DEFAULT 0,
  tax_rate_bps integer NOT NULL DEFAULT 1000,
  cancellation_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_rate_plans_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_rate_plans_tenant_prop_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  confirmation_code text NOT NULL,
  status text NOT NULL DEFAULT 'CONFIRMED',
  channel text NOT NULL DEFAULT 'DIRECT',
  segment text NOT NULL DEFAULT 'LEISURE',
  room_type_code text NOT NULL,
  assigned_room_id uuid,
  guest_id uuid NOT NULL,
  group_block_id uuid,
  check_in_date date NOT NULL,
  check_out_date date NOT NULL,
  nights integer NOT NULL,
  adults integer NOT NULL DEFAULT 2,
  children integer NOT NULL DEFAULT 0,
  rate_plan_code text NOT NULL,
  total_amount_minor integer NOT NULL,
  currency text NOT NULL DEFAULT 'TRY',
  deposit_required_minor integer NOT NULL DEFAULT 0,
  deposit_paid_minor integer NOT NULL DEFAULT 0,
  deposit_status text NOT NULL DEFAULT 'NOT_REQUIRED',
  cancellation_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  penalty_applied_minor integer NOT NULL DEFAULT 0,
  option_expires_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_reservations_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_reservations_tenant_confirmation UNIQUE (tenant_id, confirmation_code),
  CONSTRAINT chk_reservations_dates CHECK (check_out_date > check_in_date)
);

-- Aynı fiziksel odaya çakışan tarihli atamayı veritabanı düzeyinde engelle
ALTER TABLE reservations DROP CONSTRAINT IF EXISTS ex_reservations_no_room_overlap;
ALTER TABLE reservations ADD CONSTRAINT ex_reservations_no_room_overlap
  EXCLUDE USING gist (
    tenant_id WITH =,
    property_id WITH =,
    assigned_room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
  )
  WHERE (assigned_room_id IS NOT NULL AND status NOT IN ('CANCELLED', 'NO_SHOW'));

CREATE INDEX IF NOT EXISTS idx_reservations_tenant_prop_dates
  ON reservations(tenant_id, property_id, check_in_date, check_out_date);

CREATE TABLE IF NOT EXISTS reservation_nightly_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  reservation_id uuid NOT NULL,
  business_date date NOT NULL,
  rate_plan_code text NOT NULL,
  base_rate_minor integer NOT NULL,
  tax_minor integer NOT NULL,
  total_minor integer NOT NULL,
  currency text NOT NULL DEFAULT 'TRY',
  CONSTRAINT fk_res_nightly_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_res_nightly_res_date UNIQUE (tenant_id, reservation_id, business_date)
);

CREATE TABLE IF NOT EXISTS reservation_change_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  reservation_id uuid NOT NULL,
  change_type text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  business_date date NOT NULL,
  previous_status text,
  new_status text NOT NULL,
  previous_nights integer NOT NULL,
  new_nights integer NOT NULL,
  previous_amount_minor integer NOT NULL,
  new_amount_minor integer NOT NULL,
  nights_delta integer NOT NULL,
  amount_delta_minor integer NOT NULL,
  actor_user_id uuid NOT NULL,
  reason text,
  CONSTRAINT fk_res_history_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_res_history_tenant_prop_date
  ON reservation_change_history(tenant_id, property_id, business_date);

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'room_inventory_daily',
    'guests',
    'group_blocks',
    'rate_plans',
    'reservations',
    'reservation_nightly_rates',
    'reservation_change_history'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I
       USING (tenant_id = app.current_tenant_id())
       WITH CHECK (tenant_id = app.current_tenant_id());',
      tbl
    );
  END LOOP;
END $$;
