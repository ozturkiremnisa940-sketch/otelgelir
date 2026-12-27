-- Faz 4: Yönetim Modülü (Onay Motoru, Bildirim Merkezi, Tesis Kurulumu, Abonelik) + RLS

CREATE TABLE IF NOT EXISTS approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  type text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  title text NOT NULL,
  description text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  requester_user_id uuid NOT NULL,
  approver_user_id uuid,
  amount_minor integer,
  currency text NOT NULL DEFAULT 'TRY',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  decision_reason text,
  expires_at timestamptz NOT NULL,
  decided_at timestamptz,
  applied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_approval_requests_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_approval_requests_tenant_status
  ON approval_requests(tenant_id, property_id, status);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid,
  recipient_user_id uuid NOT NULL,
  channel text NOT NULL DEFAULT 'BOTH',
  priority text NOT NULL DEFAULT 'NORMAL',
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  email_status text NOT NULL DEFAULT 'QUEUED',
  action_url text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_tenant_recipient
  ON notifications(tenant_id, recipient_user_id, is_read);

CREATE TABLE IF NOT EXISTS property_room_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  base_capacity integer NOT NULL DEFAULT 2,
  max_capacity integer NOT NULL DEFAULT 3,
  base_rate_minor integer NOT NULL,
  currency text NOT NULL DEFAULT 'TRY',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_room_types_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_room_types_tenant_prop_code UNIQUE (tenant_id, property_id, code)
);

CREATE TABLE IF NOT EXISTS property_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  property_id uuid NOT NULL,
  room_number text NOT NULL,
  room_type_code text NOT NULL,
  floor integer NOT NULL,
  status text NOT NULL DEFAULT 'CLEAN',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT fk_rooms_tenant_property FOREIGN KEY (tenant_id, property_id)
    REFERENCES properties(tenant_id, id),
  CONSTRAINT uq_rooms_tenant_prop_number UNIQUE (tenant_id, property_id, room_number)
);

CREATE TABLE IF NOT EXISTS tenant_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  plan text NOT NULL DEFAULT 'PRO',
  enabled_modules jsonb NOT NULL DEFAULT '["pms","pos","finance","dashboard","admin"]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  CONSTRAINT uq_tenant_subscriptions_tenant UNIQUE (tenant_id)
);

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'approval_requests',
    'notifications',
    'property_room_types',
    'property_rooms',
    'tenant_subscriptions'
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
