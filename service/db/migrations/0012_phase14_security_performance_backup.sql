-- Faz 14: Güvenlik, Performans, Yedekleme ve Veri Yönetişimi
-- Her kiracı tablosunda tenant_id + property_id + FORCE ROW LEVEL SECURITY zorunludur.

CREATE TABLE IF NOT EXISTS security_key_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  key_alias TEXT NOT NULL,
  version INTEGER NOT NULL,
  algorithm TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  rotated_at_utc TIMESTAMPTZ,
  expires_at_utc TIMESTAMPTZ NOT NULL,
  CONSTRAINT fk_sec_keys_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_sec_keys_alias_version UNIQUE (tenant_id, property_id, key_alias, version)
);

CREATE TABLE IF NOT EXISTS backup_restore_drills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  backup_id TEXT NOT NULL,
  backup_type TEXT NOT NULL,
  point_in_time_utc TIMESTAMPTZ NOT NULL,
  rpo_minutes INTEGER NOT NULL,
  rto_minutes INTEGER NOT NULL,
  duration_seconds INTEGER NOT NULL,
  verified_records_count INTEGER NOT NULL,
  status TEXT NOT NULL,
  executed_by_user_id UUID NOT NULL,
  executed_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  report_summary TEXT NOT NULL,
  CONSTRAINT fk_backup_drills_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  title TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  detected_at_utc TIMESTAMPTZ NOT NULL,
  kvkk_breach_notification_required BOOLEAN NOT NULL DEFAULT false,
  kvkk_deadline_utc TIMESTAMPTZ,
  kvkk_notified_at_utc TIMESTAMPTZ,
  containment_notes TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_sec_incidents_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS data_governance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  asset_name TEXT NOT NULL,
  classification TEXT NOT NULL,
  owner_role TEXT NOT NULL,
  retention_days INTEGER NOT NULL,
  destruction_method TEXT NOT NULL,
  legal_hold BOOLEAN NOT NULL DEFAULT false,
  last_purged_at_utc TIMESTAMPTZ,
  next_review_at_utc TIMESTAMPTZ NOT NULL,
  CONSTRAINT fk_data_gov_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_data_gov_asset UNIQUE (tenant_id, property_id, asset_name)
);

-- Performans ve SLO (<500ms p95) indeksleri
CREATE INDEX IF NOT EXISTS idx_sec_drills_tenant_prop_exec ON backup_restore_drills (tenant_id, property_id, executed_at_utc DESC);
CREATE INDEX IF NOT EXISTS idx_sec_incidents_tenant_prop_status ON security_incidents (tenant_id, property_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON audit_logs (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reservations_tenant_prop_dates ON reservations (tenant_id, property_id, check_in_date, check_out_date);
CREATE INDEX IF NOT EXISTS idx_folio_entries_tenant_prop_folio ON folio_entries (tenant_id, property_id, folio_id);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase14_tables TEXT[] := ARRAY[
    'security_key_versions',
    'backup_restore_drills',
    'security_incidents',
    'data_governance_records'
  ];
BEGIN
  FOREACH t IN ARRAY phase14_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
