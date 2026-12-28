/**
 * İzin adlandırma kuralı: `modül.kaynak.eylem`
 */
export type PermissionCode = `${string}.${string}.${string}`;

export const PERMISSIONS = {
  // Platform & Tenant & Property yönetimi
  TENANT_PROPERTY_READ: "tenant.property.read",
  TENANT_PROPERTY_MANAGE: "tenant.property.manage",
  TENANT_SETTINGS_UPDATE: "tenant.settings.update",
  TENANT_USER_INVITE: "tenant.user.invite",
  TENANT_USER_DEACTIVATE: "tenant.user.deactivate",
  TENANT_ROLE_MANAGE: "tenant.role.manage",

  // Auth & Session
  AUTH_SESSION_READ: "auth.session.read",
  AUTH_SESSION_REVOKE: "auth.session.revoke",
  AUTH_SHIFT_SWITCH: "auth.shift.switch",

  // Audit
  AUDIT_LOG_READ: "audit.log.read",
  AUDIT_LOG_VERIFY: "audit.log.verify",

  // Folio & Finans & POS & PMS (Faz 2 ABAC testleri ve rol şablonları için temel izinler)
  PMS_RESERVATION_READ: "pms.reservation.read",
  PMS_RESERVATION_WRITE: "pms.reservation.write",
  PMS_INVENTORY_MANAGE: "pms.inventory.manage",
  PMS_GUEST_MANAGE: "pms.guest.manage",
  PMS_FRONT_DESK_CHECKIN: "pms.frontdesk.checkin",
  PMS_FRONT_DESK_CHECKOUT: "pms.frontdesk.checkout",
  PMS_HOUSEKEEPING_UPDATE: "pms.housekeeping.update",
  PMS_MAINTENANCE_MANAGE: "pms.maintenance.manage",
  PMS_LOST_FOUND_MANAGE: "pms.lost_found.manage",
  PMS_KBS_SUBMIT: "pms.kbs.submit",
  PMS_NIGHT_AUDIT_RUN: "pms.night_audit.run",

  FOLIO_CHARGE_CREATE: "folio.charge.create",
  FOLIO_CHARGE_OVERRIDE: "folio.charge.override",
  FOLIO_REFUND_APPROVE: "folio.refund.approve",

  POS_ORDER_CREATE: "pos.order.create",
  POS_DISCOUNT_APPLY: "pos.discount.apply",
  POS_SHIFT_MANAGE: "pos.shift.manage",
  POS_KITCHEN_UPDATE: "pos.kitchen.update",
  FOLIO_PAYMENT_CREATE: "folio.payment.create",
  FOLIO_WINDOW_MANAGE: "folio.window.manage",

  FINANCE_REPORT_READ: "finance.report.read",
  FINANCE_CLOSE_DAY: "finance.day.close",

  // Faz 4: Yönetim, Onay, Bildirim, CSV İçe Aktarım
  ADMIN_APPROVAL_READ: "admin.approval.read",
  ADMIN_APPROVAL_CREATE: "admin.approval.create",
  ADMIN_APPROVAL_DECIDE: "admin.approval.decide",
  ADMIN_NOTIFICATION_READ: "admin.notification.read",
  ADMIN_NOTIFICATION_MANAGE: "admin.notification.manage",
  ADMIN_IMPORT_EXECUTE: "admin.import.execute",

  // Faz 8: F&B Maliyet Kontrol
  FB_STOCK_READ: "fb.stock.read",
  FB_STOCK_WRITE: "fb.stock.write",
  FB_RECIPE_MANAGE: "fb.recipe.manage",
  FB_PURCHASE_CREATE: "fb.purchase.create",
  FB_PURCHASE_APPROVE: "fb.purchase.approve",
  FB_COUNT_MANAGE: "fb.count.manage",
  FB_VARIANCE_APPROVE: "fb.variance.approve",

  // Faz 9: Finans, USALI ve Mevzuat
  FINANCE_JOURNAL_WRITE: "finance.journal.write",
  FINANCE_PERIOD_LOCK: "finance.period.lock",
  FINANCE_INVOICE_WRITE: "finance.invoice.write",
  FINANCE_PAYMENT_APPROVE: "finance.payment.approve",
  FINANCE_RECONCILE_MANAGE: "finance.reconcile.manage",
  FINANCE_USALI_MANAGE: "finance.usali.manage",
  FINANCE_TAX_MANAGE: "finance.tax.manage",
  FINANCE_EINVOICE_SEND: "finance.einvoice.send",
  FINANCE_KVKK_MANAGE: "finance.kvkk.manage",

  // Faz 10: Enerji ve Kayıp/Kaçak
  ENERGY_METER_READ: "energy.meter.read",
  ENERGY_METER_MANAGE: "energy.meter.manage",
  ENERGY_READING_WRITE: "energy.reading.write",
  ENERGY_ANOMALY_VERIFY: "energy.anomaly.verify",
  ENERGY_PLAN_APPROVE: "energy.plan.approve",

  // Faz 11: RMS (Gelir Yönetimi)
  RMS_DATA_READ: "rms.data.read",
  RMS_RULE_MANAGE: "rms.rule.manage",
  RMS_COMPETITOR_WRITE: "rms.competitor.write",
  RMS_PRICE_APPROVE: "rms.price.approve",
  RMS_EXPERIMENT_MANAGE: "rms.experiment.manage",

  // Faz 12: Kanal Entegrasyonları ve Web Rezervasyon Motoru
  CHANNELS_READ: "channels.connection.read",
  CHANNELS_MANAGE: "channels.connection.manage",
  CHANNELS_SYNC_TRIGGER: "channels.sync.trigger",
  CHANNELS_WEBHOOK_MANAGE: "channels.webhook.manage",
  BOOKING_ENGINE_MANAGE: "channels.booking_engine.manage",

  // Faz 13: Yönetim Dashboard
  DASHBOARD_READ: "dashboard.overview.read",
  DASHBOARD_EXPORT: "dashboard.report.export",
  DASHBOARD_SCHEDULE_MANAGE: "dashboard.schedule.manage",
  DASHBOARD_FX_MANAGE: "dashboard.fx.manage",

  // Faz 14: Güvenlik, Performans, Güvenilirlik ve Veri Yönetişimi
  SECURITY_POSTURE_READ: "security.posture.read",
  SECURITY_KEY_ROTATE: "security.key.rotate",
  SECURITY_BACKUP_DRILL: "security.backup.drill",
  SECURITY_INCIDENT_MANAGE: "security.incident.manage",
  SECURITY_DATA_GOVERNANCE: "security.governance.manage",

  // Faz 15: Pilot, Demo ve Pazarlama
  PILOT_READ: "pilot.hub.read",
  PILOT_DEMO_RESET: "pilot.demo.reset",
  PILOT_BASELINE_MANAGE: "pilot.baseline.manage",
  PILOT_FEEDBACK_WRITE: "pilot.feedback.write",
  MARKETING_LEAD_MANAGE: "marketing.lead.manage"
} as const satisfies Record<string, PermissionCode>;

export type KnownPermission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export type RoleTemplateCode =
  | "TENANT_ADMIN"
  | "PROPERTY_MANAGER"
  | "FRONT_DESK"
  | "HOUSEKEEPING"
  | "POS_CASHIER"
  | "ACCOUNTANT";

export interface AbacCondition {
  /** Minor unit (kuruş) cinsinden maksimum işlem tutarı limiti */
  readonly maxAmountMinor?: number;
  /** İzin yalnızca kullanıcının kendi departmanındaki kaynaklar için geçerlidir */
  readonly requireSameDepartment?: boolean;
  /** İzin yalnızca aktif bir vardiya içinde geçerlidir */
  readonly requireActiveShift?: boolean;
  /** İzin yalnızca kullanıcının aktif tesisindeki kaynaklar için geçerlidir */
  readonly requireSameProperty?: boolean;
}

export interface RolePermissionGrant {
  readonly permission: PermissionCode;
  readonly conditions?: AbacCondition;
}

export interface RoleTemplate {
  readonly code: RoleTemplateCode;
  readonly nameTr: string;
  readonly nameEn: string;
  readonly mfaRequired: boolean;
  readonly grants: readonly RolePermissionGrant[];
}

export const ROLE_TEMPLATES: Record<RoleTemplateCode, RoleTemplate> = {
  TENANT_ADMIN: {
    code: "TENANT_ADMIN",
    nameTr: "İşletme Grubu Yöneticisi",
    nameEn: "Tenant Admin",
    mfaRequired: true,
    grants: Object.values(PERMISSIONS).map((permission) => ({ permission }))
  },
  PROPERTY_MANAGER: {
    code: "PROPERTY_MANAGER",
    nameTr: "Otel Müdürü",
    nameEn: "Property Manager",
    mfaRequired: true,
    grants: [
      { permission: PERMISSIONS.TENANT_PROPERTY_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.TENANT_SETTINGS_UPDATE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.TENANT_USER_INVITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.TENANT_USER_DEACTIVATE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.TENANT_ROLE_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.AUTH_SESSION_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.AUTH_SESSION_REVOKE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.AUDIT_LOG_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.AUDIT_LOG_VERIFY, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_RESERVATION_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_RESERVATION_WRITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_INVENTORY_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_GUEST_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_FRONT_DESK_CHECKIN, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.PMS_FRONT_DESK_CHECKOUT,
        conditions: { requireSameProperty: true }
      },
      {
        permission: PERMISSIONS.PMS_HOUSEKEEPING_UPDATE,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.PMS_MAINTENANCE_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_LOST_FOUND_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_KBS_SUBMIT, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_NIGHT_AUDIT_RUN, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FOLIO_CHARGE_CREATE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FOLIO_PAYMENT_CREATE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FOLIO_WINDOW_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.POS_ORDER_CREATE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.POS_DISCOUNT_APPLY, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.POS_SHIFT_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.POS_KITCHEN_UPDATE, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.FOLIO_CHARGE_OVERRIDE,
        conditions: { requireSameProperty: true, maxAmountMinor: 500_000 }
      },
      {
        permission: PERMISSIONS.FOLIO_REFUND_APPROVE,
        conditions: { requireSameProperty: true, maxAmountMinor: 500_000 }
      },
      { permission: PERMISSIONS.FINANCE_REPORT_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_CLOSE_DAY, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ADMIN_APPROVAL_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ADMIN_APPROVAL_CREATE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ADMIN_APPROVAL_DECIDE, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.ADMIN_NOTIFICATION_READ,
        conditions: { requireSameProperty: true }
      },
      {
        permission: PERMISSIONS.ADMIN_NOTIFICATION_MANAGE,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.ADMIN_IMPORT_EXECUTE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_STOCK_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_STOCK_WRITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_RECIPE_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_PURCHASE_CREATE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_PURCHASE_APPROVE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_COUNT_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_VARIANCE_APPROVE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_JOURNAL_WRITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_PERIOD_LOCK, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_INVOICE_WRITE, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.FINANCE_PAYMENT_APPROVE,
        conditions: { requireSameProperty: true }
      },
      {
        permission: PERMISSIONS.FINANCE_RECONCILE_MANAGE,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.FINANCE_USALI_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_TAX_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_EINVOICE_SEND, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_KVKK_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ENERGY_METER_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ENERGY_METER_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ENERGY_READING_WRITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ENERGY_ANOMALY_VERIFY, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ENERGY_PLAN_APPROVE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.RMS_DATA_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.RMS_RULE_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.RMS_COMPETITOR_WRITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.RMS_PRICE_APPROVE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.RMS_EXPERIMENT_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.CHANNELS_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.CHANNELS_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.CHANNELS_SYNC_TRIGGER, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.CHANNELS_WEBHOOK_MANAGE,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.BOOKING_ENGINE_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.DASHBOARD_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.DASHBOARD_EXPORT, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.SECURITY_POSTURE_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.SECURITY_BACKUP_DRILL, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.SECURITY_INCIDENT_MANAGE,
        conditions: { requireSameProperty: true }
      },
      {
        permission: PERMISSIONS.DASHBOARD_SCHEDULE_MANAGE,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.DASHBOARD_FX_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PILOT_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PILOT_BASELINE_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PILOT_FEEDBACK_WRITE, conditions: { requireSameProperty: true } }
    ]
  },
  FRONT_DESK: {
    code: "FRONT_DESK",
    nameTr: "Ön Büro Görevlisi",
    nameEn: "Front Desk Agent",
    mfaRequired: false,
    grants: [
      { permission: PERMISSIONS.AUTH_SHIFT_SWITCH, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ADMIN_APPROVAL_CREATE, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.ADMIN_NOTIFICATION_READ,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.PMS_RESERVATION_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_RESERVATION_WRITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.PMS_GUEST_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.CHANNELS_READ, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.PMS_FRONT_DESK_CHECKIN,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.PMS_FRONT_DESK_CHECKOUT,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.PMS_KBS_SUBMIT,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.PMS_LOST_FOUND_MANAGE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.PMS_MAINTENANCE_MANAGE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.FOLIO_CHARGE_CREATE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.FOLIO_CHARGE_CREATE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.FOLIO_PAYMENT_CREATE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.FOLIO_WINDOW_MANAGE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.FOLIO_CHARGE_OVERRIDE,
        conditions: {
          requireSameProperty: true,
          requireSameDepartment: true,
          requireActiveShift: true,
          maxAmountMinor: 50_000
        }
      }
    ]
  },
  HOUSEKEEPING: {
    code: "HOUSEKEEPING",
    nameTr: "Kat Hizmetleri",
    nameEn: "Housekeeping",
    mfaRequired: false,
    grants: [
      { permission: PERMISSIONS.AUTH_SHIFT_SWITCH, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.PMS_HOUSEKEEPING_UPDATE,
        conditions: {
          requireSameProperty: true,
          requireSameDepartment: true,
          requireActiveShift: true
        }
      },
      {
        permission: PERMISSIONS.PMS_MAINTENANCE_MANAGE,
        conditions: {
          requireSameProperty: true,
          requireActiveShift: true
        }
      },
      {
        permission: PERMISSIONS.PMS_LOST_FOUND_MANAGE,
        conditions: {
          requireSameProperty: true,
          requireActiveShift: true
        }
      }
    ]
  },
  POS_CASHIER: {
    code: "POS_CASHIER",
    nameTr: "POS Kasiyeri",
    nameEn: "POS Cashier",
    mfaRequired: false,
    grants: [
      { permission: PERMISSIONS.AUTH_SHIFT_SWITCH, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.POS_ORDER_CREATE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.POS_DISCOUNT_APPLY,
        conditions: {
          requireSameProperty: true,
          requireSameDepartment: true,
          requireActiveShift: true,
          maxAmountMinor: 25_000
        }
      },
      {
        permission: PERMISSIONS.POS_SHIFT_MANAGE,
        conditions: { requireSameProperty: true }
      },
      {
        permission: PERMISSIONS.POS_KITCHEN_UPDATE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.FOLIO_CHARGE_CREATE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      {
        permission: PERMISSIONS.FOLIO_PAYMENT_CREATE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      },
      { permission: PERMISSIONS.FB_STOCK_READ, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.FB_COUNT_MANAGE,
        conditions: { requireSameProperty: true, requireActiveShift: true }
      }
    ]
  },
  ACCOUNTANT: {
    code: "ACCOUNTANT",
    nameTr: "Muhasebe Uzmanı",
    nameEn: "Accountant",
    mfaRequired: true,
    grants: [
      { permission: PERMISSIONS.AUDIT_LOG_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ADMIN_APPROVAL_READ, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.ADMIN_APPROVAL_DECIDE,
        conditions: { requireSameProperty: true, maxAmountMinor: 1_000_000 }
      },
      {
        permission: PERMISSIONS.ADMIN_NOTIFICATION_READ,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.FINANCE_REPORT_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_CLOSE_DAY, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.FOLIO_REFUND_APPROVE,
        conditions: { requireSameProperty: true, maxAmountMinor: 1_000_000 }
      },
      { permission: PERMISSIONS.FB_STOCK_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_PURCHASE_APPROVE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FB_VARIANCE_APPROVE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_JOURNAL_WRITE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_PERIOD_LOCK, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_INVOICE_WRITE, conditions: { requireSameProperty: true } },
      {
        permission: PERMISSIONS.FINANCE_PAYMENT_APPROVE,
        conditions: { requireSameProperty: true, maxAmountMinor: 5_000_000 }
      },
      {
        permission: PERMISSIONS.FINANCE_RECONCILE_MANAGE,
        conditions: { requireSameProperty: true }
      },
      { permission: PERMISSIONS.FINANCE_USALI_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_TAX_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_EINVOICE_SEND, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.FINANCE_KVKK_MANAGE, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.ENERGY_METER_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.RMS_DATA_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.CHANNELS_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.DASHBOARD_READ, conditions: { requireSameProperty: true } },
      { permission: PERMISSIONS.DASHBOARD_EXPORT, conditions: { requireSameProperty: true } }
    ]
  }
};
