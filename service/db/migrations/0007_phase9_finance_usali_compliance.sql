-- Faz 9: Modül 6 - Finans, USALI ve Türkiye Mevzuat Uyumu
-- Tüm kiracı tablolarında FORCE ROW LEVEL SECURITY zorunludur.
-- fin_journal_lines değişmez (append-only) olup UPDATE/DELETE trigger ile engellenir.

CREATE TABLE IF NOT EXISTS fin_chart_of_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL,
  normal_balance TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fin_coa_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_coa_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fin_cost_centers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  department_type TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fin_cc_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_cc_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fin_accounting_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  code TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  locked_at TIMESTAMPTZ,
  locked_by_user_id UUID,
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_fin_periods_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_periods_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fin_journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  entry_number TEXT NOT NULL,
  period_id UUID NOT NULL,
  business_date DATE NOT NULL,
  description TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'POSTED',
  reversed_entry_id UUID,
  currency TEXT NOT NULL DEFAULT 'TRY',
  created_by_user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fin_je_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_je_number UNIQUE (tenant_id, property_id, entry_number)
);

CREATE INDEX IF NOT EXISTS idx_fin_je_date
  ON fin_journal_entries (tenant_id, property_id, business_date);

CREATE TABLE IF NOT EXISTS fin_journal_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  journal_entry_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  cost_center_id UUID,
  counterparty_id UUID,
  debit_minor INTEGER NOT NULL DEFAULT 0,
  credit_minor INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'TRY',
  description TEXT NOT NULL,
  CONSTRAINT fk_fin_jl_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_fin_jl_entry
  ON fin_journal_lines (tenant_id, property_id, journal_entry_id);

CREATE OR REPLACE FUNCTION prevent_fin_journal_lines_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'fin_journal_lines kayıtları değiştirilemez veya silinemez; ters kayıt fişi kullanın.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_fin_journal_lines_mutation ON fin_journal_lines;
CREATE TRIGGER trg_prevent_fin_journal_lines_mutation
  BEFORE UPDATE OR DELETE ON fin_journal_lines
  FOR EACH ROW EXECUTE FUNCTION prevent_fin_journal_lines_mutation();

CREATE TABLE IF NOT EXISTS fin_cash_bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  kind TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  iban TEXT,
  ledger_account_code TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  balance_minor INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_fin_cb_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_cb_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fin_counterparties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  kind TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  tax_number TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  is_active BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT fk_fin_cp_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_cp_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS fin_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  direction TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  counterparty_id UUID NOT NULL,
  issue_date DATE NOT NULL,
  due_date DATE NOT NULL,
  subtotal_minor INTEGER NOT NULL,
  vat_minor INTEGER NOT NULL,
  accommodation_tax_minor INTEGER NOT NULL DEFAULT 0,
  withholding_minor INTEGER NOT NULL DEFAULT 0,
  total_minor INTEGER NOT NULL,
  paid_minor INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'TRY',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  journal_entry_id UUID,
  version INTEGER NOT NULL DEFAULT 1,
  created_by_user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fin_inv_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_inv_number UNIQUE (tenant_id, property_id, invoice_number)
);

CREATE TABLE IF NOT EXISTS fin_accrual_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  kind TEXT NOT NULL,
  cost_center_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  business_date DATE NOT NULL,
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  journal_entry_id UUID,
  created_by_user_id UUID NOT NULL,
  CONSTRAINT fk_fin_accrual_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS fin_payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  invoice_id UUID,
  counterparty_id UUID NOT NULL,
  cash_bank_account_id UUID NOT NULL,
  business_date DATE NOT NULL,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
  requested_by_user_id UUID NOT NULL,
  approved_by_user_id UUID,
  journal_entry_id UUID,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fin_pay_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS fin_bank_statement_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  cash_bank_account_id UUID NOT NULL,
  transaction_date DATE NOT NULL,
  reference TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  status TEXT NOT NULL DEFAULT 'UNMATCHED',
  matched_journal_entry_id UUID,
  matched_at TIMESTAMPTZ,
  CONSTRAINT fk_fin_bsl_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS fin_budget_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  period_id UUID NOT NULL,
  cost_center_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  budget_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  CONSTRAINT fk_fin_budget_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_budget_line UNIQUE (tenant_id, property_id, period_id, cost_center_id, account_code)
);

CREATE TABLE IF NOT EXISTS fin_usali_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  usali_section TEXT NOT NULL,
  label_tr TEXT NOT NULL,
  label_en TEXT NOT NULL,
  CONSTRAINT fk_fin_usali_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_usali_account UNIQUE (tenant_id, property_id, account_code)
);

CREATE TABLE IF NOT EXISTS fin_tax_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  tax_type TEXT NOT NULL,
  category TEXT NOT NULL,
  rate_bps INTEGER NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT fk_fin_tax_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_fin_tax_lookup
  ON fin_tax_rules (tenant_id, property_id, tax_type, category, effective_from);

CREATE TABLE IF NOT EXISTS fin_einvoice_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  invoice_id UUID NOT NULL,
  profile TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'TEST',
  ettn TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  sent_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_fin_einv_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_einv_ettn UNIQUE (tenant_id, property_id, ettn)
);

CREATE TABLE IF NOT EXISTS fin_kvkk_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  subject_type TEXT NOT NULL,
  subject_id UUID NOT NULL,
  purpose TEXT NOT NULL,
  notice_version TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_fin_kvkk_consent_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS fin_retention_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  resource_type TEXT NOT NULL,
  retention_years INTEGER NOT NULL,
  legal_basis TEXT NOT NULL,
  CONSTRAINT fk_fin_ret_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_fin_ret_resource UNIQUE (tenant_id, property_id, resource_type)
);

CREATE TABLE IF NOT EXISTS fin_kvkk_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  request_type TEXT NOT NULL,
  subject_type TEXT NOT NULL,
  subject_id UUID NOT NULL,
  resource_type TEXT NOT NULL,
  record_business_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  resolution_note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  CONSTRAINT fk_fin_kvkk_req_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase9_tables TEXT[] := ARRAY[
    'fin_chart_of_accounts',
    'fin_cost_centers',
    'fin_accounting_periods',
    'fin_journal_entries',
    'fin_journal_lines',
    'fin_cash_bank_accounts',
    'fin_counterparties',
    'fin_invoices',
    'fin_accrual_expenses',
    'fin_payment_orders',
    'fin_bank_statement_lines',
    'fin_budget_lines',
    'fin_usali_mappings',
    'fin_tax_rules',
    'fin_einvoice_documents',
    'fin_kvkk_consents',
    'fin_retention_policies',
    'fin_kvkk_requests'
  ];
BEGIN
  FOREACH t IN ARRAY phase9_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
