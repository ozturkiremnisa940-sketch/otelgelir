import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import type { PropertySettingsValue } from "@/domain/auth/types";
import type { UUID } from "@/domain/shared/types";
import type {
  ApprovalRequest,
  NotificationItem,
  PropertyWizardConfig,
  TenantSubscription,
  UserMembershipSummary
} from "@/domain/admin/types";

export interface SeedDataset {
  readonly tenants: readonly { id: UUID; slug: string; name: string }[];
  readonly properties: readonly { id: UUID; tenantId: UUID; code: string; name: string }[];
  readonly propertySettings: readonly (PropertySettingsValue & {
    id: UUID;
    tenantId: UUID;
    propertyId: UUID;
  })[];
  readonly departments: readonly { id: UUID; tenantId: UUID; propertyId: UUID; code: string; name: string }[];
  readonly users: readonly { id: UUID; tenantId: UUID; email: string; fullName: string; mfaEnabled: boolean }[];
  readonly memberships: readonly {
    id: UUID;
    tenantId: UUID;
    userId: UUID;
    propertyId: UUID;
    roleCode: keyof typeof ROLE_TEMPLATES;
    departmentId: UUID | null;
  }[];
  readonly shiftDevices: readonly { id: UUID; tenantId: UUID; propertyId: UUID; deviceName: string }[];
}

/**
 * Faz 2 kabul kriteri: 2 kiracı, 3 otel seed verisi.
 * Aynı kullanıcı farklı otellerde farklı rol alabilir (ör. Ayşe Demir: A1'de Otel Müdürü, A2'de Muhasebe).
 */
export const PHASE2_SEED: SeedDataset = {
  tenants: [
    { id: "10000000-0000-4000-8000-000000000001", slug: "anadolu-otelleri", name: "Anadolu Otelleri A.Ş." },
    { id: "20000000-0000-4000-8000-000000000002", slug: "ege-resort-grup", name: "Ege Resort Grubu" }
  ],
  properties: [
    {
      id: "11000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      code: "IST-BOSPHORUS",
      name: "Anadolu Bosphorus Otel"
    },
    {
      id: "11000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      code: "ANK-CANKAYA",
      name: "Anadolu Çankaya Otel"
    },
    {
      id: "21000000-0000-4000-8000-000000000001",
      tenantId: "20000000-0000-4000-8000-000000000002",
      code: "IZM-CESME",
      name: "Ege Çeşme Resort"
    }
  ],
  propertySettings: [
    {
      id: "12000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      timeZone: "Europe/Istanbul",
      currency: "TRY",
      defaultLocale: "tr",
      taxRateBps: 1000,
      roundingMode: "HALF_UP",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      businessDayCutoffHour: 4,
      effectiveFrom: new Date("2026-01-01T00:00:00Z")
    },
    {
      id: "12000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000002",
      timeZone: "Europe/Istanbul",
      currency: "TRY",
      defaultLocale: "tr",
      taxRateBps: 1000,
      roundingMode: "HALF_UP",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      businessDayCutoffHour: 4,
      effectiveFrom: new Date("2026-01-01T00:00:00Z")
    },
    {
      id: "22000000-0000-4000-8000-000000000001",
      tenantId: "20000000-0000-4000-8000-000000000002",
      propertyId: "21000000-0000-4000-8000-000000000001",
      timeZone: "Europe/Istanbul",
      currency: "EUR",
      defaultLocale: "en",
      taxRateBps: 1000,
      roundingMode: "HALF_EVEN",
      checkInTime: "15:00",
      checkOutTime: "11:00",
      businessDayCutoffHour: 5,
      effectiveFrom: new Date("2026-01-01T00:00:00Z")
    }
  ],
  departments: [
    {
      id: "13000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "FO",
      name: "Ön Büro"
    },
    {
      id: "13000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "HK",
      name: "Kat Hizmetleri"
    },
    {
      id: "23000000-0000-4000-8000-000000000001",
      tenantId: "20000000-0000-4000-8000-000000000002",
      propertyId: "21000000-0000-4000-8000-000000000001",
      code: "FO",
      name: "Front Office"
    }
  ],
  users: [
    {
      id: "14000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      email: "ayse.demir@anadolu.test",
      fullName: "Ayşe Demir",
      mfaEnabled: true
    },
    {
      id: "14000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      email: "mehmet.kaya@anadolu.test",
      fullName: "Mehmet Kaya",
      mfaEnabled: false
    },
    {
      id: "24000000-0000-4000-8000-000000000001",
      tenantId: "20000000-0000-4000-8000-000000000002",
      email: "zeynep.yilmaz@egeresort.test",
      fullName: "Zeynep Yılmaz",
      mfaEnabled: true
    }
  ],
  memberships: [
    {
      id: "15000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      userId: "14000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roleCode: "PROPERTY_MANAGER",
      departmentId: null
    },
    {
      id: "15000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      userId: "14000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000002",
      roleCode: "ACCOUNTANT",
      departmentId: null
    },
    {
      id: "15000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      userId: "14000000-0000-4000-8000-000000000002",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roleCode: "FRONT_DESK",
      departmentId: "13000000-0000-4000-8000-000000000001"
    },
    {
      id: "25000000-0000-4000-8000-000000000001",
      tenantId: "20000000-0000-4000-8000-000000000002",
      userId: "24000000-0000-4000-8000-000000000001",
      propertyId: "21000000-0000-4000-8000-000000000001",
      roleCode: "TENANT_ADMIN",
      departmentId: null
    }
  ],
  shiftDevices: [
    {
      id: "16000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      deviceName: "Resepsiyon Terminal-1"
    }
  ]
};

export interface DemoSearchRecord {
  readonly id: string;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly kind: "guest" | "room" | "reservation" | "page";
  readonly title: string;
  readonly subtitle: string;
  readonly href: string;
}

export interface DemoReservationRow {
  readonly id: string;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly guestName: string;
  readonly roomNumber: string;
  readonly checkInDate: `${number}-${number}-${number}`;
  readonly nights: number;
  readonly balanceMinor: number;
  readonly currency: "TRY" | "EUR";
  readonly status: "CHECKED_IN" | "ARRIVING" | "VIP" | "BALANCE_DUE";
}

/**
 * Faz 3 UI Kit ve Komut Paleti için kiracı/tesis izolasyonlu demo verisi.
 */
export const PHASE3_DEMO_DATA = {
  activeBusinessDate: "2026-12-27" as const,
  searchRecords: [
    {
      id: "pg-home",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "page",
      title: "Ana Sayfa (Rol Bazlı Yerleşim)",
      subtitle: "Resepsiyon, Mutfak, Muhasebe, Yönetici görünümleri",
      href: "/"
    },
    {
      id: "pg-uikit",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "page",
      title: "UI Kit Vitrini (/ui-kit)",
      subtitle: "Tasarım tokenları, bileşenler ve grafikler",
      href: "/ui-kit"
    },
    {
      id: "pg-sessions",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "page",
      title: "Aktif Oturumlar (/sessions)",
      subtitle: "Oturum yönetimi ve uzaktan sonlandırma",
      href: "/sessions"
    },
    {
      id: "rm-304",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "room",
      title: "Oda 304 — Deluxe Deniz",
      subtitle: "Temiz / Dolu • Kat 3",
      href: "/ui-kit?focus=room-304"
    },
    {
      id: "rm-208",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "room",
      title: "Oda 208 — Superior",
      subtitle: "Kirli / Çıkış Bekliyor • Kat 2",
      href: "/ui-kit?focus=room-208"
    },
    {
      id: "gs-1",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "guest",
      title: "Selin Aksoy",
      subtitle: "VIP Misafir • Bosphorus Suite",
      href: "/ui-kit?focus=guest-selin"
    },
    {
      id: "res-1042",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "reservation",
      title: "RES-2026-1042 • Caner Yıldız",
      subtitle: "Giriş: 27 Ara 2026 • 3 Gece • Oda 304",
      href: "/ui-kit?focus=res-1042"
    }
  ] satisfies readonly DemoSearchRecord[],
  reservations: [
    {
      id: "r1",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "RES-2026-1042",
      guestName: "Caner Yıldız",
      roomNumber: "304",
      checkInDate: "2026-12-27",
      nights: 3,
      balanceMinor: 425000,
      currency: "TRY",
      status: "CHECKED_IN"
    },
    {
      id: "r2",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "RES-2026-1043",
      guestName: "Selin Aksoy",
      roomNumber: "401",
      checkInDate: "2026-12-27",
      nights: 4,
      balanceMinor: 0,
      currency: "TRY",
      status: "VIP"
    },
    {
      id: "r3",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "RES-2026-1044",
      guestName: "Emre Demirtaş",
      roomNumber: "208",
      checkInDate: "2026-12-27",
      nights: 2,
      balanceMinor: 185000,
      currency: "TRY",
      status: "BALANCE_DUE"
    },
    {
      id: "r4",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "RES-2026-1045",
      guestName: "Deniz Korkmaz",
      roomNumber: "112",
      checkInDate: "2026-12-27",
      nights: 1,
      balanceMinor: 310000,
      currency: "TRY",
      status: "ARRIVING"
    }
  ] satisfies readonly DemoReservationRow[]
};

/**
 * Faz 4 Modül 9 (Yönetim) demo verisi.
 */
export const PHASE4_DEMO_DATA = {
  users: [
    {
      userId: "14000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      email: "admin@anadoluhotels.example",
      fullName: "Ayşe Yılmaz",
      isActive: true,
      mfaEnabled: true,
      propertyId: "11000000-0000-4000-8000-000000000001",
      propertyName: "Anadolu İstanbul Bosphorus",
      roleCode: "TENANT_ADMIN",
      departmentCode: null,
      invitedAt: new Date("2026-12-01T08:00:00Z")
    },
    {
      userId: "14000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      email: "resepsiyon@anadoluhotels.example",
      fullName: "Mehmet Kaya",
      isActive: true,
      mfaEnabled: false,
      propertyId: "11000000-0000-4000-8000-000000000001",
      propertyName: "Anadolu İstanbul Bosphorus",
      roleCode: "FRONT_DESK",
      departmentCode: "FO",
      invitedAt: new Date("2026-12-05T09:30:00Z")
    },
    {
      userId: "14000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      email: "muhasebe@anadoluhotels.example",
      fullName: "Zeynep Demir",
      isActive: true,
      mfaEnabled: true,
      propertyId: "11000000-0000-4000-8000-000000000001",
      propertyName: "Anadolu İstanbul Bosphorus",
      roleCode: "ACCOUNTANT",
      departmentCode: "FIN",
      invitedAt: new Date("2026-12-10T10:00:00Z")
    }
  ] satisfies readonly UserMembershipSummary[],
  approvals: [
    {
      id: "41000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      type: "PRICE_CHANGE",
      status: "PENDING",
      title: "Yılbaşı Deluxe Deniz Fiyat Güncellemesi",
      description: "31 Aralık gecesi baz fiyat 6.500 TRY -> 8.200 TRY artırımı.",
      resourceType: "rate_plan",
      resourceId: "RP-DLX-20261231",
      requesterUserId: "14000000-0000-4000-8000-000000000002",
      requesterName: "Mehmet Kaya",
      approverUserId: null,
      approverName: null,
      amountMinor: 820000,
      currency: "TRY",
      payload: { oldRateMinor: 650000, newRateMinor: 820000 },
      decisionReason: null,
      expiresAt: new Date("2026-12-28T18:00:00Z"),
      decidedAt: null,
      appliedAt: null,
      createdAt: new Date("2026-12-27T10:15:00Z"),
      version: 1
    },
    {
      id: "41000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      type: "FOLIO_OVERRIDE",
      status: "PENDING",
      title: "Oda 304 Minibar İndirim Düzeltmesi",
      description: "VIP misafir şikayeti nedeniyle 450 TRY minibar bedelinin düşülmesi.",
      resourceType: "folio_charge",
      resourceId: "FC-304-991",
      requesterUserId: "14000000-0000-4000-8000-000000000002",
      requesterName: "Mehmet Kaya",
      approverUserId: null,
      approverName: null,
      amountMinor: 45000,
      currency: "TRY",
      payload: { folioId: "FOL-304", adjustmentMinor: -45000 },
      decisionReason: null,
      expiresAt: new Date("2026-12-28T12:00:00Z"),
      decidedAt: null,
      appliedAt: null,
      createdAt: new Date("2026-12-27T11:20:00Z"),
      version: 1
    },
    {
      id: "41000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      type: "REFUND",
      status: "APPROVED",
      title: "Erken Çıkış İadesi — RES-2026-1039",
      description: "1 gecelik konaklama bedeli sanal POS iadesi.",
      resourceType: "payment_refund",
      resourceId: "PAY-1039",
      requesterUserId: "14000000-0000-4000-8000-000000000002",
      requesterName: "Mehmet Kaya",
      approverUserId: "14000000-0000-4000-8000-000000000003",
      approverName: "Zeynep Demir",
      amountMinor: 320000,
      currency: "TRY",
      payload: { paymentToken: "tok_9912", nights: 1 },
      decisionReason: "Misafir sağlık gerekçesiyle erken ayrıldı, onaylandı.",
      expiresAt: new Date("2026-12-28T14:00:00Z"),
      decidedAt: new Date("2026-12-27T12:05:00Z"),
      appliedAt: null,
      createdAt: new Date("2026-12-27T09:40:00Z"),
      version: 2
    },
    {
      id: "41000000-0000-4000-8000-000000000004",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      type: "INVENTORY_VARIANCE",
      status: "PENDING",
      title: "Ana Mutfak Sayım Farkı (Kırmızı Et -3.2 kg)",
      description: "Aralık sonu depo sayımında %2.4 fire farkı düzeltme onayı.",
      resourceType: "stock_count",
      resourceId: "SC-2026-12-M1",
      requesterUserId: "14000000-0000-4000-8000-000000000003",
      requesterName: "Zeynep Demir",
      approverUserId: null,
      approverName: null,
      amountMinor: 288000,
      currency: "TRY",
      payload: { warehouse: "ANA_MUTFAK", varianceKg: -3.2 },
      decisionReason: null,
      expiresAt: new Date("2026-12-29T09:00:00Z"),
      decidedAt: null,
      appliedAt: null,
      createdAt: new Date("2026-12-27T13:00:00Z"),
      version: 1
    },
    {
      id: "41000000-0000-4000-8000-000000000005",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      type: "PAYMENT",
      status: "EXPIRED",
      title: "Tedarikçi Havale Onayı — Gıda A.Ş.",
      description: "Fatura #FAT-8821 ödemesi (süre aşımına uğradı).",
      resourceType: "supplier_payment",
      resourceId: "FAT-8821",
      requesterUserId: "14000000-0000-4000-8000-000000000003",
      requesterName: "Zeynep Demir",
      approverUserId: null,
      approverName: null,
      amountMinor: 1450000,
      currency: "TRY",
      payload: { supplierCode: "CAR-GIDA-01" },
      decisionReason: null,
      expiresAt: new Date("2026-12-26T17:00:00Z"),
      decidedAt: null,
      appliedAt: null,
      createdAt: new Date("2026-12-25T10:00:00Z"),
      version: 2
    }
  ] satisfies readonly ApprovalRequest[],
  notifications: [
    {
      id: "42000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      recipientUserId: "14000000-0000-4000-8000-000000000001",
      channel: "BOTH",
      priority: "URGENT",
      title: "Bekleyen Folio Override Onayı",
      body: "Mehmet Kaya, Oda 304 için 450,00 TL tutarında folio düzeltme onayı bekliyor.",
      category: "APPROVAL",
      isRead: false,
      emailStatus: "SENT",
      actionUrl: "/admin?tab=approvals",
      createdAt: new Date("2026-12-27T11:21:00Z"),
      readAt: null
    },
    {
      id: "42000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      recipientUserId: "14000000-0000-4000-8000-000000000001",
      channel: "EMAIL",
      priority: "HIGH",
      title: "Süre Aşımına Uğrayan Ödeme Onayı",
      body: "FAT-8821 tedarikçi ödeme talebi zaman aşımına uğradı.",
      category: "FINANCE",
      isRead: false,
      emailStatus: "SENT",
      actionUrl: "/admin?tab=approvals",
      createdAt: new Date("2026-12-27T08:00:00Z"),
      readAt: null
    },
    {
      id: "42000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      recipientUserId: "14000000-0000-4000-8000-000000000001",
      channel: "IN_APP",
      priority: "NORMAL",
      title: "Yeni Kullanıcı Daveti Kabul Edildi",
      body: "Zeynep Demir (Muhasebe Uzmanı) TOTP MFA kurulumunu tamamladı.",
      category: "SECURITY",
      isRead: true,
      emailStatus: "NOT_REQUIRED",
      actionUrl: "/admin?tab=users",
      createdAt: new Date("2026-12-26T16:30:00Z"),
      readAt: new Date("2026-12-26T17:00:00Z")
    }
  ] satisfies readonly NotificationItem[],
  propertyConfigs: [
    {
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      propertyCode: "IST-BOS",
      propertyName: "Anadolu İstanbul Bosphorus",
      roomTypes: [
        { code: "STD", name: "Standart Oda", baseCapacity: 2, maxCapacity: 2, baseRateMinor: 380000, currency: "TRY" },
        { code: "SUP", name: "Superior Şehir", baseCapacity: 2, maxCapacity: 3, baseRateMinor: 490000, currency: "TRY" },
        { code: "DLX", name: "Deluxe Deniz", baseCapacity: 2, maxCapacity: 3, baseRateMinor: 650000, currency: "TRY" },
        { code: "STE", name: "Bosphorus Suite", baseCapacity: 2, maxCapacity: 4, baseRateMinor: 1150000, currency: "TRY" }
      ],
      rooms: [
        { roomNumber: "101", roomTypeCode: "STD", floor: 1, status: "CLEAN" },
        { roomNumber: "208", roomTypeCode: "SUP", floor: 2, status: "DIRTY" },
        { roomNumber: "304", roomTypeCode: "DLX", floor: 3, status: "CLEAN" },
        { roomNumber: "401", roomTypeCode: "STE", floor: 4, status: "CLEAN" }
      ],
      departments: [
        { code: "FO", name: "Ön Büro" },
        { code: "HK", name: "Kat Hizmetleri" },
        { code: "FB", name: "Yiyecek & İçecek" },
        { code: "FIN", name: "Muhasebe" }
      ],
      taxes: [
        { code: "KDV_KONAKLAMA", name: "Konaklama KDV (%10)", rateBps: 1000, effectiveFrom: "2026-01-01" },
        { code: "KONAKLAMA_VERGISI", name: "Konaklama Vergisi (%2)", rateBps: 200, effectiveFrom: "2026-01-01" }
      ],
      policies: {
        checkInTime: "14:00",
        checkOutTime: "12:00",
        freeCancellationHours: 24,
        noShowPenaltyPercent: 100,
        roundingMode: "HALF_UP",
        timeZone: "Europe/Istanbul",
        currency: "TRY"
      }
    },
    {
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000002",
      propertyCode: "ANT-LAR",
      propertyName: "Anadolu Antalya Lara Resort",
      roomTypes: [
        { code: "STD", name: "Standart Bahçe", baseCapacity: 2, maxCapacity: 3, baseRateMinor: 420000, currency: "TRY" },
        { code: "FAM", name: "Aile Süiti", baseCapacity: 4, maxCapacity: 5, baseRateMinor: 840000, currency: "TRY" }
      ],
      rooms: [
        { roomNumber: "1001", roomTypeCode: "STD", floor: 1, status: "CLEAN" },
        { roomNumber: "1002", roomTypeCode: "FAM", floor: 1, status: "CLEAN" }
      ],
      departments: [
        { code: "FO", name: "Ön Büro" },
        { code: "FB", name: "Yiyecek & İçecek" }
      ],
      taxes: [
        { code: "KDV_KONAKLAMA", name: "Konaklama KDV (%10)", rateBps: 1000, effectiveFrom: "2026-01-01" }
      ],
      policies: {
        checkInTime: "15:00",
        checkOutTime: "11:00",
        freeCancellationHours: 48,
        noShowPenaltyPercent: 100,
        roundingMode: "HALF_UP",
        timeZone: "Europe/Istanbul",
        currency: "TRY"
      }
    }
  ] satisfies readonly PropertyWizardConfig[],
  sampleCsv: {
    ROOM: "roomNumber,roomTypeCode,floor,status\n102,STD,1,CLEAN\n103,STD,1,DIRTY\n209,SUP,2,CLEAN",
    PRODUCT: "sku,name,category,unitPriceMinor\nFB-001,Türk Kahvesi,İçecek,14000\nFB-002,Serpme Kahvaltı,Restoran,85000",
    ACCOUNT: "accountCode,name,taxNumber,creditLimitMinor\nCAR-101,Turizm Acentesi A.Ş.,1234567890,50000000\nCAR-102,Gıda Tedarik Ltd.,9876543210,15000000"
  },
  platformSubscriptions: [
    {
      tenantId: "10000000-0000-4000-8000-000000000001",
      tenantName: "Anadolu Otelcilik A.Ş.",
      tenantSlug: "anadolu-hotels",
      plan: "ENTERPRISE",
      isActive: true,
      enabledModules: ["pms", "pos", "fb", "finance", "rms", "channels", "energy", "dashboard", "admin"],
      usage: {
        propertiesCount: 2,
        roomsCount: 180,
        activeUsersCount: 42,
        monthlyReservations: 1420
      },
      updatedAt: new Date("2026-12-27T09:00:00Z"),
      version: 3
    },
    {
      tenantId: "20000000-0000-4000-8000-000000000002",
      tenantName: "Ege Butik Otelleri",
      tenantSlug: "ege-boutique",
      plan: "PRO",
      isActive: true,
      enabledModules: ["pms", "pos", "finance", "dashboard", "admin"],
      usage: {
        propertiesCount: 1,
        roomsCount: 34,
        activeUsersCount: 12,
        monthlyReservations: 310
      },
      updatedAt: new Date("2026-12-26T15:00:00Z"),
      version: 1
    }
  ] satisfies readonly TenantSubscription[]
};
