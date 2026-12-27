-- Faz 6: Modül 1B — Ön Büro, Housekeeping, Teknik Servis, Kayıp Eşya, KBS ve Gece Denetimi

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS checked_in_at timestamptz,
  ADD COLUMN IF NOT EXISTS checked_out_at timestamptz,
  ADD COLUMN IF NOT EXISTS early_check_in boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS late_check_out boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS kbs_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  reservation_id uuid NOT NULL,
  guest_id uuid NOT NULL,
  room_number text NOT NULL,
  submission_type text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  id_type text NOT NULL,
  id_number_masked text NOT NULL,
  payload_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  external_reference text,
  error_message text,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_kbs_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_kbs_tenant_prop_res
  ON kbs_submissions(tenant_id, property_id, reservation_id);

CREATE TABLE IF NOT EXISTS housekeeping_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  room_id uuid NOT NULL,
  room_number text NOT NULL,
  floor integer NOT NULL,
  zone text NOT NULL DEFAULT 'MAIN',
  task_type text NOT NULL,
  priority text NOT NULL DEFAULT 'NORMAL',
  status text NOT NULL DEFAULT 'PENDING',
  assigned_to_user_id uuid,
  assigned_to_name text,
  notes text,
  photo_attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  inspected_by uuid,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_hk_tasks_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_hk_tasks_tenant_prop_status
  ON housekeeping_tasks(tenant_id, property_id, status);

CREATE TABLE IF NOT EXISTS maintenance_work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  room_id uuid NOT NULL,
  room_number text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'OTHER',
  priority text NOT NULL DEFAULT 'NORMAL',
  status text NOT NULL DEFAULT 'OPEN',
  blocks_room_as_ooo boolean NOT NULL DEFAULT false,
  photo_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  reported_by uuid NOT NULL,
  assigned_to text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_maint_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_maint_tenant_prop_status
  ON maintenance_work_orders(tenant_id, property_id, status);

CREATE TABLE IF NOT EXISTS lost_and_found_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  room_id uuid,
  room_number text,
  found_location text NOT NULL,
  item_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'GENERAL',
  status text NOT NULL DEFAULT 'FOUND',
  found_by uuid NOT NULL,
  found_at timestamptz NOT NULL DEFAULT now(),
  claimed_by_guest_name text,
  claimed_at timestamptz,
  notes text,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_lost_found_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_lost_found_tenant_prop_status
  ON lost_and_found_items(tenant_id, property_id, status);

CREATE TABLE IF NOT EXISTS night_audit_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  business_date date NOT NULL,
  status text NOT NULL DEFAULT 'RUNNING',
  current_step text NOT NULL DEFAULT 'CHECK_OPEN_ITEMS',
  completed_step_keys jsonb NOT NULL DEFAULT '[]'::jsonb,
  posted_room_charges_count integer NOT NULL DEFAULT 0,
  posted_room_charges_minor integer NOT NULL DEFAULT 0,
  no_show_processed_count integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'TRY',
  started_by uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  last_error text,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_night_audit_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_night_audit_tenant_prop_date UNIQUE (tenant_id, property_id, business_date)
);

CREATE TABLE IF NOT EXISTS night_audit_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  night_audit_run_id uuid NOT NULL,
  business_date date NOT NULL,
  reservation_id uuid NOT NULL,
  posting_type text NOT NULL,
  amount_minor integer NOT NULL,
  currency text NOT NULL DEFAULT 'TRY',
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_night_audit_postings_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_night_audit_postings_idem UNIQUE (tenant_id, property_id, business_date, idempotency_key)
);

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'kbs_submissions',
    'housekeeping_tasks',
    'maintenance_work_orders',
    'lost_and_found_items',
    'night_audit_runs',
    'night_audit_postings'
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
