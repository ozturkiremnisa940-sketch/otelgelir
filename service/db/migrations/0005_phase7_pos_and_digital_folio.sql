-- Faz 7: Modül 4 — POS ve Dijital Folio

CREATE TABLE IF NOT EXISTS pos_outlets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  outlet_type text NOT NULL,
  default_tax_group_code text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_pos_outlets_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_pos_outlets_tenant_prop_code
  ON pos_outlets(tenant_id, property_id, code);

CREATE TABLE IF NOT EXISTS pos_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT fk_pos_categories_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS pos_menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  category_id uuid NOT NULL,
  sku text NOT NULL,
  name text NOT NULL,
  price_minor integer NOT NULL,
  currency text NOT NULL DEFAULT 'TRY',
  tax_group_code text NOT NULL,
  options_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  send_to_kitchen boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_pos_menu_items_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_pos_menu_items_sku
  ON pos_menu_items(tenant_id, property_id, sku);

CREATE TABLE IF NOT EXISTS pos_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  table_number text NOT NULL,
  capacity integer NOT NULL DEFAULT 4,
  status text NOT NULL DEFAULT 'AVAILABLE',
  current_order_id uuid,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_pos_tables_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_pos_tables_num
  ON pos_tables(tenant_id, property_id, outlet_id, table_number);

CREATE TABLE IF NOT EXISTS pos_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  cashier_user_id uuid NOT NULL,
  business_date date NOT NULL,
  opening_float_minor integer NOT NULL DEFAULT 0,
  expected_cash_minor integer NOT NULL DEFAULT 0,
  counted_cash_minor integer,
  variance_minor integer,
  currency text NOT NULL DEFAULT 'TRY',
  status text NOT NULL DEFAULT 'OPEN',
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  closing_notes text,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_pos_shifts_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS pos_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  table_id uuid,
  table_number text,
  shift_id uuid NOT NULL,
  business_date date NOT NULL,
  status text NOT NULL DEFAULT 'OPEN',
  items_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal_minor integer NOT NULL DEFAULT 0,
  discount_minor integer NOT NULL DEFAULT 0,
  tax_minor integer NOT NULL DEFAULT 0,
  total_minor integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'TRY',
  discount_reason text,
  discount_approved_by uuid,
  room_charge_reservation_id uuid,
  folio_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  posted_at timestamptz,
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_pos_orders_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS kitchen_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  order_id uuid NOT NULL,
  table_number text NOT NULL,
  items_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'NEW',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_kitchen_tickets_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS folios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  reservation_id uuid,
  guest_id uuid,
  currency text NOT NULL DEFAULT 'TRY',
  status text NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_folios_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS folio_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  folio_id uuid NOT NULL,
  window_number integer NOT NULL,
  window_type text NOT NULL DEFAULT 'GUEST',
  label text NOT NULL,
  company_name text,
  tax_id text,
  CONSTRAINT fk_folio_windows_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS folio_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  folio_id uuid NOT NULL,
  window_id uuid NOT NULL,
  entry_type text NOT NULL,
  source_module text NOT NULL,
  source_ref_id text NOT NULL,
  reversed_entry_id uuid,
  description text NOT NULL,
  signed_amount_minor integer NOT NULL,
  currency text NOT NULL DEFAULT 'TRY',
  business_date date NOT NULL,
  reason text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_folio_entries_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE OR REPLACE FUNCTION prevent_folio_entries_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'folio_entries append-only dir; silme veya guncelleme yapilamaz (yalnizca ters kayit)';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_folio_entries_no_update_delete ON folio_entries;
CREATE TRIGGER trg_folio_entries_no_update_delete
  BEFORE UPDATE OR DELETE ON folio_entries
  FOR EACH ROW
  EXECUTE FUNCTION prevent_folio_entries_mutation();

CREATE TABLE IF NOT EXISTS folio_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  folio_id uuid NOT NULL,
  window_id uuid NOT NULL,
  method text NOT NULL,
  original_amount_minor integer NOT NULL,
  original_currency text NOT NULL DEFAULT 'TRY',
  exchange_rate_scaled integer NOT NULL DEFAULT 10000,
  base_amount_minor integer NOT NULL,
  base_currency text NOT NULL DEFAULT 'TRY',
  provider_token_json jsonb,
  received_by uuid NOT NULL,
  business_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_folio_payments_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS offline_pos_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  idempotency_key text NOT NULL,
  outlet_id uuid NOT NULL,
  shift_id uuid NOT NULL,
  payload_json jsonb NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now(),
  synced_at timestamptz,
  error_message text,
  CONSTRAINT fk_offline_pos_queue_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_offline_pos_queue_idem
  ON offline_pos_queue(tenant_id, property_id, idempotency_key);

-- Tüm Faz 7 kiracı tablolarında RLS ve FORCE RLS zorunluluğu
DO $$
DECLARE
  t text;
  phase7_tables text[] := ARRAY[
    'pos_outlets',
    'pos_categories',
    'pos_menu_items',
    'pos_tables',
    'pos_shifts',
    'pos_orders',
    'kitchen_tickets',
    'folios',
    'folio_windows',
    'folio_entries',
    'folio_payments',
    'offline_pos_queue'
  ];
BEGIN
  FOREACH t IN ARRAY phase7_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
