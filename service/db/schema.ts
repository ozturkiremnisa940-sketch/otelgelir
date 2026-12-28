import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  foreignKey
} from "drizzle-orm/pg-core";

/**
 * Platform (SaaS sağlayıcı) yöneticileri - kiracı dışı ayrı yetki alanı.
 */
export const platformAdmins = pgTable(
  "platform_admins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    totpSecretEnc: text("totp_secret_enc").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [uniqueIndex("uq_platform_admins_email").on(t.email)]
);

/**
 * Kiracı (işletme grubu / zincir).
 */
export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [uniqueIndex("uq_tenants_slug").on(t.slug)]
);

/**
 * Tesis (otel).
 */
export const properties = pgTable(
  "properties",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    uniqueIndex("uq_properties_tenant_id_id").on(t.tenantId, t.id),
    uniqueIndex("uq_properties_tenant_code").on(t.tenantId, t.code),
    index("idx_properties_tenant_id").on(t.tenantId)
  ]
);

/**
 * Tesis ayarları (geçerlilik tarihi taşır).
 */
export const propertySettings = pgTable(
  "property_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    timeZone: text("time_zone").notNull().default("Europe/Istanbul"),
    currency: text("currency").notNull().default("TRY"),
    defaultLocale: text("default_locale").notNull().default("tr"),
    taxRateBps: integer("tax_rate_bps").notNull().default(1000),
    roundingMode: text("rounding_mode").notNull().default("HALF_UP"),
    checkInTime: text("check_in_time").notNull().default("14:00"),
    checkOutTime: text("check_out_time").notNull().default("12:00"),
    businessDayCutoffHour: integer("business_day_cutoff_hour").notNull().default(4),
    effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_property_settings_tenant_property"
    }),
    index("idx_property_settings_tenant_property").on(t.tenantId, t.propertyId, t.effectiveFrom)
  ]
);

/**
 * Departmanlar (Ön Büro, Kat Hizmetleri, F&B, Muhasebe vb.).
 */
export const departments = pgTable(
  "departments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_departments_tenant_property"
    }),
    uniqueIndex("uq_departments_tenant_id_id").on(t.tenantId, t.id),
    uniqueIndex("uq_departments_tenant_prop_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

/**
 * Kullanıcılar (kiracı kapsamında kimlik).
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    pinHash: text("pin_hash"),
    isActive: boolean("is_active").notNull().default(true),
    mfaEnabled: boolean("mfa_enabled").notNull().default(false),
    failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    uniqueIndex("uq_users_tenant_id_id").on(t.tenantId, t.id),
    uniqueIndex("uq_users_tenant_email").on(t.tenantId, t.email),
    index("idx_users_tenant_id").on(t.tenantId)
  ]
);

/**
 * Roller (hazır şablonlar veya tesise özel roller).
 */
export const roles = pgTable(
  "roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    propertyId: uuid("property_id"),
    code: text("code").notNull(),
    name: text("name").notNull(),
    isSystemTemplate: boolean("is_system_template").notNull().default(false),
    mfaRequired: boolean("mfa_required").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    uniqueIndex("uq_roles_tenant_id_id").on(t.tenantId, t.id),
    uniqueIndex("uq_roles_tenant_prop_code").on(t.tenantId, t.propertyId, t.code),
    index("idx_roles_tenant_id").on(t.tenantId)
  ]
);

/**
 * Rol izinleri + ABAC koşulları.
 */
export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    roleId: uuid("role_id").notNull(),
    permission: text("permission").notNull(),
    conditions: jsonb("conditions"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.roleId],
      foreignColumns: [roles.tenantId, roles.id],
      name: "fk_role_permissions_tenant_role"
    }),
    uniqueIndex("uq_role_permissions_tenant_role_perm").on(t.tenantId, t.roleId, t.permission)
  ]
);

/**
 * Üyelik: bir kullanıcı farklı otellerde farklı rol ve departman alabilir.
 */
export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    userId: uuid("user_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    roleId: uuid("role_id").notNull(),
    departmentId: uuid("department_id"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.userId],
      foreignColumns: [users.tenantId, users.id],
      name: "fk_memberships_tenant_user"
    }),
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_memberships_tenant_property"
    }),
    foreignKey({
      columns: [t.tenantId, t.roleId],
      foreignColumns: [roles.tenantId, roles.id],
      name: "fk_memberships_tenant_role"
    }),
    uniqueIndex("uq_memberships_tenant_user_property").on(t.tenantId, t.userId, t.propertyId),
    index("idx_memberships_tenant_user").on(t.tenantId, t.userId)
  ]
);

/**
 * Oturumlar (uzaktan çıkış ve aktif tesis bağlamı).
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    userId: uuid("user_id").notNull(),
    activePropertyId: uuid("active_property_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    ipAddress: text("ip_address").notNull(),
    userAgent: text("user_agent").notNull(),
    mfaVerified: boolean("mfa_verified").notNull().default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.userId],
      foreignColumns: [users.tenantId, users.id],
      name: "fk_sessions_tenant_user"
    }),
    uniqueIndex("uq_sessions_token_hash").on(t.tokenHash),
    index("idx_sessions_tenant_user").on(t.tenantId, t.userId)
  ]
);

/**
 * TOTP MFA gizli anahtarları.
 */
export const totpSecrets = pgTable(
  "totp_secrets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    userId: uuid("user_id").notNull(),
    secretEnc: text("secret_enc").notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.userId],
      foreignColumns: [users.tenantId, users.id],
      name: "fk_totp_secrets_tenant_user"
    }),
    uniqueIndex("uq_totp_secrets_tenant_user").on(t.tenantId, t.userId)
  ]
);

/**
 * MFA kurtarma kodları (tek kullanımlık hash).
 */
export const recoveryCodes = pgTable(
  "recovery_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    userId: uuid("user_id").notNull(),
    codeHash: text("code_hash").notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.userId],
      foreignColumns: [users.tenantId, users.id],
      name: "fk_recovery_codes_tenant_user"
    }),
    index("idx_recovery_codes_tenant_user").on(t.tenantId, t.userId)
  ]
);

/**
 * Kullanıcı davetleri.
 */
export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    roleId: uuid("role_id").notNull(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_invitations_tenant_property"
    }),
    uniqueIndex("uq_invitations_token_hash").on(t.tokenHash),
    index("idx_invitations_tenant_email").on(t.tenantId, t.email)
  ]
);

/**
 * Parola sıfırlama talepleri.
 */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    userId: uuid("user_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.userId],
      foreignColumns: [users.tenantId, users.id],
      name: "fk_password_resets_tenant_user"
    }),
    uniqueIndex("uq_password_resets_token_hash").on(t.tokenHash)
  ]
);

/**
 * Vardiyada ortak cihaz için kayıtlı cihazlar (PIN ile hızlı kullanıcı değişimi).
 */
export const shiftDevices = pgTable(
  "shift_devices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    deviceName: text("device_name").notNull(),
    deviceTokenHash: text("device_token_hash").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_shift_devices_tenant_property"
    }),
    uniqueIndex("uq_shift_devices_token_hash").on(t.deviceTokenHash),
    index("idx_shift_devices_tenant_property").on(t.tenantId, t.propertyId)
  ]
);

/**
 * Platform yöneticisinin kiracı/otel verisine gerekçeli, süreli ve loglu erişim izni.
 */
export const platformAccessGrants = pgTable(
  "platform_access_grants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    platformAdminId: uuid("platform_admin_id")
      .notNull()
      .references(() => platformAdmins.id, { onDelete: "restrict" }),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    reason: text("reason").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_platform_grants_tenant_property"
    }),
    index("idx_platform_grants_tenant_expires").on(t.tenantId, t.expiresAt)
  ]
);

/**
 * Yalnızca ekleme (append-only) yapılan denetim izi tablosu.
 * Zincirleme SHA-256 hash ile kurcalamaya karşı izlenebilir.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id"),
    actorUserId: uuid("actor_user_id"),
    actorType: text("actor_type").notNull(), // USER | PLATFORM_ADMIN | SYSTEM
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id").notNull(),
    reason: text("reason"),
    ipAddress: text("ip_address").notNull(),
    userAgent: text("user_agent").notNull(),
    beforeState: jsonb("before_state"),
    afterState: jsonb("after_state"),
    prevHash: text("prev_hash").notNull(),
    entryHash: text("entry_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    index("idx_audit_logs_tenant_created").on(t.tenantId, t.createdAt),
    uniqueIndex("uq_audit_logs_tenant_entry_hash").on(t.tenantId, t.entryHash)
  ]
);

/**
 * Kritik yazmalarda idempotency anahtarı tablosu.
 */
export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id"),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(),
    responseStatus: integer("response_status").notNull(),
    responseBody: jsonb("response_body").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex("uq_idempotency_tenant_key").on(t.tenantId, t.idempotencyKey),
    index("idx_idempotency_expires").on(t.expiresAt)
  ]
);

/**
 * Modüller arası olaylar için transactional outbox tablosu.
 */
export const outboxEvents = pgTable(
  "outbox_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id"),
    eventType: text("event_type").notNull(),
    aggregateType: text("aggregate_type").notNull(),
    aggregateId: uuid("aggregate_id").notNull(),
    payload: jsonb("payload").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_outbox_tenant_unpublished").on(t.tenantId, t.publishedAt, t.createdAt)]
);

/**
 * Faz 4: Genel onay motoru talepleri (fiyat, folio override, iade, sayım farkı, ödeme).
 */
export const approvalRequests = pgTable(
  "approval_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    type: text("type").notNull(),
    status: text("status").notNull().default("PENDING"),
    title: text("title").notNull(),
    description: text("description").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id").notNull(),
    requesterUserId: uuid("requester_user_id").notNull(),
    approverUserId: uuid("approver_user_id"),
    amountMinor: integer("amount_minor"),
    currency: text("currency").notNull().default("TRY"),
    payload: jsonb("payload").notNull().default({}),
    decisionReason: text("decision_reason"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_approval_requests_tenant_property"
    }),
    index("idx_approval_requests_tenant_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

/**
 * Faz 4: Bildirim merkezi (uygulama içi + e-posta).
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id"),
    recipientUserId: uuid("recipient_user_id").notNull(),
    channel: text("channel").notNull().default("BOTH"),
    priority: text("priority").notNull().default("NORMAL"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: text("category").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    emailStatus: text("email_status").notNull().default("QUEUED"),
    actionUrl: text("action_url"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_notifications_tenant_recipient").on(t.tenantId, t.recipientUserId, t.isRead)]
);

/**
 * Faz 4: Tesis ayarları sihirbazı — oda tipleri.
 */
export const propertyRoomTypes = pgTable(
  "property_room_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    baseCapacity: integer("base_capacity").notNull().default(2),
    maxCapacity: integer("max_capacity").notNull().default(3),
    baseRateMinor: integer("base_rate_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    features: jsonb("features").notNull().default([]),
    defaultOverbookingLimit: integer("default_overbooking_limit").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_room_types_tenant_property"
    }),
    uniqueIndex("uq_room_types_tenant_prop_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

/**
 * Faz 4: Tesis ayarları sihirbazı — odalar.
 */
export const propertyRooms = pgTable(
  "property_rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    roomNumber: text("room_number").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    floor: integer("floor").notNull(),
    zone: text("zone").notNull().default("MAIN"),
    features: jsonb("features").notNull().default([]),
    status: text("status").notNull().default("CLEAN"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rooms_tenant_property"
    }),
    uniqueIndex("uq_rooms_tenant_prop_number").on(t.tenantId, t.propertyId, t.roomNumber)
  ]
);

/**
 * Faz 4: Platform paneli — kiracı paket ve modül abonelikleri.
 */
export const tenantSubscriptions = pgTable(
  "tenant_subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    plan: text("plan").notNull().default("PRO"),
    enabledModules: jsonb("enabled_modules")
      .notNull()
      .default(["pms", "pos", "finance", "dashboard", "admin"]),
    isActive: boolean("is_active").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [uniqueIndex("uq_tenant_subscriptions_tenant").on(t.tenantId)]
);

/**
 * CI ve testlerin her kiracı tablosunda RLS politikası olduğunu doğrulaması için liste.
 */
export const TENANT_SCOPED_TABLES = [
  "properties",
  "property_settings",
  "departments",
  "users",
  "roles",
  "role_permissions",
  "memberships",
  "sessions",
  "totp_secrets",
  "recovery_codes",
  "invitations",
  "password_resets",
  "shift_devices",
  "platform_access_grants",
  "audit_logs",
  "idempotency_keys",
  "outbox_events",
  "approval_requests",
  "notifications",
  "property_room_types",
  "property_rooms",
  "tenant_subscriptions",
  "room_inventory_daily",
  "guests",
  "group_blocks",
  "rate_plans",
  "reservations",
  "reservation_nightly_rates",
  "night_audit_runs",
  "night_audit_postings",
  "pos_outlets",
  "pos_categories",
  "pos_menu_items",
  "pos_tables",
  "pos_shifts",
  "pos_orders",
  "kitchen_tickets",
  "folios",
  "folio_windows",
  "folio_entries",
  "folio_payments",
  "offline_pos_queue",
  "fb_warehouses",
  "fb_stock_items",
  "fb_warehouse_balances",
  "fb_stock_lots",
  "fb_stock_movements",
  "fb_recipes",
  "fb_recipe_versions",
  "fb_suppliers",
  "fb_purchase_requisitions",
  "fb_purchase_orders",
  "fb_goods_receipts",
  "fb_supplier_invoices",
  "fb_stock_counts",
  "fb_variance_tasks",
  "fin_chart_of_accounts",
  "fin_cost_centers",
  "fin_accounting_periods",
  "fin_journal_entries",
  "fin_journal_lines",
  "fin_cash_bank_accounts",
  "fin_counterparties",
  "fin_invoices",
  "fin_accrual_expenses",
  "fin_payment_orders",
  "fin_bank_statement_lines",
  "fin_budget_lines",
  "fin_usali_mappings",
  "fin_tax_rules",
  "fin_einvoice_documents",
  "fin_kvkk_consents",
  "fin_retention_policies",
  "fin_kvkk_requests",
  "energy_meters",
  "energy_meter_readings",
  "energy_daily_metrics",
  "energy_baseline_models",
  "energy_anomaly_tasks",
  "energy_tariff_schedules",
  "energy_load_shift_plans",
  "energy_floor_closure_recommendations",
  "energy_verified_savings",
  "rms_daily_snapshots",
  "rms_competitor_rates",
  "rms_event_calendar",
  "rms_pricing_rules",
  "rms_property_guardrails",
  "rms_price_recommendations",
  "rms_experiments",
  "channel_connections",
  "channel_room_rate_mappings",
  "channel_outbound_sync_jobs",
  "channel_inbound_messages",
  "channel_reservations",
  "channel_reconciliation_items",
  "dashboard_fx_rates",
  "dashboard_email_schedules",
  "dashboard_export_logs",
  "security_key_versions",
  "backup_restore_drills",
  "security_incidents",
  "data_governance_records",
  "pilot_baseline_measurements",
  "pilot_feedback_entries",
  "demo_reset_logs",
  "marketing_demo_leads"
] as const;

/**
 * Faz 5: Tarih ve oda tipi bazlı günlük envanter ve overbooking limiti.
 */
export const roomInventoryDaily = pgTable(
  "room_inventory_daily",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    businessDate: date("business_date").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    physicalCount: integer("physical_count").notNull(),
    outOfOrderCount: integer("out_of_order_count").notNull().default(0),
    sellableCount: integer("sellable_count").notNull(),
    soldCount: integer("sold_count").notNull().default(0),
    overbookingLimit: integer("overbooking_limit").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_inventory_daily_tenant_property"
    }),
    uniqueIndex("uq_inventory_daily_tenant_prop_date_type").on(
      t.tenantId,
      t.propertyId,
      t.businessDate,
      t.roomTypeCode
    )
  ]
);

/**
 * Faz 5: Misafir profilleri, KVKK rıza kaydı ve mükerrer birleştirme.
 */
export const guests = pgTable(
  "guests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    nationality: text("nationality").notNull().default("TR"),
    idNumberMasked: text("id_number_masked").notNull().default(""),
    vipLevel: text("vip_level").notNull().default("NONE"),
    kvkkConsentGiven: boolean("kvkk_consent_given").notNull().default(false),
    kvkkConsentAt: timestamp("kvkk_consent_at", { withTimezone: true }),
    kvkkConsentVersion: text("kvkk_consent_version"),
    mergedIntoGuestId: uuid("merged_into_guest_id"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_guests_tenant_property"
    }),
    index("idx_guests_tenant_prop_name").on(t.tenantId, t.propertyId, t.fullName)
  ]
);

/**
 * Faz 5: Grup rezervasyonları ve blok oda tahsisleri.
 */
export const groupBlocks = pgTable(
  "group_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    groupName: text("group_name").notNull(),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    segment: text("segment").notNull().default("GROUP"),
    checkInDate: date("check_in_date").notNull(),
    checkOutDate: date("check_out_date").notNull(),
    allocations: jsonb("allocations").notNull().default([]),
    status: text("status").notNull().default("TENTATIVE"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_group_blocks_tenant_property"
    })
  ]
);

/**
 * Faz 5: Fiyat planları, iptal/no-show ve depozito politikaları.
 */
export const ratePlans = pgTable(
  "rate_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    baseRateMinor: integer("base_rate_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    depositRequiredBps: integer("deposit_required_bps").notNull().default(0),
    taxRateBps: integer("tax_rate_bps").notNull().default(1000),
    cancellationPolicy: jsonb("cancellation_policy").notNull().default({}),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rate_plans_tenant_property"
    }),
    uniqueIndex("uq_rate_plans_tenant_prop_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

/**
 * Faz 5: Rezervasyonlar (aynı fiziksel odaya çakışan atama DB EXCLUDE kısıtıyla engellenir).
 */
export const reservations = pgTable(
  "reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    confirmationCode: text("confirmation_code").notNull(),
    status: text("status").notNull().default("CONFIRMED"),
    channel: text("channel").notNull().default("DIRECT"),
    segment: text("segment").notNull().default("LEISURE"),
    roomTypeCode: text("room_type_code").notNull(),
    assignedRoomId: uuid("assigned_room_id"),
    guestId: uuid("guest_id").notNull(),
    groupBlockId: uuid("group_block_id"),
    checkInDate: date("check_in_date").notNull(),
    checkOutDate: date("check_out_date").notNull(),
    nights: integer("nights").notNull(),
    adults: integer("adults").notNull().default(2),
    children: integer("children").notNull().default(0),
    ratePlanCode: text("rate_plan_code").notNull(),
    totalAmountMinor: integer("total_amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    depositRequiredMinor: integer("deposit_required_minor").notNull().default(0),
    depositPaidMinor: integer("deposit_paid_minor").notNull().default(0),
    depositStatus: text("deposit_status").notNull().default("NOT_REQUIRED"),
    cancellationPolicy: jsonb("cancellation_policy").notNull().default({}),
    penaltyAppliedMinor: integer("penalty_applied_minor").notNull().default(0),
    optionExpiresAt: timestamp("option_expires_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_reservations_tenant_property"
    }),
    uniqueIndex("uq_reservations_tenant_confirmation").on(t.tenantId, t.confirmationCode),
    index("idx_reservations_tenant_prop_dates").on(
      t.tenantId,
      t.propertyId,
      t.checkInDate,
      t.checkOutDate
    )
  ]
);

/**
 * Faz 5: Rezervasyon gecelik fiyat dökümü.
 */
export const reservationNightlyRates = pgTable(
  "reservation_nightly_rates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    reservationId: uuid("reservation_id").notNull(),
    businessDate: date("business_date").notNull(),
    ratePlanCode: text("rate_plan_code").notNull(),
    baseRateMinor: integer("base_rate_minor").notNull(),
    taxMinor: integer("tax_minor").notNull(),
    totalMinor: integer("total_minor").notNull(),
    currency: text("currency").notNull().default("TRY")
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_res_nightly_tenant_property"
    }),
    uniqueIndex("uq_res_nightly_res_date").on(t.tenantId, t.reservationId, t.businessDate)
  ]
);

/**
 * Faz 5: Pickup hesabı için rezervasyon değişiklik geçmişi.
 */
export const reservationChangeHistory = pgTable(
  "reservation_change_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    reservationId: uuid("reservation_id").notNull(),
    changeType: text("change_type").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
    businessDate: date("business_date").notNull(),
    previousStatus: text("previous_status"),
    newStatus: text("new_status").notNull(),
    previousNights: integer("previous_nights").notNull(),
    newNights: integer("new_nights").notNull(),
    previousAmountMinor: integer("previous_amount_minor").notNull(),
    newAmountMinor: integer("new_amount_minor").notNull(),
    nightsDelta: integer("nights_delta").notNull(),
    amountDeltaMinor: integer("amount_delta_minor").notNull(),
    actorUserId: uuid("actor_user_id").notNull(),
    reason: text("reason")
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_res_history_tenant_property"
    }),
    index("idx_res_history_tenant_prop_date").on(t.tenantId, t.propertyId, t.businessDate)
  ]
);

/**
 * Faz 6: Kimlik Bildirme Sistemi (KBS) gönderim kayıtları.
 */
export const kbsSubmissions = pgTable(
  "kbs_submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    reservationId: uuid("reservation_id").notNull(),
    guestId: uuid("guest_id").notNull(),
    roomNumber: text("room_number").notNull(),
    submissionType: text("submission_type").notNull(), // CHECK_IN | CHECK_OUT | ROOM_MOVE
    status: text("status").notNull().default("PENDING"), // PENDING | SENT | ACKNOWLEDGED | FAILED
    idType: text("id_type").notNull(),
    idNumberMasked: text("id_number_masked").notNull(),
    payloadSummary: jsonb("payload_summary").notNull().default({}),
    externalReference: text("external_reference"),
    errorMessage: text("error_message"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_kbs_tenant_property"
    }),
    index("idx_kbs_tenant_prop_res").on(t.tenantId, t.propertyId, t.reservationId)
  ]
);

/**
 * Faz 6: Housekeeping görev panosu.
 */
export const housekeepingTasks = pgTable(
  "housekeeping_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    roomId: uuid("room_id").notNull(),
    roomNumber: text("room_number").notNull(),
    floor: integer("floor").notNull(),
    zone: text("zone").notNull().default("MAIN"),
    taskType: text("task_type").notNull(), // CHECKOUT_CLEAN | STAYOVER_CLEAN | DEEP_CLEAN | INSPECTION | TURN_DOWN
    priority: text("priority").notNull().default("NORMAL"), // LOW | NORMAL | HIGH | URGENT
    status: text("status").notNull().default("PENDING"), // PENDING | IN_PROGRESS | COMPLETED | INSPECTED | CANCELLED
    assignedToUserId: uuid("assigned_to_user_id"),
    assignedToName: text("assigned_to_name"),
    notes: text("notes"),
    photoAttachments: jsonb("photo_attachments").notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    inspectedBy: uuid("inspected_by"),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_hk_tasks_tenant_property"
    }),
    index("idx_hk_tasks_tenant_prop_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

/**
 * Faz 6: Teknik servis iş emirleri.
 */
export const maintenanceWorkOrders = pgTable(
  "maintenance_work_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    roomId: uuid("room_id").notNull(),
    roomNumber: text("room_number").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("OTHER"), // PLUMBING | ELECTRICAL | HVAC | FURNITURE | OTHER
    priority: text("priority").notNull().default("NORMAL"),
    status: text("status").notNull().default("OPEN"), // OPEN | IN_PROGRESS | RESOLVED | CLOSED
    blocksRoomAsOoo: boolean("blocks_room_as_ooo").notNull().default(false),
    photoUrls: jsonb("photo_urls").notNull().default([]),
    reportedBy: uuid("reported_by").notNull(),
    assignedTo: text("assigned_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_maint_tenant_property"
    }),
    index("idx_maint_tenant_prop_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

/**
 * Faz 6: Kayıp eşya kayıtları.
 */
export const lostAndFoundItems = pgTable(
  "lost_and_found_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    roomId: uuid("room_id"),
    roomNumber: text("room_number"),
    foundLocation: text("found_location").notNull(),
    itemName: text("item_name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("GENERAL"),
    status: text("status").notNull().default("FOUND"), // FOUND | CLAIMED | DISPOSED
    foundBy: uuid("found_by").notNull(),
    foundAt: timestamp("found_at", { withTimezone: true }).notNull().defaultNow(),
    claimedByGuestName: text("claimed_by_guest_name"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    notes: text("notes"),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_lost_found_tenant_property"
    }),
    index("idx_lost_found_tenant_prop_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

/**
 * Faz 6: Gece denetimi (Night Audit) çalışma ve adım defteri.
 */
export const nightAuditRuns = pgTable(
  "night_audit_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    businessDate: date("business_date").notNull(),
    status: text("status").notNull().default("RUNNING"), // RUNNING | FAILED | COMPLETED
    currentStep: text("current_step").notNull().default("CHECK_OPEN_ITEMS"),
    completedStepKeys: jsonb("completed_step_keys").notNull().default([]),
    postedRoomChargesCount: integer("posted_room_charges_count").notNull().default(0),
    postedRoomChargesMinor: integer("posted_room_charges_minor").notNull().default(0),
    noShowProcessedCount: integer("no_show_processed_count").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    startedBy: uuid("started_by").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastError: text("last_error"),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_night_audit_tenant_property"
    }),
    uniqueIndex("uq_night_audit_tenant_prop_date").on(t.tenantId, t.propertyId, t.businessDate)
  ]
);

/**
 * Faz 6: Gece denetimi idempotent tahakkuk defteri.
 */
export const nightAuditPostings = pgTable(
  "night_audit_postings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    nightAuditRunId: uuid("night_audit_run_id").notNull(),
    businessDate: date("business_date").notNull(),
    reservationId: uuid("reservation_id").notNull(),
    postingType: text("posting_type").notNull(), // ROOM_CHARGE | NO_SHOW_PENALTY
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_night_audit_postings_tenant_property"
    }),
    uniqueIndex("uq_night_audit_postings_idem").on(
      t.tenantId,
      t.propertyId,
      t.businessDate,
      t.idempotencyKey
    )
  ]
);

/**
 * Faz 7: POS satış noktaları (restoran, bar, minibar, transfer, spa, ekstra hizmet).
 */
export const posOutlets = pgTable(
  "pos_outlets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    outletType: text("outlet_type").notNull(),
    defaultTaxGroupCode: text("default_tax_group_code").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pos_outlets_tenant_property"
    }),
    uniqueIndex("uq_pos_outlets_tenant_prop_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const posCategories = pgTable(
  "pos_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    outletId: uuid("outlet_id").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pos_categories_tenant_property"
    }),
    index("idx_pos_categories_outlet").on(t.tenantId, t.propertyId, t.outletId)
  ]
);

export const posMenuItems = pgTable(
  "pos_menu_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    outletId: uuid("outlet_id").notNull(),
    categoryId: uuid("category_id").notNull(),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    priceMinor: integer("price_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    taxGroupCode: text("tax_group_code").notNull(),
    optionsJson: jsonb("options_json").notNull().default([]),
    sendToKitchen: boolean("send_to_kitchen").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pos_menu_items_tenant_property"
    }),
    uniqueIndex("uq_pos_menu_items_sku").on(t.tenantId, t.propertyId, t.sku)
  ]
);

export const posTables = pgTable(
  "pos_tables",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    outletId: uuid("outlet_id").notNull(),
    tableNumber: text("table_number").notNull(),
    capacity: integer("capacity").notNull().default(4),
    status: text("status").notNull().default("AVAILABLE"),
    currentOrderId: uuid("current_order_id"),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pos_tables_tenant_property"
    }),
    uniqueIndex("uq_pos_tables_num").on(t.tenantId, t.propertyId, t.outletId, t.tableNumber)
  ]
);

export const posShifts = pgTable(
  "pos_shifts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    outletId: uuid("outlet_id").notNull(),
    cashierUserId: uuid("cashier_user_id").notNull(),
    businessDate: date("business_date").notNull(),
    openingFloatMinor: integer("opening_float_minor").notNull().default(0),
    expectedCashMinor: integer("expected_cash_minor").notNull().default(0),
    countedCashMinor: integer("counted_cash_minor"),
    varianceMinor: integer("variance_minor"),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("OPEN"),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closingNotes: text("closing_notes"),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pos_shifts_tenant_property"
    }),
    index("idx_pos_shifts_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

export const posOrders = pgTable(
  "pos_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    outletId: uuid("outlet_id").notNull(),
    tableId: uuid("table_id"),
    tableNumber: text("table_number"),
    shiftId: uuid("shift_id").notNull(),
    businessDate: date("business_date").notNull(),
    status: text("status").notNull().default("OPEN"),
    itemsJson: jsonb("items_json").notNull().default([]),
    subtotalMinor: integer("subtotal_minor").notNull().default(0),
    discountMinor: integer("discount_minor").notNull().default(0),
    taxMinor: integer("tax_minor").notNull().default(0),
    totalMinor: integer("total_minor").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    discountReason: text("discount_reason"),
    discountApprovedBy: uuid("discount_approved_by"),
    roomChargeReservationId: uuid("room_charge_reservation_id"),
    folioId: uuid("folio_id"),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pos_orders_tenant_property"
    }),
    index("idx_pos_orders_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

export const kitchenTickets = pgTable(
  "kitchen_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    outletId: uuid("outlet_id").notNull(),
    orderId: uuid("order_id").notNull(),
    tableNumber: text("table_number").notNull(),
    itemsJson: jsonb("items_json").notNull().default([]),
    status: text("status").notNull().default("NEW"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_kitchen_tickets_tenant_property"
    }),
    index("idx_kitchen_tickets_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

export const folios = pgTable(
  "folios",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    reservationId: uuid("reservation_id"),
    guestId: uuid("guest_id"),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("OPEN"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_folios_tenant_property"
    }),
    index("idx_folios_reservation").on(t.tenantId, t.propertyId, t.reservationId)
  ]
);

export const folioWindows = pgTable(
  "folio_windows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    folioId: uuid("folio_id").notNull(),
    windowNumber: integer("window_number").notNull(),
    windowType: text("window_type").notNull().default("GUEST"),
    label: text("label").notNull(),
    companyName: text("company_name"),
    taxId: text("tax_id")
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_folio_windows_tenant_property"
    }),
    index("idx_folio_windows_folio").on(t.tenantId, t.propertyId, t.folioId)
  ]
);

/**
 * Append-only folio hareketleri: silme ve güncelleme DB trigger'ı ile engellenir.
 */
export const folioEntries = pgTable(
  "folio_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    folioId: uuid("folio_id").notNull(),
    windowId: uuid("window_id").notNull(),
    entryType: text("entry_type").notNull(),
    sourceModule: text("source_module").notNull(),
    sourceRefId: text("source_ref_id").notNull(),
    reversedEntryId: uuid("reversed_entry_id"),
    description: text("description").notNull(),
    signedAmountMinor: integer("signed_amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    businessDate: date("business_date").notNull(),
    reason: text("reason"),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_folio_entries_tenant_property"
    }),
    index("idx_folio_entries_folio").on(t.tenantId, t.propertyId, t.folioId)
  ]
);

export const folioPayments = pgTable(
  "folio_payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    folioId: uuid("folio_id").notNull(),
    windowId: uuid("window_id").notNull(),
    method: text("method").notNull(),
    originalAmountMinor: integer("original_amount_minor").notNull(),
    originalCurrency: text("original_currency").notNull().default("TRY"),
    exchangeRateScaled: integer("exchange_rate_scaled").notNull().default(10000),
    baseAmountMinor: integer("base_amount_minor").notNull(),
    baseCurrency: text("base_currency").notNull().default("TRY"),
    providerTokenJson: jsonb("provider_token_json"),
    receivedBy: uuid("received_by").notNull(),
    businessDate: date("business_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_folio_payments_tenant_property"
    }),
    index("idx_folio_payments_folio").on(t.tenantId, t.propertyId, t.folioId)
  ]
);

export const offlinePosQueue = pgTable(
  "offline_pos_queue",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    outletId: uuid("outlet_id").notNull(),
    shiftId: uuid("shift_id").notNull(),
    payloadJson: jsonb("payload_json").notNull(),
    status: text("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    syncedAt: timestamp("synced_at", { withTimezone: true }),
    errorMessage: text("error_message")
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_offline_pos_queue_tenant_property"
    }),
    uniqueIndex("uq_offline_pos_queue_idem").on(t.tenantId, t.propertyId, t.idempotencyKey)
  ]
);

/**
 * Faz 8: F&B Maliyet Kontrol — Depolar, Stok Kartları, Lot/SKT, Değişmez Hareket Defteri, Reçeteler, Satın Alma ve Sayım.
 */
export const fbWarehouses = pgTable(
  "fb_warehouses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    isMain: boolean("is_main").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_warehouses_tenant_property"
    }),
    uniqueIndex("uq_fb_warehouses_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const fbStockItems = pgTable(
  "fb_stock_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    baseUnit: text("base_unit").notNull(),
    displayUnit: text("display_unit").notNull(),
    portionBaseQty: integer("portion_base_qty").notNull().default(1),
    minStockBaseQty: integer("min_stock_base_qty").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_stock_items_tenant_property"
    }),
    uniqueIndex("uq_fb_stock_items_sku").on(t.tenantId, t.propertyId, t.sku)
  ]
);

export const fbWarehouseBalances = pgTable(
  "fb_warehouse_balances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    stockItemId: uuid("stock_item_id").notNull(),
    quantityBase: integer("quantity_base").notNull().default(0),
    totalValueMinor: integer("total_value_minor").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    version: integer("version").notNull().default(1),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_warehouse_balances_tenant_property"
    }),
    uniqueIndex("uq_fb_warehouse_balance").on(
      t.tenantId,
      t.propertyId,
      t.warehouseId,
      t.stockItemId
    )
  ]
);

export const fbStockLots = pgTable(
  "fb_stock_lots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    stockItemId: uuid("stock_item_id").notNull(),
    lotCode: text("lot_code").notNull(),
    expiryDate: date("expiry_date").notNull(),
    initialBaseQty: integer("initial_base_qty").notNull(),
    remainingBaseQty: integer("remaining_base_qty").notNull(),
    unitCostTotalMinor: integer("unit_cost_total_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_stock_lots_tenant_property"
    }),
    index("idx_fb_stock_lots_fefo").on(
      t.tenantId,
      t.propertyId,
      t.warehouseId,
      t.stockItemId,
      t.expiryDate
    )
  ]
);

/**
 * Append-only stok hareket defteri: silme ve güncelleme DB trigger'ı ile engellenir.
 */
export const fbStockMovements = pgTable(
  "fb_stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    stockItemId: uuid("stock_item_id").notNull(),
    lotId: uuid("lot_id"),
    movementType: text("movement_type").notNull(),
    deltaBaseQty: integer("delta_base_qty").notNull(),
    totalCostMinor: integer("total_cost_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    referenceType: text("reference_type").notNull(),
    referenceId: uuid("reference_id").notNull(),
    reversedMovementId: uuid("reversed_movement_id"),
    reason: text("reason"),
    businessDate: date("business_date").notNull(),
    createdByUserId: uuid("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_stock_movements_tenant_property"
    }),
    index("idx_fb_stock_movements_item").on(t.tenantId, t.propertyId, t.stockItemId, t.businessDate)
  ]
);

export const fbRecipes = pgTable(
  "fb_recipes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    posMenuItemId: uuid("pos_menu_item_id"),
    isSubRecipe: boolean("is_sub_recipe").notNull().default(false),
    activeVersion: integer("active_version").notNull().default(1),
    currency: text("currency").notNull().default("TRY"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_recipes_tenant_property"
    }),
    uniqueIndex("uq_fb_recipes_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const fbRecipeVersions = pgTable(
  "fb_recipe_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    recipeId: uuid("recipe_id").notNull(),
    versionNumber: integer("version_number").notNull(),
    yieldPortions: integer("yield_portions").notNull().default(1),
    ingredientsJson: jsonb("ingredients_json").notNull().default([]),
    effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull().defaultNow(),
    createdByUserId: uuid("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_recipe_versions_tenant_property"
    }),
    uniqueIndex("uq_fb_recipe_versions").on(t.tenantId, t.propertyId, t.recipeId, t.versionNumber)
  ]
);

export const fbSuppliers = pgTable(
  "fb_suppliers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    taxNumber: text("tax_number").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_suppliers_tenant_property"
    }),
    uniqueIndex("uq_fb_suppliers_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const fbPurchaseRequisitions = pgTable(
  "fb_purchase_requisitions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    requisitionNo: text("requisition_no").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    status: text("status").notNull().default("DRAFT"),
    linesJson: jsonb("lines_json").notNull().default([]),
    requestedByUserId: uuid("requested_by_user_id").notNull(),
    approvedByUserId: uuid("approved_by_user_id"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_purchase_requisitions_tenant_property"
    }),
    uniqueIndex("uq_fb_purchase_req_no").on(t.tenantId, t.propertyId, t.requisitionNo)
  ]
);

export const fbPurchaseOrders = pgTable(
  "fb_purchase_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    orderNo: text("order_no").notNull(),
    supplierId: uuid("supplier_id").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    requisitionId: uuid("requisition_id"),
    status: text("status").notNull().default("OPEN"),
    linesJson: jsonb("lines_json").notNull().default([]),
    currency: text("currency").notNull().default("TRY"),
    totalAmountMinor: integer("total_amount_minor").notNull(),
    createdByUserId: uuid("created_by_user_id").notNull(),
    approvedByUserId: uuid("approved_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_purchase_orders_tenant_property"
    }),
    uniqueIndex("uq_fb_purchase_order_no").on(t.tenantId, t.propertyId, t.orderNo)
  ]
);

export const fbGoodsReceipts = pgTable(
  "fb_goods_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    receiptNo: text("receipt_no").notNull(),
    purchaseOrderId: uuid("purchase_order_id").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    linesJson: jsonb("lines_json").notNull().default([]),
    currency: text("currency").notNull().default("TRY"),
    receivedByUserId: uuid("received_by_user_id").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_goods_receipts_tenant_property"
    }),
    uniqueIndex("uq_fb_goods_receipt_no").on(t.tenantId, t.propertyId, t.receiptNo)
  ]
);

export const fbSupplierInvoices = pgTable(
  "fb_supplier_invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    invoiceNo: text("invoice_no").notNull(),
    purchaseOrderId: uuid("purchase_order_id").notNull(),
    goodsReceiptId: uuid("goods_receipt_id").notNull(),
    totalAmountMinor: integer("total_amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    matchStatus: text("match_status").notNull(),
    quantityVarianceBase: integer("quantity_variance_base").notNull().default(0),
    priceVarianceMinor: integer("price_variance_minor").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_supplier_invoices_tenant_property"
    }),
    uniqueIndex("uq_fb_supplier_invoice_no").on(t.tenantId, t.propertyId, t.invoiceNo)
  ]
);

export const fbStockCounts = pgTable(
  "fb_stock_counts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    countNo: text("count_no").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    isBlind: boolean("is_blind").notNull().default(false),
    status: text("status").notNull().default("OPEN"),
    linesJson: jsonb("lines_json").notNull().default([]),
    currency: text("currency").notNull().default("TRY"),
    countedByUserId: uuid("counted_by_user_id").notNull(),
    approvedByUserId: uuid("approved_by_user_id"),
    businessDate: date("business_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_stock_counts_tenant_property"
    }),
    uniqueIndex("uq_fb_stock_count_no").on(t.tenantId, t.propertyId, t.countNo)
  ]
);

export const fbVarianceTasks = pgTable(
  "fb_variance_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    stockItemId: uuid("stock_item_id").notNull(),
    warehouseId: uuid("warehouse_id").notNull(),
    businessDate: date("business_date").notNull(),
    varianceCostMinor: integer("variance_cost_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    assigneeUserId: uuid("assignee_user_id"),
    status: text("status").notNull().default("OPEN"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fb_variance_tasks_tenant_property"
    }),
    index("idx_fb_variance_tasks_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

/**
 * Faz 9: Modül 6 - Finans, USALI ve Mevzuat
 */
export const finChartOfAccounts = pgTable(
  "fin_chart_of_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    accountType: text("account_type").notNull(),
    normalBalance: text("normal_balance").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_coa_tenant_property"
    }),
    uniqueIndex("uq_fin_coa_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const finCostCenters = pgTable(
  "fin_cost_centers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    departmentType: text("department_type").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_cc_tenant_property"
    }),
    uniqueIndex("uq_fin_cc_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const finAccountingPeriods = pgTable(
  "fin_accounting_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    status: text("status").notNull().default("OPEN"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedByUserId: uuid("locked_by_user_id"),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_periods_tenant_property"
    }),
    uniqueIndex("uq_fin_periods_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const finJournalEntries = pgTable(
  "fin_journal_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    entryNumber: text("entry_number").notNull(),
    periodId: uuid("period_id").notNull(),
    businessDate: date("business_date").notNull(),
    description: text("description").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: uuid("source_id").notNull(),
    status: text("status").notNull().default("POSTED"),
    reversedEntryId: uuid("reversed_entry_id"),
    currency: text("currency").notNull().default("TRY"),
    createdByUserId: uuid("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_je_tenant_property"
    }),
    uniqueIndex("uq_fin_je_number").on(t.tenantId, t.propertyId, t.entryNumber),
    index("idx_fin_je_date").on(t.tenantId, t.propertyId, t.businessDate)
  ]
);

export const finJournalLines = pgTable(
  "fin_journal_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    journalEntryId: uuid("journal_entry_id").notNull(),
    accountCode: text("account_code").notNull(),
    costCenterId: uuid("cost_center_id"),
    counterpartyId: uuid("counterparty_id"),
    debitMinor: integer("debit_minor").notNull().default(0),
    creditMinor: integer("credit_minor").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    description: text("description").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_jl_tenant_property"
    }),
    index("idx_fin_jl_entry").on(t.tenantId, t.propertyId, t.journalEntryId)
  ]
);

export const finCashBankAccounts = pgTable(
  "fin_cash_bank_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    kind: text("kind").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    iban: text("iban"),
    ledgerAccountCode: text("ledger_account_code").notNull(),
    currency: text("currency").notNull().default("TRY"),
    balanceMinor: integer("balance_minor").notNull().default(0),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_cb_tenant_property"
    }),
    uniqueIndex("uq_fin_cb_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const finCounterparties = pgTable(
  "fin_counterparties",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    kind: text("kind").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    taxNumber: text("tax_number").notNull(),
    currency: text("currency").notNull().default("TRY"),
    isActive: boolean("is_active").notNull().default(true)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_cp_tenant_property"
    }),
    uniqueIndex("uq_fin_cp_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const finInvoices = pgTable(
  "fin_invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    direction: text("direction").notNull(),
    invoiceNumber: text("invoice_number").notNull(),
    counterpartyId: uuid("counterparty_id").notNull(),
    issueDate: date("issue_date").notNull(),
    dueDate: date("due_date").notNull(),
    subtotalMinor: integer("subtotal_minor").notNull(),
    vatMinor: integer("vat_minor").notNull(),
    accommodationTaxMinor: integer("accommodation_tax_minor").notNull().default(0),
    withholdingMinor: integer("withholding_minor").notNull().default(0),
    totalMinor: integer("total_minor").notNull(),
    paidMinor: integer("paid_minor").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("DRAFT"),
    journalEntryId: uuid("journal_entry_id"),
    version: integer("version").notNull().default(1),
    createdByUserId: uuid("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_inv_tenant_property"
    }),
    uniqueIndex("uq_fin_inv_number").on(t.tenantId, t.propertyId, t.invoiceNumber)
  ]
);

export const finAccrualExpenses = pgTable(
  "fin_accrual_expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    kind: text("kind").notNull(),
    costCenterId: uuid("cost_center_id").notNull(),
    accountCode: text("account_code").notNull(),
    businessDate: date("business_date").notNull(),
    description: text("description").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("DRAFT"),
    journalEntryId: uuid("journal_entry_id"),
    createdByUserId: uuid("created_by_user_id").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_accrual_tenant_property"
    })
  ]
);

export const finPaymentOrders = pgTable(
  "fin_payment_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    invoiceId: uuid("invoice_id"),
    counterpartyId: uuid("counterparty_id").notNull(),
    cashBankAccountId: uuid("cash_bank_account_id").notNull(),
    businessDate: date("business_date").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    description: text("description").notNull(),
    status: text("status").notNull().default("PENDING_APPROVAL"),
    requestedByUserId: uuid("requested_by_user_id").notNull(),
    approvedByUserId: uuid("approved_by_user_id"),
    journalEntryId: uuid("journal_entry_id"),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_pay_tenant_property"
    })
  ]
);

export const finBankStatementLines = pgTable(
  "fin_bank_statement_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    cashBankAccountId: uuid("cash_bank_account_id").notNull(),
    transactionDate: date("transaction_date").notNull(),
    reference: text("reference").notNull(),
    description: text("description").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("UNMATCHED"),
    matchedJournalEntryId: uuid("matched_journal_entry_id"),
    matchedAt: timestamp("matched_at", { withTimezone: true })
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_bsl_tenant_property"
    })
  ]
);

export const finBudgetLines = pgTable(
  "fin_budget_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    periodId: uuid("period_id").notNull(),
    costCenterId: uuid("cost_center_id").notNull(),
    accountCode: text("account_code").notNull(),
    budgetMinor: integer("budget_minor").notNull(),
    currency: text("currency").notNull().default("TRY")
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_budget_tenant_property"
    }),
    uniqueIndex("uq_fin_budget_line").on(
      t.tenantId,
      t.propertyId,
      t.periodId,
      t.costCenterId,
      t.accountCode
    )
  ]
);

export const finUsaliMappings = pgTable(
  "fin_usali_mappings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    accountCode: text("account_code").notNull(),
    usaliSection: text("usali_section").notNull(),
    labelTr: text("label_tr").notNull(),
    labelEn: text("label_en").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_usali_tenant_property"
    }),
    uniqueIndex("uq_fin_usali_account").on(t.tenantId, t.propertyId, t.accountCode)
  ]
);

export const finTaxRules = pgTable(
  "fin_tax_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    taxType: text("tax_type").notNull(),
    category: text("category").notNull(),
    rateBps: integer("rate_bps").notNull(),
    effectiveFrom: date("effective_from").notNull(),
    effectiveTo: date("effective_to"),
    isActive: boolean("is_active").notNull().default(true)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_tax_tenant_property"
    }),
    index("idx_fin_tax_lookup").on(t.tenantId, t.propertyId, t.taxType, t.category, t.effectiveFrom)
  ]
);

export const finEinvoiceDocuments = pgTable(
  "fin_einvoice_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    invoiceId: uuid("invoice_id").notNull(),
    profile: text("profile").notNull(),
    environment: text("environment").notNull().default("TEST"),
    ettn: text("ettn").notNull(),
    status: text("status").notNull().default("QUEUED"),
    retryCount: integer("retry_count").notNull().default(0),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_einv_tenant_property"
    }),
    uniqueIndex("uq_fin_einv_ettn").on(t.tenantId, t.propertyId, t.ettn)
  ]
);

export const finKvkkConsents = pgTable(
  "fin_kvkk_consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    purpose: text("purpose").notNull(),
    noticeVersion: text("notice_version").notNull(),
    granted: boolean("granted").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_kvkk_consent_tenant_property"
    })
  ]
);

export const finRetentionPolicies = pgTable(
  "fin_retention_policies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    resourceType: text("resource_type").notNull(),
    retentionYears: integer("retention_years").notNull(),
    legalBasis: text("legal_basis").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_ret_tenant_property"
    }),
    uniqueIndex("uq_fin_ret_resource").on(t.tenantId, t.propertyId, t.resourceType)
  ]
);

export const finKvkkRequests = pgTable(
  "fin_kvkk_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    requestType: text("request_type").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    resourceType: text("resource_type").notNull(),
    recordBusinessDate: date("record_business_date").notNull(),
    status: text("status").notNull().default("OPEN"),
    resolutionNote: text("resolution_note"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true })
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_fin_kvkk_req_tenant_property"
    })
  ]
);

/**
 * Faz 10: Enerji sayaçları ve alt sayaç ağacı.
 */
export const energyMeters = pgTable(
  "energy_meters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    utilityType: text("utility_type").notNull(),
    level: text("level").notNull(),
    parentMeterId: uuid("parent_meter_id"),
    zoneName: text("zone_name").notNull(),
    floorNumber: integer("floor_number"),
    unit: text("unit").notNull(),
    multiplier: integer("multiplier").notNull().default(1),
    rolloverMaxValue: integer("rollover_max_value"),
    isActive: boolean("is_active").notNull().default(true)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_meters_tenant_property"
    }),
    uniqueIndex("uq_energy_meters_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const energyMeterReadings = pgTable(
  "energy_meter_readings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    meterId: uuid("meter_id").notNull(),
    businessDate: date("business_date").notNull(),
    readingTimestampUtc: timestamp("reading_timestamp_utc", { withTimezone: true }).notNull(),
    rawIndex: integer("raw_index").notNull(),
    previousIndex: integer("previous_index"),
    consumptionUnits: integer("consumption_units").notNull(),
    source: text("source").notNull(),
    qualityFlag: text("quality_flag").notNull().default("OK"),
    isInterpolated: boolean("is_interpolated").notNull().default(false),
    note: text("note"),
    createdByUserId: uuid("created_by_user_id")
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_readings_tenant_property"
    }),
    index("idx_energy_readings_meter_date").on(t.tenantId, t.propertyId, t.meterId, t.businessDate)
  ]
);

export const energyDailyMetrics = pgTable(
  "energy_daily_metrics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    businessDate: date("business_date").notNull(),
    occupiedRooms: integer("occupied_rooms").notNull(),
    totalRooms: integer("total_rooms").notNull(),
    occupancyRateBps: integer("occupancy_rate_bps").notNull(),
    avgTempCelsius: integer("avg_temp_celsius").notNull(),
    heatingDegreeDays: integer("heating_degree_days").notNull(),
    coolingDegreeDays: integer("cooling_degree_days").notNull(),
    operatingHours: integer("operating_hours").notNull(),
    season: text("season").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_metrics_tenant_property"
    }),
    uniqueIndex("uq_energy_metrics_date").on(t.tenantId, t.propertyId, t.businessDate)
  ]
);

export const energyBaselineModels = pgTable(
  "energy_baseline_models",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    meterId: uuid("meter_id").notNull(),
    utilityType: text("utility_type").notNull(),
    coefficientsJson: jsonb("coefficients_json").notNull(),
    residualStdDevScaled: integer("residual_std_dev_scaled").notNull(),
    rSquaredBps: integer("r_squared_bps").notNull(),
    sampleCount: integer("sample_count").notNull(),
    zThresholdScaled: integer("z_threshold_scaled").notNull().default(200),
    trainedAt: timestamp("trained_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_baseline_tenant_property"
    }),
    index("idx_energy_baseline_meter").on(t.tenantId, t.propertyId, t.meterId)
  ]
);

export const energyAnomalyTasks = pgTable(
  "energy_anomaly_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    meterId: uuid("meter_id").notNull(),
    businessDate: date("business_date").notNull(),
    utilityType: text("utility_type").notNull(),
    actualUnits: integer("actual_units").notNull(),
    expectedUnits: integer("expected_units").notNull(),
    upperBoundUnits: integer("upper_bound_units").notNull(),
    excessUnits: integer("excess_units").notNull(),
    estimatedLossMinor: integer("estimated_loss_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("OPEN"),
    assignedToUserId: uuid("assigned_to_user_id"),
    fieldNote: text("field_note"),
    photoUrl: text("photo_url"),
    verifiedByUserId: uuid("verified_by_user_id"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_anomaly_tenant_property"
    }),
    index("idx_energy_anomaly_status").on(t.tenantId, t.propertyId, t.status)
  ]
);

export const energyTariffSchedules = pgTable(
  "energy_tariff_schedules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    utilityType: text("utility_type").notNull(),
    period: text("period").notNull(),
    startHour: integer("start_hour").notNull(),
    endHour: integer("end_hour").notNull(),
    rateMinorPerUnit: integer("rate_minor_per_unit").notNull(),
    currency: text("currency").notNull().default("TRY"),
    effectiveFrom: date("effective_from").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_tariff_tenant_property"
    })
  ]
);

export const energyLoadShiftPlans = pgTable(
  "energy_load_shift_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    meterId: uuid("meter_id").notNull(),
    equipmentName: text("equipment_name").notNull(),
    fromPeriod: text("from_period").notNull(),
    toPeriod: text("to_period").notNull(),
    shiftableUnitsPerDay: integer("shiftable_units_per_day").notNull(),
    daysPerMonth: integer("days_per_month").notNull(),
    estimatedMonthlySavingsMinor: integer("estimated_monthly_savings_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("PROPOSED"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_load_shift_tenant_property"
    })
  ]
);

export const energyFloorClosureRecommendations = pgTable(
  "energy_floor_closure_recommendations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    floorNumber: integer("floor_number").notNull(),
    businessDateStart: date("business_date_start").notNull(),
    businessDateEnd: date("business_date_end").notNull(),
    occupancyRateBps: integer("occupancy_rate_bps").notNull(),
    existingReservationsOnFloor: integer("existing_reservations_on_floor").notNull(),
    canCloseSafely: boolean("can_close_safely").notNull(),
    estimatedDailySavingsMinor: integer("estimated_daily_savings_minor").notNull(),
    estimatedTotalSavingsMinor: integer("estimated_total_savings_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    status: text("status").notNull().default("PROPOSED"),
    approvedByUserId: uuid("approved_by_user_id"),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_floor_closure_tenant_property"
    })
  ]
);

export const energyVerifiedSavings = pgTable(
  "energy_verified_savings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: uuid("source_id").notNull(),
    description: text("description").notNull(),
    savedUnits: integer("saved_units").notNull(),
    unit: text("unit").notNull(),
    savedAmountMinor: integer("saved_amount_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    verifiedDate: date("verified_date").notNull(),
    verifiedByUserId: uuid("verified_by_user_id").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_energy_savings_tenant_property"
    })
  ]
);

// ============================================================================
// FAZ 11: MODÜL 2 - RMS (GELİR YÖNETİMİ)
// ============================================================================

export const rmsDailySnapshots = pgTable(
  "rms_daily_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    businessDate: date("business_date").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    totalPhysicalRooms: integer("total_physical_rooms").notNull(),
    oooRooms: integer("ooo_rooms").notNull().default(0),
    sellableRooms: integer("sellable_rooms").notNull(),
    soldRooms: integer("sold_rooms").notNull(),
    cancelledRooms: integer("cancelled_rooms").notNull().default(0),
    noShowRooms: integer("no_show_rooms").notNull().default(0),
    totalNightsSold: integer("total_nights_sold").notNull().default(0),
    roomRevenueMinor: integer("room_revenue_minor").notNull().default(0),
    currentRateMinor: integer("current_rate_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    netPickup3h: integer("net_pickup_3h").notNull().default(0),
    netPickup24h: integer("net_pickup_24h").notNull().default(0),
    paceVsLastYearBps: integer("pace_vs_last_year_bps").notNull().default(0),
    bookingVelocityPerHourX100: integer("booking_velocity_per_hour_x100").notNull().default(0),
    channelBreakdownJson: jsonb("channel_breakdown_json").notNull(),
    segmentBreakdownJson: jsonb("segment_breakdown_json").notNull(),
    capturedAtUtc: timestamp("captured_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rms_snapshots_tenant_property"
    }),
    uniqueIndex("uq_rms_snapshots_date_room").on(
      t.tenantId,
      t.propertyId,
      t.businessDate,
      t.roomTypeCode
    )
  ]
);

export const rmsCompetitorRates = pgTable(
  "rms_competitor_rates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    competitorName: text("competitor_name").notNull(),
    businessDate: date("business_date").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    rateMinor: integer("rate_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    source: text("source").notNull(),
    isPermittedSource: boolean("is_permitted_source").notNull().default(true),
    enteredByUserId: uuid("entered_by_user_id"),
    capturedAtUtc: timestamp("captured_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rms_competitor_tenant_property"
    }),
    index("idx_rms_competitor_date").on(t.tenantId, t.propertyId, t.businessDate)
  ]
);

export const rmsEventCalendar = pgTable(
  "rms_event_calendar",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    title: text("title").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    impactLevel: text("impact_level").notNull(),
    isHoliday: boolean("is_holiday").notNull().default(false),
    expectedDemandLiftBps: integer("expected_demand_lift_bps").notNull().default(0)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rms_event_tenant_property"
    })
  ]
);

export const rmsPricingRules = pgTable(
  "rms_pricing_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    priority: integer("priority").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    minDaysToArrival: integer("min_days_to_arrival"),
    maxDaysToArrival: integer("max_days_to_arrival"),
    minOccupancyBps: integer("min_occupancy_bps"),
    maxOccupancyBps: integer("max_occupancy_bps"),
    minNetPickup3h: integer("min_net_pickup_3h"),
    actionType: text("action_type").notNull(),
    changeBps: integer("change_bps").notNull(),
    packageSuggestionCode: text("package_suggestion_code"),
    triggerAlert: boolean("trigger_alert").notNull().default(false)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rms_rules_tenant_property"
    }),
    uniqueIndex("uq_rms_rules_code").on(t.tenantId, t.propertyId, t.code)
  ]
);

export const rmsPropertyGuardrails = pgTable(
  "rms_property_guardrails",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    minRateMinor: integer("min_rate_minor").notNull(),
    maxRateMinor: integer("max_rate_minor").notNull(),
    stepIncrementMinor: integer("step_increment_minor").notNull(),
    maxDailyChangeBps: integer("max_daily_change_bps").notNull(),
    roundingUnitMinor: integer("rounding_unit_minor").notNull(),
    autoPublishAllowed: boolean("auto_publish_allowed").notNull().default(false),
    variableCostPerRoomMinor: integer("variable_cost_per_room_minor").notNull(),
    commissionBps: integer("commission_bps").notNull(),
    taxBps: integer("tax_bps").notNull(),
    minContributionMinor: integer("min_contribution_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rms_guardrails_tenant_property"
    }),
    uniqueIndex("uq_rms_guardrails_property").on(t.tenantId, t.propertyId)
  ]
);

export const rmsPriceRecommendations = pgTable(
  "rms_price_recommendations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    businessDate: date("business_date").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    currentRateMinor: integer("current_rate_minor").notNull(),
    recommendedRateMinor: integer("recommended_rate_minor").notNull(),
    currency: text("currency").notNull().default("TRY"),
    snapshotHash: text("snapshot_hash").notNull(),
    status: text("status").notNull().default("PROPOSED"),
    explanationJson: jsonb("explanation_json").notNull(),
    approvedByUserId: uuid("approved_by_user_id"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    revertedByUserId: uuid("reverted_by_user_id"),
    revertedAt: timestamp("reverted_at", { withTimezone: true }),
    revertReason: text("revert_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rms_rec_tenant_property"
    }),
    index("idx_rms_rec_date_status").on(t.tenantId, t.propertyId, t.businessDate, t.status)
  ]
);

export const rmsExperiments = pgTable(
  "rms_experiments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    status: text("status").notNull().default("DRAFT"),
    controlRevparMinor: integer("control_revpar_minor").notNull().default(0),
    treatmentRevparMinor: integer("treatment_revpar_minor").notNull().default(0),
    measuredUpliftBps: integer("measured_uplift_bps").notNull().default(0),
    sampleNights: integer("sample_nights").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_rms_exp_tenant_property"
    })
  ]
);

/**
 * Faz 12: Modül 3 - Kanal Entegrasyonları ve Web Rezervasyon Motoru.
 */
export const channelConnections = pgTable(
  "channel_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    channelCode: text("channel_code").notNull(),
    channelName: text("channel_name").notNull(),
    providerType: text("provider_type").notNull(),
    parentConnectionId: uuid("parent_connection_id"),
    directCertificationDeferred: boolean("direct_certification_deferred").notNull().default(true),
    status: text("status").notNull().default("HEALTHY"),
    commissionBps: integer("commission_bps").notNull().default(0),
    webhookSecret: text("webhook_secret").notNull(),
    lastSyncAtUtc: timestamp("last_sync_at_utc", { withTimezone: true }),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_channel_conn_tenant_property"
    }),
    uniqueIndex("uq_channel_conn_code").on(t.tenantId, t.propertyId, t.channelCode)
  ]
);

export const channelRoomRateMappings = pgTable(
  "channel_room_rate_mappings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    connectionId: uuid("connection_id").notNull(),
    pmsRoomTypeCode: text("pms_room_type_code").notNull(),
    pmsRatePlanCode: text("pms_rate_plan_code").notNull(),
    externalRoomTypeId: text("external_room_type_id").notNull(),
    externalRatePlanId: text("external_rate_plan_id").notNull(),
    externalLabel: text("external_label").notNull(),
    commissionBps: integer("commission_bps").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_channel_mapping_tenant_property"
    }),
    uniqueIndex("uq_channel_mapping_pair").on(
      t.tenantId,
      t.propertyId,
      t.connectionId,
      t.pmsRoomTypeCode,
      t.pmsRatePlanCode
    )
  ]
);

export const channelOutboundSyncJobs = pgTable(
  "channel_outbound_sync_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    connectionId: uuid("connection_id").notNull(),
    syncType: text("sync_type").notNull(),
    businessDate: date("business_date").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    ratePlanCode: text("rate_plan_code").notNull(),
    payloadJson: jsonb("payload_json").notNull(),
    status: text("status").notNull().default("PENDING"),
    attemptCount: integer("attempt_count").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    nextRetryAtUtc: timestamp("next_retry_at_utc", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    createdAtUtc: timestamp("created_at_utc", { withTimezone: true }).notNull().defaultNow(),
    updatedAtUtc: timestamp("updated_at_utc", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_channel_sync_job_tenant_property"
    }),
    index("idx_channel_sync_status_retry").on(t.tenantId, t.propertyId, t.status, t.nextRetryAtUtc)
  ]
);

export const channelInboundMessages = pgTable(
  "channel_inbound_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    connectionId: uuid("connection_id").notNull(),
    messageId: text("message_id").notNull(),
    channelCode: text("channel_code").notNull(),
    externalReservationId: text("external_reservation_id").notNull(),
    sequenceNumber: integer("sequence_number").notNull(),
    action: text("action").notNull(),
    payloadHash: text("payload_hash").notNull(),
    status: text("status").notNull(),
    pmsReservationId: uuid("pms_reservation_id"),
    reason: text("reason").notNull(),
    receivedAtUtc: timestamp("received_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_channel_inbound_tenant_property"
    }),
    uniqueIndex("uq_channel_inbound_msg").on(t.tenantId, t.propertyId, t.channelCode, t.messageId)
  ]
);

export const channelReservations = pgTable(
  "channel_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    channelCode: text("channel_code").notNull(),
    externalReservationId: text("external_reservation_id").notNull(),
    lastSequenceNumber: integer("last_sequence_number").notNull(),
    lastEventTimestampUtc: timestamp("last_event_timestamp_utc", { withTimezone: true }).notNull(),
    status: text("status").notNull(),
    guestFullName: text("guest_full_name").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    ratePlanCode: text("rate_plan_code").notNull(),
    checkInDate: date("check_in_date").notNull(),
    checkOutDate: date("check_out_date").notNull(),
    totalAmountMinor: integer("total_amount_minor").notNull(),
    commissionMinor: integer("commission_minor").notNull().default(0),
    currency: text("currency").notNull().default("TRY"),
    version: integer("version").notNull().default(1),
    updatedAtUtc: timestamp("updated_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_channel_res_tenant_property"
    }),
    uniqueIndex("uq_channel_res_ext").on(
      t.tenantId,
      t.propertyId,
      t.channelCode,
      t.externalReservationId
    )
  ]
);

export const channelReconciliationItems = pgTable(
  "channel_reconciliation_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    connectionId: uuid("connection_id").notNull(),
    businessDate: date("business_date").notNull(),
    roomTypeCode: text("room_type_code").notNull(),
    ratePlanCode: text("rate_plan_code").notNull(),
    discrepancyType: text("discrepancy_type").notNull(),
    pmsValue: text("pms_value").notNull(),
    channelValue: text("channel_value").notNull(),
    status: text("status").notNull().default("OPEN"),
    detectedAtUtc: timestamp("detected_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_channel_recon_tenant_property"
    }),
    index("idx_channel_recon_status").on(t.tenantId, t.propertyId, t.status, t.businessDate)
  ]
);

/**
 * Faz 13: Yönetim Dashboard döviz kurları (tamsayı ölçekli, 10_000 = 1.0000).
 */
export const dashboardFxRates = pgTable(
  "dashboard_fx_rates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    fromCurrency: text("from_currency").notNull(),
    toCurrency: text("to_currency").notNull(),
    rateScaled10000: integer("rate_scaled_10000").notNull(),
    effectiveDate: date("effective_date").notNull(),
    version: integer("version").notNull().default(1),
    updatedAtUtc: timestamp("updated_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_dashboard_fx_tenant_property"
    }),
    uniqueIndex("uq_dashboard_fx_pair_date").on(
      t.tenantId,
      t.propertyId,
      t.fromCurrency,
      t.toCurrency,
      t.effectiveDate
    )
  ]
);

/**
 * Faz 13: Zamanlanmış yönetici e-posta raporları.
 */
export const dashboardEmailSchedules = pgTable(
  "dashboard_email_schedules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    recipientEmailsJson: jsonb("recipient_emails_json").$type<string[]>().notNull(),
    frequency: text("frequency").notNull(),
    format: text("format").notNull(),
    includeLeakRadar: boolean("include_leak_radar").notNull().default(true),
    includeMultiProperty: boolean("include_multi_property").notNull().default(true),
    sendHourUtc: integer("send_hour_utc").notNull().default(7),
    isActive: boolean("is_active").notNull().default(true),
    lastSentAtUtc: timestamp("last_sent_at_utc", { withTimezone: true }),
    version: integer("version").notNull().default(1),
    createdAtUtc: timestamp("created_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_dashboard_sched_tenant_property"
    })
  ]
);

/**
 * Faz 13: PDF / Excel dışa aktarma denetim kayıtları.
 */
export const dashboardExportLogs = pgTable(
  "dashboard_export_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    exportedByUserId: uuid("exported_by_user_id").notNull(),
    format: text("format").notNull(),
    businessDate: date("business_date").notNull(),
    reportingCurrency: text("reporting_currency").notNull(),
    finalityStatus: text("finality_status").notNull(),
    createdAtUtc: timestamp("created_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_dashboard_export_tenant_property"
    })
  ]
);

/**
 * Faz 14: Secrets yöneticisi ve anahtar döndürme sürümleri.
 */
export const securityKeyVersions = pgTable(
  "security_key_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    keyAlias: text("key_alias").notNull(),
    version: integer("version").notNull(),
    algorithm: text("algorithm").notNull(),
    status: text("status").notNull(),
    createdAtUtc: timestamp("created_at_utc", { withTimezone: true }).notNull().defaultNow(),
    rotatedAtUtc: timestamp("rotated_at_utc", { withTimezone: true }),
    expiresAtUtc: timestamp("expires_at_utc", { withTimezone: true }).notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_sec_keys_tenant_property"
    }),
    uniqueIndex("uq_sec_keys_alias_version").on(t.tenantId, t.propertyId, t.keyAlias, t.version)
  ]
);

/**
 * Faz 14: Yedekleme, zaman noktasına dönüş (PITR) ve restore tatbikat kayıtları.
 */
export const backupRestoreDrills = pgTable(
  "backup_restore_drills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    backupId: text("backup_id").notNull(),
    backupType: text("backup_type").notNull(),
    pointInTimeUtc: timestamp("point_in_time_utc", { withTimezone: true }).notNull(),
    rpoMinutes: integer("rpo_minutes").notNull(),
    rtoMinutes: integer("rto_minutes").notNull(),
    durationSeconds: integer("duration_seconds").notNull(),
    verifiedRecordsCount: integer("verified_records_count").notNull(),
    status: text("status").notNull(),
    executedByUserId: uuid("executed_by_user_id").notNull(),
    executedAtUtc: timestamp("executed_at_utc", { withTimezone: true }).notNull().defaultNow(),
    reportSummary: text("report_summary").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_backup_drills_tenant_property"
    })
  ]
);

/**
 * Faz 14: Güvenlik olayları ve KVKK 72 saat ihlal bildirim takibi.
 */
export const securityIncidents = pgTable(
  "security_incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    title: text("title").notNull(),
    severity: text("severity").notNull(),
    status: text("status").notNull(),
    detectedAtUtc: timestamp("detected_at_utc", { withTimezone: true }).notNull(),
    kvkkBreachNotificationRequired: boolean("kvkk_breach_notification_required")
      .notNull()
      .default(false),
    kvkkDeadlineUtc: timestamp("kvkk_deadline_utc", { withTimezone: true }),
    kvkkNotifiedAtUtc: timestamp("kvkk_notified_at_utc", { withTimezone: true }),
    containmentNotes: text("containment_notes").notNull().default(""),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_sec_incidents_tenant_property"
    })
  ]
);

/**
 * Faz 14: Veri sınıflandırma, sahiplik, saklama ve imha kayıtları.
 */
export const dataGovernanceRecords = pgTable(
  "data_governance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    assetName: text("asset_name").notNull(),
    classification: text("classification").notNull(),
    ownerRole: text("owner_role").notNull(),
    retentionDays: integer("retention_days").notNull(),
    destructionMethod: text("destruction_method").notNull(),
    legalHold: boolean("legal_hold").notNull().default(false),
    lastPurgedAtUtc: timestamp("last_purged_at_utc", { withTimezone: true }),
    nextReviewAtUtc: timestamp("next_review_at_utc", { withTimezone: true }).notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_data_gov_tenant_property"
    }),
    uniqueIndex("uq_data_gov_asset").on(t.tenantId, t.propertyId, t.assetName)
  ]
);

/**
 * Faz 15: Pilot öncesi başlangıç ölçümü, paralel çalışma ve geri dönüş planı.
 */
export const pilotBaselineMeasurements = pgTable(
  "pilot_baseline_measurements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    label: text("label").notNull(),
    measuredAtDate: text("measured_at_date").notNull(),
    pilotStatus: text("pilot_status").notNull(),
    fbWasteRateBps: integer("fb_waste_rate_bps").notNull(),
    energyCostPerOccupiedRoomMinor: integer("energy_cost_per_occupied_room_minor").notNull(),
    adrMinor: integer("adr_minor").notNull(),
    revparMinor: integer("revpar_minor").notNull(),
    monthCloseDurationMinutes: integer("month_close_duration_minutes").notNull(),
    parallelRunMatchRateBps: integer("parallel_run_match_rate_bps").notNull().default(0),
    rollbackPlanReady: boolean("rollback_plan_ready").notNull().default(true),
    rollbackTriggerNotes: text("rollback_trigger_notes").notNull().default(""),
    version: integer("version").notNull().default(1)
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pilot_baseline_tenant_property"
    })
  ]
);

/**
 * Faz 15: Pilot kullanıcı geri bildirimleri.
 */
export const pilotFeedbackEntries = pgTable(
  "pilot_feedback_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    authorUserId: uuid("author_user_id").notNull(),
    roleCode: text("role_code").notNull(),
    moduleCode: text("module_code").notNull(),
    severity: text("severity").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    status: text("status").notNull().default("OPEN"),
    createdAtUtc: timestamp("created_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_pilot_feedback_tenant_property"
    })
  ]
);

/**
 * Faz 15: Tek tuşla demo sıfırlama ve 12 aylık veri üretim kayıtları.
 */
export const demoResetLogs = pgTable(
  "demo_reset_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    triggeredByUserId: uuid("triggered_by_user_id").notNull(),
    triggeredAtUtc: timestamp("triggered_at_utc", { withTimezone: true }).notNull().defaultNow(),
    monthsGenerated: integer("months_generated").notNull(),
    totalReservationsSeeded: integer("total_reservations_seeded").notNull(),
    totalFolioEntriesSeeded: integer("total_folio_entries_seeded").notNull(),
    status: text("status").notNull()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_demo_reset_tenant_property"
    })
  ]
);

/**
 * Faz 15: Tanıtım sitesi demo talepleri.
 */
export const marketingDemoLeads = pgTable(
  "marketing_demo_leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    hotelName: text("hotel_name").notNull(),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull(),
    roomCount: integer("room_count").notNull(),
    interestedPackage: text("interested_package").notNull(),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("NEW"),
    createdAtUtc: timestamp("created_at_utc", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
      name: "fk_marketing_leads_tenant_property"
    })
  ]
);
