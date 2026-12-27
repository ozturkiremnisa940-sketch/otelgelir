-- Faz 8: Modül 5 - F&B Maliyet Kontrol (Reçete, Stok Hareket Defteri, Lot/SKT, Satın Alma, Sayım ve Sapma)
-- Tüm kiracı tablolarında FORCE ROW LEVEL SECURITY zorunludur.
-- fb_stock_movements tablosu değişmez (append-only) olup UPDATE/DELETE trigger ile engellenir.

CREATE TABLE IF NOT EXISTS fb_warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_main BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_warehouses_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_warehouses_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fb_stock_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  base_unit TEXT NOT NULL,
  display_unit TEXT NOT NULL,
  portion_base_qty INTEGER NOT NULL DEFAULT 1,
  min_stock_base_qty INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'TRY',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_stock_items_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_stock_items_sku UNIQUE (tenant_id, property_id, sku)
);

CREATE TABLE IF NOT EXISTS fb_warehouse_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  stock_item_id UUID NOT NULL,
  quantity_base INTEGER NOT NULL DEFAULT 0,
  total_value_minor INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'TRY',
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_warehouse_balances_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_warehouse_balance UNIQUE (tenant_id, property_id, warehouse_id, stock_item_id)
);

CREATE TABLE IF NOT EXISTS fb_stock_lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  stock_item_id UUID NOT NULL,
  lot_code TEXT NOT NULL,
  expiry_date DATE NOT NULL,
  initial_base_qty INTEGER NOT NULL,
  remaining_base_qty INTEGER NOT NULL,
  unit_cost_total_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_stock_lots_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_fb_stock_lots_fefo
  ON fb_stock_lots (tenant_id, property_id, warehouse_id, stock_item_id, expiry_date);

CREATE TABLE IF NOT EXISTS fb_stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  stock_item_id UUID NOT NULL,
  lot_id UUID,
  movement_type TEXT NOT NULL,
  delta_base_qty INTEGER NOT NULL,
  total_cost_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  reference_type TEXT NOT NULL,
  reference_id UUID NOT NULL,
  reversed_movement_id UUID,
  reason TEXT,
  business_date DATE NOT NULL,
  created_by_user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_stock_movements_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_fb_stock_movements_item
  ON fb_stock_movements (tenant_id, property_id, stock_item_id, business_date);

-- Değişmez stok hareket defteri: UPDATE ve DELETE engellenir
CREATE OR REPLACE FUNCTION prevent_fb_stock_movements_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'fb_stock_movements kayıtları değiştirilemez veya silinemez; ters hareket kullanın.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_fb_stock_movements_mutation ON fb_stock_movements;
CREATE TRIGGER trg_prevent_fb_stock_movements_mutation
  BEFORE UPDATE OR DELETE ON fb_stock_movements
  FOR EACH ROW EXECUTE FUNCTION prevent_fb_stock_movements_mutation();

CREATE TABLE IF NOT EXISTS fb_recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  pos_menu_item_id UUID,
  is_sub_recipe BOOLEAN NOT NULL DEFAULT false,
  active_version INTEGER NOT NULL DEFAULT 1,
  currency TEXT NOT NULL DEFAULT 'TRY',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_recipes_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_recipes_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fb_recipe_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  recipe_id UUID NOT NULL,
  version_number INTEGER NOT NULL,
  yield_portions INTEGER NOT NULL DEFAULT 1,
  ingredients_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_recipe_versions_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_recipe_versions UNIQUE (tenant_id, property_id, recipe_id, version_number)
);

CREATE TABLE IF NOT EXISTS fb_suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  tax_number TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_suppliers_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_suppliers_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fb_purchase_requisitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  requisition_no TEXT NOT NULL,
  warehouse_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  lines_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  requested_by_user_id UUID NOT NULL,
  approved_by_user_id UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_purchase_requisitions_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_purchase_req_no UNIQUE (tenant_id, property_id, requisition_no)
);

CREATE TABLE IF NOT EXISTS fb_purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  order_no TEXT NOT NULL,
  supplier_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  requisition_id UUID,
  status TEXT NOT NULL DEFAULT 'OPEN',
  lines_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  currency TEXT NOT NULL DEFAULT 'TRY',
  total_amount_minor INTEGER NOT NULL,
  created_by_user_id UUID NOT NULL,
  approved_by_user_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_purchase_orders_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_purchase_order_no UNIQUE (tenant_id, property_id, order_no)
);

CREATE TABLE IF NOT EXISTS fb_goods_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  receipt_no TEXT NOT NULL,
  purchase_order_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  lines_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  currency TEXT NOT NULL DEFAULT 'TRY',
  received_by_user_id UUID NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_goods_receipts_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_goods_receipt_no UNIQUE (tenant_id, property_id, receipt_no)
);

CREATE TABLE IF NOT EXISTS fb_supplier_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  invoice_no TEXT NOT NULL,
  purchase_order_id UUID NOT NULL,
  goods_receipt_id UUID NOT NULL,
  total_amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  match_status TEXT NOT NULL,
  quantity_variance_base INTEGER NOT NULL DEFAULT 0,
  price_variance_minor INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_supplier_invoices_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_supplier_invoice_no UNIQUE (tenant_id, property_id, invoice_no)
);

CREATE TABLE IF NOT EXISTS fb_stock_counts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  count_no TEXT NOT NULL,
  warehouse_id UUID NOT NULL,
  is_blind BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'OPEN',
  lines_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  currency TEXT NOT NULL DEFAULT 'TRY',
  counted_by_user_id UUID NOT NULL,
  approved_by_user_id UUID,
  business_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_stock_counts_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fb_stock_count_no UNIQUE (tenant_id, property_id, count_no)
);

CREATE TABLE IF NOT EXISTS fb_variance_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  stock_item_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  business_date DATE NOT NULL,
  variance_cost_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  assignee_user_id UUID,
  status TEXT NOT NULL DEFAULT 'OPEN',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fb_variance_tasks_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_fb_variance_tasks_status
  ON fb_variance_tasks (tenant_id, property_id, status);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase8_tables TEXT[] := ARRAY[
    'fb_warehouses',
    'fb_stock_items',
    'fb_warehouse_balances',
    'fb_stock_lots',
    'fb_stock_movements',
    'fb_recipes',
    'fb_recipe_versions',
    'fb_suppliers',
    'fb_purchase_requisitions',
    'fb_purchase_orders',
    'fb_goods_receipts',
    'fb_supplier_invoices',
    'fb_stock_counts',
    'fb_variance_tasks'
  ];
BEGIN
  FOREACH t IN ARRAY phase8_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
