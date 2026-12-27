-- Faz 12: Modül 3 - Kanal Entegrasyonları ve Web Rezervasyon Motoru
-- Her kiracı tablosunda tenant_id + property_id + FORCE ROW LEVEL SECURITY zorunludur.

CREATE TABLE IF NOT EXISTS channel_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  channel_code TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  provider_type TEXT NOT NULL,
  parent_connection_id UUID,
  direct_certification_deferred BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'HEALTHY',
  commission_bps INTEGER NOT NULL DEFAULT 0,
  webhook_secret TEXT NOT NULL,
  last_sync_at_utc TIMESTAMPTZ,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_channel_conn_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_channel_conn_code UNIQUE (tenant_id, property_id, channel_code)
);

CREATE TABLE IF NOT EXISTS channel_room_rate_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  connection_id UUID NOT NULL,
  pms_room_type_code TEXT NOT NULL,
  pms_rate_plan_code TEXT NOT NULL,
  external_room_type_id TEXT NOT NULL,
  external_rate_plan_id TEXT NOT NULL,
  external_label TEXT NOT NULL,
  commission_bps INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_channel_mapping_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_channel_mapping_pair UNIQUE (tenant_id, property_id, connection_id, pms_room_type_code, pms_rate_plan_code)
);

CREATE TABLE IF NOT EXISTS channel_outbound_sync_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  connection_id UUID NOT NULL,
  sync_type TEXT NOT NULL,
  business_date DATE NOT NULL,
  room_type_code TEXT NOT NULL,
  rate_plan_code TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  attempt_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  next_retry_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error TEXT,
  created_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT fk_channel_sync_job_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_channel_sync_status_retry
  ON channel_outbound_sync_jobs (tenant_id, property_id, status, next_retry_at_utc);

CREATE TABLE IF NOT EXISTS channel_inbound_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  connection_id UUID NOT NULL,
  message_id TEXT NOT NULL,
  channel_code TEXT NOT NULL,
  external_reservation_id TEXT NOT NULL,
  sequence_number INTEGER NOT NULL,
  action TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  pms_reservation_id UUID,
  reason TEXT NOT NULL,
  received_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_channel_inbound_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_channel_inbound_msg UNIQUE (tenant_id, property_id, channel_code, message_id)
);

CREATE TABLE IF NOT EXISTS channel_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  channel_code TEXT NOT NULL,
  external_reservation_id TEXT NOT NULL,
  last_sequence_number INTEGER NOT NULL,
  last_event_timestamp_utc TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL,
  guest_full_name TEXT NOT NULL,
  room_type_code TEXT NOT NULL,
  rate_plan_code TEXT NOT NULL,
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  total_amount_minor INTEGER NOT NULL,
  commission_minor INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'TRY',
  version INTEGER NOT NULL DEFAULT 1,
  updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_channel_res_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id),
  CONSTRAINT uq_channel_res_ext UNIQUE (tenant_id, property_id, channel_code, external_reservation_id)
);

CREATE TABLE IF NOT EXISTS channel_reconciliation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  property_id UUID NOT NULL,
  connection_id UUID NOT NULL,
  business_date DATE NOT NULL,
  room_type_code TEXT NOT NULL,
  rate_plan_code TEXT NOT NULL,
  discrepancy_type TEXT NOT NULL,
  pms_value TEXT NOT NULL,
  channel_value TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  detected_at_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_channel_recon_tenant_property FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_channel_recon_status
  ON channel_reconciliation_items (tenant_id, property_id, status, business_date);

-- RLS ve FORCE RLS
DO $$
DECLARE
  t TEXT;
  phase12_tables TEXT[] := ARRAY[
    'channel_connections',
    'channel_room_rate_mappings',
    'channel_outbound_sync_jobs',
    'channel_inbound_messages',
    'channel_reservations',
    'channel_reconciliation_items'
  ];
BEGIN
  FOREACH t IN ARRAY phase12_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())',
      t
    );
  END LOOP;
END $$;
