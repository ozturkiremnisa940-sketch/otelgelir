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
import type {
  GroupBlock,
  GuestProfile,
  PmsPhysicalRoom,
  PmsRoomType,
  RatePlan,
  Reservation,
  ReservationChangeHistoryEntry
} from "@/domain/pms/types";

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

/**
 * Faz 5 Modül 1A (PMS Oda Envanteri ve Rezervasyon) demo & test verisi.
 */
export const PHASE5_DEMO_DATA = {
  businessDate: "2026-12-27" as const,
  roomTypes: [
    {
      id: "61000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "STD",
      name: "Standart Oda",
      baseCapacity: 2,
      maxCapacity: 3,
      baseRateMinor: 380000,
      currency: "TRY",
      features: ["WIFI", "KLIMA", "KASA"],
      defaultOverbookingLimit: 1,
      version: 1
    },
    {
      id: "61000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "DLX",
      name: "Deluxe Deniz",
      baseCapacity: 2,
      maxCapacity: 3,
      baseRateMinor: 550000,
      currency: "TRY",
      features: ["WIFI", "KLIMA", "DENIZ_MANZARA", "BALKON"],
      defaultOverbookingLimit: 0,
      version: 1
    },
    {
      id: "61000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "SUI",
      name: "Boğaz Süit",
      baseCapacity: 2,
      maxCapacity: 4,
      baseRateMinor: 920000,
      currency: "TRY",
      features: ["WIFI", "KLIMA", "DENIZ_MANZARA", "JAKUZI", "TERAS"],
      defaultOverbookingLimit: 0,
      version: 1
    }
  ] satisfies readonly PmsRoomType[],
  rooms: [
    {
      id: "62000000-0000-4000-8000-000000000101",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomNumber: "101",
      roomTypeCode: "STD",
      floor: 1,
      zone: "KUZEY",
      features: ["WIFI", "KLIMA", "KASA"],
      status: "CLEAN",
      version: 1
    },
    {
      id: "62000000-0000-4000-8000-000000000102",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomNumber: "102",
      roomTypeCode: "STD",
      floor: 1,
      zone: "KUZEY",
      features: ["WIFI", "KLIMA", "KASA"],
      status: "INSPECTED",
      version: 1
    },
    {
      id: "62000000-0000-4000-8000-000000000103",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomNumber: "103",
      roomTypeCode: "STD",
      floor: 1,
      zone: "GUNEY",
      features: ["WIFI", "KLIMA"],
      status: "OOO",
      version: 1
    },
    {
      id: "62000000-0000-4000-8000-000000000201",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomNumber: "201",
      roomTypeCode: "DLX",
      floor: 2,
      zone: "BOGAZ",
      features: ["WIFI", "KLIMA", "DENIZ_MANZARA", "BALKON"],
      status: "CLEAN",
      version: 1
    },
    {
      id: "62000000-0000-4000-8000-000000000202",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomNumber: "202",
      roomTypeCode: "DLX",
      floor: 2,
      zone: "BOGAZ",
      features: ["WIFI", "KLIMA", "DENIZ_MANZARA", "BALKON"],
      status: "DIRTY",
      version: 1
    },
    {
      id: "62000000-0000-4000-8000-000000000301",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomNumber: "301",
      roomTypeCode: "SUI",
      floor: 3,
      zone: "BOGAZ",
      features: ["WIFI", "KLIMA", "DENIZ_MANZARA", "JAKUZI", "TERAS"],
      status: "INSPECTED",
      version: 1
    }
  ] satisfies readonly PmsPhysicalRoom[],
  ratePlans: [
    {
      id: "63000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "BAR",
      name: "Esnek Günlük Fiyat (BAR)",
      baseRateMinor: 420000,
      currency: "TRY",
      depositRequiredBps: 2000,
      taxRateBps: 1000,
      cancellationPolicy: {
        freeCancelUntilHoursBeforeCheckIn: 24,
        penaltyType: "FIRST_NIGHT",
        penaltyValue: 10000,
        noShowPenaltyBps: 10000
      },
      isActive: true
    },
    {
      id: "63000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "NONREF",
      name: "İadesiz Ön Ödemeli",
      baseRateMinor: 360000,
      currency: "TRY",
      depositRequiredBps: 10000,
      taxRateBps: 1000,
      cancellationPolicy: {
        freeCancelUntilHoursBeforeCheckIn: 9999,
        penaltyType: "PERCENTAGE",
        penaltyValue: 10000,
        noShowPenaltyBps: 10000
      },
      isActive: true
    }
  ] satisfies readonly RatePlan[],
  guests: [
    {
      id: "64000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      fullName: "Emre Karahan",
      email: "emre.karahan@example.com",
      phone: "+905321112233",
      nationality: "TR",
      idNumberMasked: "123*****890",
      vipLevel: "GOLD",
      kvkkConsentGiven: true,
      kvkkConsentAt: new Date("2026-11-15T10:00:00Z"),
      kvkkConsentVersion: "KVKK-v2.1",
      mergedIntoGuestId: null,
      stayHistory: [
        {
          reservationId: "65000000-0000-4000-8000-000000000001",
          confirmationCode: "RES-2026-5001",
          propertyId: "11000000-0000-4000-8000-000000000001",
          checkInDate: "2026-12-27",
          checkOutDate: "2026-12-30",
          roomTypeCode: "DLX",
          totalAmountMinor: 1386000,
          currency: "TRY",
          status: "CONFIRMED"
        }
      ],
      notes: "Yüksek kat tercih eder.",
      version: 1,
      createdAt: new Date("2026-11-15T10:00:00Z"),
      updatedAt: new Date("2026-12-20T14:00:00Z")
    },
    {
      id: "64000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      fullName: "Selin Aksoy",
      email: "selin.aksoy@example.com",
      phone: "+905334445566",
      nationality: "TR",
      idNumberMasked: "456*****112",
      vipLevel: "NONE",
      kvkkConsentGiven: true,
      kvkkConsentAt: new Date("2026-12-25T11:00:00Z"),
      kvkkConsentVersion: "KVKK-v2.1",
      mergedIntoGuestId: null,
      stayHistory: [
        {
          reservationId: "65000000-0000-4000-8000-000000000002",
          confirmationCode: "RES-2026-5002",
          propertyId: "11000000-0000-4000-8000-000000000001",
          checkInDate: "2026-12-26",
          checkOutDate: "2026-12-28",
          roomTypeCode: "STD",
          totalAmountMinor: 924000,
          currency: "TRY",
          status: "CHECKED_IN"
        }
      ],
      notes: null,
      version: 1,
      createdAt: new Date("2026-12-25T11:00:00Z"),
      updatedAt: new Date("2026-12-26T15:00:00Z")
    },
    {
      id: "64000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      fullName: "Emre Karahan (Mükerrer)",
      email: "e.karahan@example.com",
      phone: "+905321112233",
      nationality: "TR",
      idNumberMasked: "123*****890",
      vipLevel: "NONE",
      kvkkConsentGiven: true,
      kvkkConsentAt: new Date("2026-12-01T09:00:00Z"),
      kvkkConsentVersion: "KVKK-v2.1",
      mergedIntoGuestId: null,
      stayHistory: [
        {
          reservationId: "65000000-0000-4000-8000-000000000003",
          confirmationCode: "RES-2026-4990",
          propertyId: "11000000-0000-4000-8000-000000000001",
          checkInDate: "2026-12-25",
          checkOutDate: "2026-12-27",
          roomTypeCode: "SUI",
          totalAmountMinor: 2024000,
          currency: "TRY",
          status: "CHECKED_IN"
        }
      ],
      notes: "OTA kanalından gelen ikinci profil.",
      version: 1,
      createdAt: new Date("2026-12-01T09:00:00Z"),
      updatedAt: new Date("2026-12-01T09:00:00Z")
    }
  ] satisfies readonly GuestProfile[],
  groupBlocks: [
    {
      id: "66000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      groupName: "Kış Teknoloji Zirvesi 2026",
      contactName: "Deniz Arslan",
      contactEmail: "deniz@techsummit.example",
      segment: "GROUP",
      checkInDate: "2026-12-28",
      checkOutDate: "2026-12-31",
      allocations: [
        { roomTypeCode: "STD", blockedCount: 2, pickedUpCount: 0 },
        { roomTypeCode: "DLX", blockedCount: 1, pickedUpCount: 0 }
      ],
      status: "DEFINITE",
      version: 1,
      createdAt: new Date("2026-12-15T10:00:00Z")
    }
  ] satisfies readonly GroupBlock[],
  reservations: [
    {
      id: "65000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      confirmationCode: "RES-2026-5001",
      status: "CONFIRMED",
      channel: "DIRECT",
      segment: "VIP",
      roomTypeCode: "DLX",
      assignedRoomId: "62000000-0000-4000-8000-000000000201",
      assignedRoomNumber: "201",
      guestId: "64000000-0000-4000-8000-000000000001",
      guestName: "Emre Karahan",
      groupBlockId: null,
      checkInDate: "2026-12-27",
      checkOutDate: "2026-12-30",
      nights: 3,
      adults: 2,
      children: 0,
      ratePlanCode: "BAR",
      nightlyRates: [
        { businessDate: "2026-12-27", ratePlanCode: "BAR", baseRateMinor: 420000, taxMinor: 42000, totalMinor: 462000, currency: "TRY" },
        { businessDate: "2026-12-28", ratePlanCode: "BAR", baseRateMinor: 420000, taxMinor: 42000, totalMinor: 462000, currency: "TRY" },
        { businessDate: "2026-12-29", ratePlanCode: "BAR", baseRateMinor: 420000, taxMinor: 42000, totalMinor: 462000, currency: "TRY" }
      ],
      totalAmountMinor: 1386000,
      currency: "TRY",
      deposit: {
        requiredMinor: 277200,
        paidMinor: 277200,
        currency: "TRY",
        status: "PAID",
        paidAt: new Date("2026-12-20T14:00:00Z")
      },
      cancellationPolicy: {
        freeCancelUntilHoursBeforeCheckIn: 24,
        penaltyType: "FIRST_NIGHT",
        penaltyValue: 10000,
        noShowPenaltyBps: 10000
      },
      penaltyAppliedMinor: 0,
      optionExpiresAt: null,
      notes: "Havalimanı transferi talep edildi.",
      version: 1,
      createdAt: new Date("2026-12-20T14:00:00Z"),
      updatedAt: new Date("2026-12-20T14:00:00Z")
    },
    {
      id: "65000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      confirmationCode: "RES-2026-5002",
      status: "CHECKED_IN",
      channel: "BOOKING_COM",
      segment: "LEISURE",
      roomTypeCode: "STD",
      assignedRoomId: "62000000-0000-4000-8000-000000000101",
      assignedRoomNumber: "101",
      guestId: "64000000-0000-4000-8000-000000000002",
      guestName: "Selin Aksoy",
      groupBlockId: null,
      checkInDate: "2026-12-26",
      checkOutDate: "2026-12-28",
      nights: 2,
      adults: 2,
      children: 0,
      ratePlanCode: "BAR",
      nightlyRates: [
        { businessDate: "2026-12-26", ratePlanCode: "BAR", baseRateMinor: 420000, taxMinor: 42000, totalMinor: 462000, currency: "TRY" },
        { businessDate: "2026-12-27", ratePlanCode: "BAR", baseRateMinor: 420000, taxMinor: 42000, totalMinor: 462000, currency: "TRY" }
      ],
      totalAmountMinor: 924000,
      currency: "TRY",
      deposit: {
        requiredMinor: 184800,
        paidMinor: 184800,
        currency: "TRY",
        status: "PAID",
        paidAt: new Date("2026-12-25T11:00:00Z")
      },
      cancellationPolicy: {
        freeCancelUntilHoursBeforeCheckIn: 24,
        penaltyType: "FIRST_NIGHT",
        penaltyValue: 10000,
        noShowPenaltyBps: 10000
      },
      penaltyAppliedMinor: 0,
      optionExpiresAt: null,
      notes: null,
      version: 1,
      createdAt: new Date("2026-12-25T11:00:00Z"),
      updatedAt: new Date("2026-12-26T15:00:00Z")
    },
    {
      id: "65000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      confirmationCode: "RES-2026-4990",
      status: "CHECKED_IN",
      channel: "CORPORATE",
      segment: "CORPORATE",
      roomTypeCode: "SUI",
      assignedRoomId: "62000000-0000-4000-8000-000000000301",
      assignedRoomNumber: "301",
      guestId: "64000000-0000-4000-8000-000000000003",
      guestName: "Emre Karahan (Mükerrer)",
      groupBlockId: null,
      checkInDate: "2026-12-25",
      checkOutDate: "2026-12-27",
      nights: 2,
      adults: 1,
      children: 0,
      ratePlanCode: "NONREF",
      nightlyRates: [
        { businessDate: "2026-12-25", ratePlanCode: "NONREF", baseRateMinor: 360000, taxMinor: 36000, totalMinor: 396000, currency: "TRY" },
        { businessDate: "2026-12-26", ratePlanCode: "NONREF", baseRateMinor: 360000, taxMinor: 36000, totalMinor: 396000, currency: "TRY" }
      ],
      totalAmountMinor: 792000,
      currency: "TRY",
      deposit: {
        requiredMinor: 792000,
        paidMinor: 792000,
        currency: "TRY",
        status: "PAID",
        paidAt: new Date("2026-12-20T09:00:00Z")
      },
      cancellationPolicy: {
        freeCancelUntilHoursBeforeCheckIn: 9999,
        penaltyType: "PERCENTAGE",
        penaltyValue: 10000,
        noShowPenaltyBps: 10000
      },
      penaltyAppliedMinor: 0,
      optionExpiresAt: null,
      notes: "Bugün çıkış yapacak.",
      version: 1,
      createdAt: new Date("2026-12-20T09:00:00Z"),
      updatedAt: new Date("2026-12-25T14:00:00Z")
    }
  ] satisfies readonly Reservation[],
  changeHistory: [
    {
      id: "67000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      reservationId: "65000000-0000-4000-8000-000000000001",
      changeType: "CREATED",
      changedAt: new Date("2026-12-27T08:15:00Z"),
      businessDate: "2026-12-27",
      previousStatus: null,
      newStatus: "CONFIRMED",
      previousNights: 0,
      newNights: 3,
      previousAmountMinor: 0,
      newAmountMinor: 1386000,
      nightsDelta: 3,
      amountDeltaMinor: 1386000,
      actorUserId: "14000000-0000-4000-8000-000000000002",
      reason: null
    }
  ] satisfies readonly ReservationChangeHistoryEntry[]
};

export const PHASE6_DEMO_DATA = {
  housekeepingTasks: [
    {
      id: "71000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomId: "62000000-0000-4000-8000-000000000102",
      roomNumber: "102",
      floor: 1,
      zone: "NORTH",
      taskType: "CHECKOUT_CLEAN" as const,
      priority: "HIGH" as const,
      status: "PENDING" as const,
      assignedToUserId: "14000000-0000-4000-8000-000000000003",
      assignedToName: "Elif Yılmaz",
      notes: "Check-out sonrası standart temizlik",
      photoAttachments: [],
      createdAt: new Date("2026-12-27T09:00:00Z"),
      completedAt: null,
      inspectedBy: null,
      version: 1
    }
  ],
  maintenanceWorkOrders: [
    {
      id: "72000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomId: "62000000-0000-4000-8000-000000000201",
      roomNumber: "201",
      title: "Banyo bataryası sızıntısı",
      description: "Contanın değiştirilmesi gerekiyor",
      category: "PLUMBING" as const,
      priority: "NORMAL" as const,
      status: "OPEN" as const,
      blocksRoomAsOoo: false,
      photoUrls: [],
      reportedBy: "14000000-0000-4000-8000-000000000003",
      assignedTo: "Teknik Ekip",
      createdAt: new Date("2026-12-27T09:30:00Z"),
      resolvedAt: null,
      version: 1
    }
  ],
  lostAndFound: [
    {
      id: "73000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      roomId: "62000000-0000-4000-8000-000000000101",
      roomNumber: "101",
      foundLocation: "Oda 101 Komodin",
      itemName: "USB-C Şarj Kablosu",
      description: "Beyaz örgülü 1m kablo",
      category: "ELECTRONICS",
      status: "FOUND" as const,
      foundBy: "14000000-0000-4000-8000-000000000003",
      foundAt: new Date("2026-12-27T10:00:00Z"),
      claimedByGuestName: null,
      claimedAt: null,
      notes: null,
      version: 1
    }
  ]
};

export const PHASE7_DEMO_DATA = {
  outlets: [
    {
      id: "81000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "REST",
      name: "Ana Restoran",
      outletType: "RESTAURANT" as const,
      defaultTaxGroupCode: "KDV_10",
      isActive: true
    },
    {
      id: "81000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "LOBBY_BAR",
      name: "Lobi Bar",
      outletType: "BAR" as const,
      defaultTaxGroupCode: "KDV_20",
      isActive: true
    },
    {
      id: "81000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "MINIBAR",
      name: "Oda Minibar",
      outletType: "MINIBAR" as const,
      defaultTaxGroupCode: "KDV_10",
      isActive: true
    },
    {
      id: "81000000-0000-4000-8000-000000000004",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "SPA",
      name: "Spa & Wellness",
      outletType: "SPA" as const,
      defaultTaxGroupCode: "KDV_20",
      isActive: true
    },
    {
      id: "81000000-0000-4000-8000-000000000005",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "TRANSFER",
      name: "Havalimanı Transfer",
      outletType: "TRANSFER" as const,
      defaultTaxGroupCode: "KDV_20",
      isActive: true
    },
    {
      id: "81000000-0000-4000-8000-000000000006",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "EXTRA",
      name: "Ekstra Hizmet",
      outletType: "EXTRA_SERVICE" as const,
      defaultTaxGroupCode: "KDV_20",
      isActive: true
    }
  ],
  categories: [
    {
      id: "82000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000001",
      name: "Ana Yemekler",
      sortOrder: 1
    },
    {
      id: "82000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000002",
      name: "Sıcak & Soğuk İçecekler",
      sortOrder: 2
    },
    {
      id: "82000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000004",
      name: "Masaj & Bakım",
      sortOrder: 3
    }
  ],
  menuItems: [
    {
      id: "83000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000001",
      categoryId: "82000000-0000-4000-8000-000000000001",
      sku: "RST-001",
      name: "Izgara Levrek",
      priceMinor: 65_000,
      currency: "TRY" as const,
      taxGroupCode: "KDV_10",
      options: [
        { id: "opt-side-salad", name: "Ekstra Roka Salatası", priceDeltaMinor: 8_500, currency: "TRY" as const }
      ],
      sendToKitchen: true,
      isActive: true
    },
    {
      id: "83000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000001",
      categoryId: "82000000-0000-4000-8000-000000000001",
      sku: "RST-002",
      name: "Dana Bonfile",
      priceMinor: 92_000,
      currency: "TRY" as const,
      taxGroupCode: "KDV_10",
      options: [
        { id: "opt-pepper-sauce", name: "Tane Karabiber Sos", priceDeltaMinor: 5_000, currency: "TRY" as const }
      ],
      sendToKitchen: true,
      isActive: true
    },
    {
      id: "83000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000002",
      categoryId: "82000000-0000-4000-8000-000000000002",
      sku: "BAR-001",
      name: "Türk Kahvesi",
      priceMinor: 12_000,
      currency: "TRY" as const,
      taxGroupCode: "KDV_20",
      options: [],
      sendToKitchen: false,
      isActive: true
    },
    {
      id: "83000000-0000-4000-8000-000000000004",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000004",
      categoryId: "82000000-0000-4000-8000-000000000003",
      sku: "SPA-001",
      name: "Aromaterapi Masajı (60 dk)",
      priceMinor: 210_000,
      currency: "TRY" as const,
      taxGroupCode: "KDV_20",
      options: [],
      sendToKitchen: false,
      isActive: true
    }
  ],
  tables: [
    {
      id: "84000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000001",
      tableNumber: "M-01",
      capacity: 4,
      status: "AVAILABLE" as const,
      currentOrderId: null
    },
    {
      id: "84000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000001",
      tableNumber: "M-02",
      capacity: 2,
      status: "AVAILABLE" as const,
      currentOrderId: null
    },
    {
      id: "84000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      outletId: "81000000-0000-4000-8000-000000000002",
      tableNumber: "B-01",
      capacity: 4,
      status: "AVAILABLE" as const,
      currentOrderId: null
    }
  ]
};

export const PHASE8_DEMO_DATA = {
  warehouses: [
    {
      id: "91000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "ANA-DEPO",
      name: "Ana Gıda Deposu",
      isMain: true
    },
    {
      id: "91000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "MUTFAK-DEPO",
      name: "Mutfak Günlük Depo",
      isMain: false
    }
  ],
  stockItems: [
    {
      id: "92000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      sku: "ET-001",
      name: "Dana Bonfile",
      category: "Et & Şarküteri",
      baseUnit: "G" as const,
      displayUnit: "KG" as const,
      portionBaseQty: 200,
      minStockBaseQty: 5000,
      initialQtyBase: 10_000,
      initialValueMinor: 800_000,
      lotCode: "LOT-ET-2612",
      expiryDate: "2026-12-30"
    },
    {
      id: "92000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      sku: "YAG-001",
      name: "Sızma Zeytinyağı",
      category: "Yağ & Sos",
      baseUnit: "ML" as const,
      displayUnit: "LT" as const,
      portionBaseQty: 20,
      minStockBaseQty: 2000,
      initialQtyBase: 5_000,
      initialValueMinor: 150_000,
      lotCode: "LOT-YAG-2612",
      expiryDate: "2027-06-30"
    },
    {
      id: "92000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      sku: "SUT-001",
      name: "Tereyağı (Alternatif)",
      category: "Süt Ürünleri",
      baseUnit: "G" as const,
      displayUnit: "KG" as const,
      portionBaseQty: 20,
      minStockBaseQty: 1000,
      initialQtyBase: 3_000,
      initialValueMinor: 120_000,
      lotCode: "LOT-TER-2612",
      expiryDate: "2027-01-15"
    },
    {
      id: "92000000-0000-4000-8000-000000000004",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      sku: "SEB-001",
      name: "Taze Limon",
      category: "Sebze & Meyve",
      baseUnit: "ADET" as const,
      displayUnit: "ADET" as const,
      portionBaseQty: 1,
      minStockBaseQty: 20,
      initialQtyBase: 100,
      initialValueMinor: 5_000,
      lotCode: "LOT-LIM-2612",
      expiryDate: "2026-12-29"
    }
  ],
  suppliers: [
    {
      id: "93000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "TED-01",
      name: "Anadolu Gıda Tedarik A.Ş.",
      taxNumber: "1234567890"
    }
  ],
  menuEngineeringSample: [
    {
      posMenuItemId: "83000000-0000-4000-8000-000000000001",
      name: "Izgara Bonfile",
      unitsSold: 120,
      sellingPriceMinor: 68_000,
      unitCostMinor: 22_000
    },
    {
      posMenuItemId: "83000000-0000-4000-8000-000000000002",
      name: "Signature Negroni",
      unitsSold: 95,
      sellingPriceMinor: 42_000,
      unitCostMinor: 9_500
    },
    {
      posMenuItemId: "83000000-0000-4000-8000-000000000003",
      name: "Mevsim Salata",
      unitsSold: 110,
      sellingPriceMinor: 24_000,
      unitCostMinor: 12_000
    },
    {
      posMenuItemId: "83000000-0000-4000-8000-000000000004",
      name: "Özel Deniz Mahsulü Tabağı",
      unitsSold: 18,
      sellingPriceMinor: 95_000,
      unitCostMinor: 68_000
    }
  ]
};

export const PHASE9_DEMO_DATA = {
  accounts: [
    {
      id: "92000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "102",
      name: "Bankalar",
      accountType: "ASSET" as const,
      normalBalance: "DEBIT" as const,
      isActive: true
    },
    {
      id: "92000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "120",
      name: "Alıcılar / Misafir Carisi",
      accountType: "ASSET" as const,
      normalBalance: "DEBIT" as const,
      isActive: true
    },
    {
      id: "92000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "391",
      name: "Hesaplanan KDV",
      accountType: "LIABILITY" as const,
      normalBalance: "CREDIT" as const,
      isActive: true
    },
    {
      id: "92000000-0000-4000-8000-000000000004",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "600",
      name: "Konaklama Gelirleri",
      accountType: "REVENUE" as const,
      normalBalance: "CREDIT" as const,
      isActive: true
    },
    {
      id: "92000000-0000-4000-8000-000000000005",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "601",
      name: "F&B Satış Gelirleri",
      accountType: "REVENUE" as const,
      normalBalance: "CREDIT" as const,
      isActive: true
    },
    {
      id: "92000000-0000-4000-8000-000000000006",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "740",
      name: "F&B Maliyet ve Hizmet Giderleri",
      accountType: "EXPENSE" as const,
      normalBalance: "DEBIT" as const,
      isActive: true
    },
    {
      id: "92000000-0000-4000-8000-000000000007",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      code: "770",
      name: "Genel Yönetim Giderleri",
      accountType: "EXPENSE" as const,
      normalBalance: "DEBIT" as const,
      isActive: true
    }
  ],
  journalEntries: [
    {
      id: "93000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      entryNumber: "YEV-2026-12-00001",
      periodId: "94000000-0000-4000-8000-000000000001",
      businessDate: "2026-12-27" as const,
      description: "Oda Konaklama & F&B Günlük Satış Fişi",
      sourceType: "POS_SALE" as const,
      sourceId: "95000000-0000-4000-8000-000000000001",
      status: "POSTED" as const,
      reversedEntryId: null,
      currency: "TRY" as const,
      createdByUserId: "12000000-0000-4000-8000-000000000001",
      createdAt: new Date("2026-12-27T10:00:00Z"),
      lines: [
        {
          id: "93100000-0000-4000-8000-000000000001",
          journalEntryId: "93000000-0000-4000-8000-000000000001",
          accountCode: "120",
          costCenterId: null,
          counterpartyId: "96000000-0000-4000-8000-000000000001",
          debitMinor: 1_100_000,
          creditMinor: 0,
          currency: "TRY" as const,
          description: "Misafir Cari Borç"
        },
        {
          id: "93100000-0000-4000-8000-000000000002",
          journalEntryId: "93000000-0000-4000-8000-000000000001",
          accountCode: "600",
          costCenterId: null,
          counterpartyId: null,
          debitMinor: 0,
          creditMinor: 700_000,
          currency: "TRY" as const,
          description: "Oda Geliri"
        },
        {
          id: "93100000-0000-4000-8000-000000000003",
          journalEntryId: "93000000-0000-4000-8000-000000000001",
          accountCode: "601",
          costCenterId: null,
          counterpartyId: null,
          debitMinor: 0,
          creditMinor: 300_000,
          currency: "TRY" as const,
          description: "F&B Geliri"
        },
        {
          id: "93100000-0000-4000-8000-000000000004",
          journalEntryId: "93000000-0000-4000-8000-000000000001",
          accountCode: "391",
          costCenterId: null,
          counterpartyId: null,
          debitMinor: 0,
          creditMinor: 100_000,
          currency: "TRY" as const,
          description: "Hesaplanan KDV"
        }
      ]
    },
    {
      id: "93000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      entryNumber: "YEV-2026-12-00002",
      periodId: "94000000-0000-4000-8000-000000000001",
      businessDate: "2026-12-27" as const,
      description: "Departman ve Genel Yönetim Giderleri",
      sourceType: "EXPENSE" as const,
      sourceId: "95000000-0000-4000-8000-000000000002",
      status: "POSTED" as const,
      reversedEntryId: null,
      currency: "TRY" as const,
      createdByUserId: "12000000-0000-4000-8000-000000000001",
      createdAt: new Date("2026-12-27T11:00:00Z"),
      lines: [
        {
          id: "93100000-0000-4000-8000-000000000005",
          journalEntryId: "93000000-0000-4000-8000-000000000002",
          accountCode: "740",
          costCenterId: null,
          counterpartyId: null,
          debitMinor: 120_000,
          creditMinor: 0,
          currency: "TRY" as const,
          description: "F&B Malzeme Maliyeti"
        },
        {
          id: "93100000-0000-4000-8000-000000000006",
          journalEntryId: "93000000-0000-4000-8000-000000000002",
          accountCode: "770",
          costCenterId: null,
          counterpartyId: null,
          debitMinor: 150_000,
          creditMinor: 0,
          currency: "TRY" as const,
          description: "Genel Yönetim Gideri"
        },
        {
          id: "93100000-0000-4000-8000-000000000007",
          journalEntryId: "93000000-0000-4000-8000-000000000002",
          accountCode: "102",
          costCenterId: null,
          counterpartyId: null,
          debitMinor: 0,
          creditMinor: 270_000,
          currency: "TRY" as const,
          description: "Banka Ödemesi"
        }
      ]
    }
  ],
  usaliMappings: [
    {
      id: "97000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      accountCode: "600",
      usaliSection: "ROOMS_REVENUE" as const,
      labelTr: "Odalar Geliri",
      labelEn: "Rooms Revenue"
    },
    {
      id: "97000000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      accountCode: "601",
      usaliSection: "FB_REVENUE" as const,
      labelTr: "F&B Geliri",
      labelEn: "F&B Revenue"
    },
    {
      id: "97000000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      accountCode: "740",
      usaliSection: "FB_EXPENSE" as const,
      labelTr: "F&B Departman Gideri",
      labelEn: "F&B Departmental Expense"
    },
    {
      id: "97000000-0000-4000-8000-000000000004",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      accountCode: "770",
      usaliSection: "UNDISTRIBUTED_ADMIN" as const,
      labelTr: "Dağıtılmamış Yönetim Gideri",
      labelEn: "Undistributed Admin & General"
    }
  ],
  counterparties: [
    {
      id: "96000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      kind: "AGENCY" as const,
      code: "AGN-001",
      name: "Anatolia Turizm A.Ş.",
      taxNumber: "1234567890",
      currency: "TRY" as const,
      isActive: true
    }
  ],
  invoices: [
    {
      id: "98000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      direction: "SALES" as const,
      invoiceNumber: "FTR-2026-0001",
      counterpartyId: "96000000-0000-4000-8000-000000000001",
      issueDate: "2026-12-01" as const,
      dueDate: "2026-12-15" as const,
      subtotalMinor: 500_000,
      vatMinor: 50_000,
      accommodationTaxMinor: 10_000,
      withholdingMinor: 0,
      totalMinor: 560_000,
      paidMinor: 100_000,
      currency: "TRY" as const,
      status: "PARTIALLY_PAID" as const,
      journalEntryId: "93000000-0000-4000-8000-000000000001",
      version: 1,
      createdByUserId: "12000000-0000-4000-8000-000000000001",
      createdAt: new Date("2026-12-01T09:00:00Z")
    }
  ],
  bankStatementLines: [
    {
      id: "99000000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      cashBankAccountId: "99100000-0000-4000-8000-000000000001",
      transactionDate: "2026-12-27" as const,
      reference: "EFT-88412",
      description: "Anatolia Turizm Tahsilatı",
      amountMinor: 100_000,
      currency: "TRY" as const,
      status: "UNMATCHED" as const,
      matchedJournalEntryId: null,
      matchedAt: null
    }
  ],
  eInvoices: [
    {
      id: "99200000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      invoiceId: "98000000-0000-4000-8000-000000000001",
      profile: "E_FATURA" as const,
      environment: "TEST" as const,
      ettn: "a1b2c3d4-0000-4000-8000-000000000001",
      status: "FAILED" as const,
      retryCount: 1,
      lastError: "Özel entegratör geçici zaman aşımı (simülasyon)",
      sentAt: null,
      version: 1
    }
  ],
  taxRules: [
    {
      id: "99300000-0000-4000-8000-000000000001",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      taxType: "KDV" as const,
      category: "ACCOMMODATION",
      rateBps: 1000,
      effectiveFrom: "2023-07-10" as const,
      effectiveTo: null,
      isActive: true
    },
    {
      id: "99300000-0000-4000-8000-000000000002",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      taxType: "ACCOMMODATION_TAX" as const,
      category: "ACCOMMODATION",
      rateBps: 200,
      effectiveFrom: "2023-01-01" as const,
      effectiveTo: null,
      isActive: true
    },
    {
      id: "99300000-0000-4000-8000-000000000003",
      tenantId: "10000000-0000-4000-8000-000000000001",
      propertyId: "11000000-0000-4000-8000-000000000001",
      taxType: "WITHHOLDING" as const,
      category: "RENT_WITHHOLDING",
      rateBps: 2000,
      effectiveFrom: "2023-01-01" as const,
      effectiveTo: null,
      isActive: true
    }
  ]
};
