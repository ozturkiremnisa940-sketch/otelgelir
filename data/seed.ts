import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import { generateTwelveMonthDemoSeries } from "@/domain/pilot/pilot-rules";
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
  AnomalyVerificationTask,
  DailyPropertyEnergyMetrics,
  EnergyMeter,
  FloorClosureRecommendation,
  LoadShiftPlan,
  MeterReading,
  TariffSchedule,
  VerifiedSavingsRecord
} from "@/domain/energy/types";
import type {
  ChannelConnection,
  ChannelReservationRecord,
  ChannelRoomRateMapping,
  InboundMessageLog,
  OutboundSyncJob,
  ReconciliationItem
} from "@/domain/channels/types";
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
  readonly departments: readonly {
    id: UUID;
    tenantId: UUID;
    propertyId: UUID;
    code: string;
    name: string;
  }[];
  readonly users: readonly {
    id: UUID;
    tenantId: UUID;
    email: string;
    fullName: string;
    mfaEnabled: boolean;
  }[];
  readonly memberships: readonly {
    id: UUID;
    tenantId: UUID;
    userId: UUID;
    propertyId: UUID;
    roleCode: keyof typeof ROLE_TEMPLATES;
    departmentId: UUID | null;
  }[];
  readonly shiftDevices: readonly {
    id: UUID;
    tenantId: UUID;
    propertyId: UUID;
    deviceName: string;
  }[];
}

/**
 * Faz 2 kabul kriteri: 2 kiracı, 3 otel seed verisi.
 * Aynı kullanıcı farklı otellerde farklı rol alabilir (ör. Ayşe Demir: A1'de Otel Müdürü, A2'de Muhasebe).
 */
export const PHASE2_SEED: SeedDataset = {
  tenants: [
    {
      id: "10000000-0000-4000-8000-000000000001",
      slug: "anadolu-otelleri",
      name: "Anadolu Otelleri A.Ş."
    },
    {
      id: "20000000-0000-4000-8000-000000000002",
      slug: "ege-resort-grup",
      name: "Ege Resort Grubu"
    }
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
  businessDate: "2026-12-27" as const,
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
        {
          code: "STD",
          name: "Standart Oda",
          baseCapacity: 2,
          maxCapacity: 2,
          baseRateMinor: 380000,
          currency: "TRY"
        },
        {
          code: "SUP",
          name: "Superior Şehir",
          baseCapacity: 2,
          maxCapacity: 3,
          baseRateMinor: 490000,
          currency: "TRY"
        },
        {
          code: "DLX",
          name: "Deluxe Deniz",
          baseCapacity: 2,
          maxCapacity: 3,
          baseRateMinor: 650000,
          currency: "TRY"
        },
        {
          code: "STE",
          name: "Bosphorus Suite",
          baseCapacity: 2,
          maxCapacity: 4,
          baseRateMinor: 1150000,
          currency: "TRY"
        }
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
        {
          code: "KDV_KONAKLAMA",
          name: "Konaklama KDV (%10)",
          rateBps: 1000,
          effectiveFrom: "2026-01-01"
        },
        {
          code: "KONAKLAMA_VERGISI",
          name: "Konaklama Vergisi (%2)",
          rateBps: 200,
          effectiveFrom: "2026-01-01"
        }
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
        {
          code: "STD",
          name: "Standart Bahçe",
          baseCapacity: 2,
          maxCapacity: 3,
          baseRateMinor: 420000,
          currency: "TRY"
        },
        {
          code: "FAM",
          name: "Aile Süiti",
          baseCapacity: 4,
          maxCapacity: 5,
          baseRateMinor: 840000,
          currency: "TRY"
        }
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
        {
          code: "KDV_KONAKLAMA",
          name: "Konaklama KDV (%10)",
          rateBps: 1000,
          effectiveFrom: "2026-01-01"
        }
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
    PRODUCT:
      "sku,name,category,unitPriceMinor\nFB-001,Türk Kahvesi,İçecek,14000\nFB-002,Serpme Kahvaltı,Restoran,85000",
    ACCOUNT:
      "accountCode,name,taxNumber,creditLimitMinor\nCAR-101,Turizm Acentesi A.Ş.,1234567890,50000000\nCAR-102,Gıda Tedarik Ltd.,9876543210,15000000"
  },
  platformSubscriptions: [
    {
      tenantId: "10000000-0000-4000-8000-000000000001",
      tenantName: "Anadolu Otelcilik A.Ş.",
      tenantSlug: "anadolu-hotels",
      plan: "ENTERPRISE",
      isActive: true,
      enabledModules: [
        "pms",
        "pos",
        "fb",
        "finance",
        "rms",
        "channels",
        "energy",
        "dashboard",
        "admin"
      ],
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
        {
          businessDate: "2026-12-27",
          ratePlanCode: "BAR",
          baseRateMinor: 420000,
          taxMinor: 42000,
          totalMinor: 462000,
          currency: "TRY"
        },
        {
          businessDate: "2026-12-28",
          ratePlanCode: "BAR",
          baseRateMinor: 420000,
          taxMinor: 42000,
          totalMinor: 462000,
          currency: "TRY"
        },
        {
          businessDate: "2026-12-29",
          ratePlanCode: "BAR",
          baseRateMinor: 420000,
          taxMinor: 42000,
          totalMinor: 462000,
          currency: "TRY"
        }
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
        {
          businessDate: "2026-12-26",
          ratePlanCode: "BAR",
          baseRateMinor: 420000,
          taxMinor: 42000,
          totalMinor: 462000,
          currency: "TRY"
        },
        {
          businessDate: "2026-12-27",
          ratePlanCode: "BAR",
          baseRateMinor: 420000,
          taxMinor: 42000,
          totalMinor: 462000,
          currency: "TRY"
        }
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
        {
          businessDate: "2026-12-25",
          ratePlanCode: "NONREF",
          baseRateMinor: 360000,
          taxMinor: 36000,
          totalMinor: 396000,
          currency: "TRY"
        },
        {
          businessDate: "2026-12-26",
          ratePlanCode: "NONREF",
          baseRateMinor: 360000,
          taxMinor: 36000,
          totalMinor: 396000,
          currency: "TRY"
        }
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
        {
          id: "opt-side-salad",
          name: "Ekstra Roka Salatası",
          priceDeltaMinor: 8_500,
          currency: "TRY" as const
        }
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
        {
          id: "opt-pepper-sauce",
          name: "Tane Karabiber Sos",
          priceDeltaMinor: 5_000,
          currency: "TRY" as const
        }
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

const PROP_A1 = "11000000-0000-4000-8000-000000000001";
const PROP_A2 = "11000000-0000-4000-8000-000000000002";
const TENANT_A = "10000000-0000-4000-8000-000000000001";
const TENANT_B = "20000000-0000-4000-8000-000000000002";
const PROP_B1 = "21000000-0000-4000-8000-000000000001";
const USER_MGR = "14000000-0000-4000-8000-000000000001";
const USER_A_MANAGER = "14000000-0000-4000-8000-000000000001";
const USER_A_ACCOUNTANT = "14000000-0000-4000-8000-000000000001";
const USER_A_ADMIN = "14000000-0000-4000-8000-000000000001";
const USER_A_DESK = "14000000-0000-4000-8000-000000000002";
const USER_B_ADMIN = "24000000-0000-4000-8000-000000000001";

const METER_ELK_ANA = "a1000000-0000-4000-8000-000000000001";
const METER_ELK_KAT1 = "a1000000-0000-4000-8000-000000000002";
const METER_ELK_KAT2 = "a1000000-0000-4000-8000-000000000003";
const METER_ELK_MUTFAK = "a1000000-0000-4000-8000-000000000004";
const METER_SU_ANA = "a1000000-0000-4000-8000-000000000011";
const METER_SU_KAT1 = "a1000000-0000-4000-8000-000000000012";
const METER_SU_KAT2 = "a1000000-0000-4000-8000-000000000013";
const METER_SU_SPA = "a1000000-0000-4000-8000-000000000014";
const METER_GAZ_ANA = "a1000000-0000-4000-8000-000000000021";

export const PHASE10_DEMO_DATA: {
  readonly meters: readonly EnergyMeter[];
  readonly dailyMetrics: readonly DailyPropertyEnergyMetrics[];
  readonly readings: readonly MeterReading[];
  readonly tariffSchedules: readonly TariffSchedule[];
  readonly anomalyTasks: readonly AnomalyVerificationTask[];
  readonly loadShiftPlans: readonly LoadShiftPlan[];
  readonly floorClosures: readonly FloorClosureRecommendation[];
  readonly verifiedSavings: readonly VerifiedSavingsRecord[];
} = {
  meters: [
    {
      id: METER_ELK_ANA,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "ELK-ANA",
      name: "Ana Elektrik Sayacı (OG)",
      utilityType: "ELECTRICITY",
      level: "MAIN",
      parentMeterId: null,
      zoneName: "Tesis Geneli",
      floorNumber: null,
      unit: "kWh",
      multiplier: 10,
      rolloverMaxValue: 999999,
      isActive: true
    },
    {
      id: METER_ELK_KAT1,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "ELK-KAT1",
      name: "1. Kat Odalar Elektrik",
      utilityType: "ELECTRICITY",
      level: "SUB",
      parentMeterId: METER_ELK_ANA,
      zoneName: "1. Kat",
      floorNumber: 1,
      unit: "kWh",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    },
    {
      id: METER_ELK_KAT2,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "ELK-KAT2",
      name: "2. Kat Odalar Elektrik",
      utilityType: "ELECTRICITY",
      level: "SUB",
      parentMeterId: METER_ELK_ANA,
      zoneName: "2. Kat",
      floorNumber: 2,
      unit: "kWh",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    },
    {
      id: METER_ELK_MUTFAK,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "ELK-MUTFAK",
      name: "Ana Mutfak & Restoran Elektrik",
      utilityType: "ELECTRICITY",
      level: "SUB",
      parentMeterId: METER_ELK_ANA,
      zoneName: "Mutfak",
      floorNumber: 0,
      unit: "kWh",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    },
    {
      id: METER_SU_ANA,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "SU-ANA",
      name: "Ana Su Sayacı",
      utilityType: "WATER",
      level: "MAIN",
      parentMeterId: null,
      zoneName: "Tesis Geneli",
      floorNumber: null,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: 99999,
      isActive: true
    },
    {
      id: METER_SU_KAT1,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "SU-KAT1",
      name: "1. Kat Su Alt Sayacı",
      utilityType: "WATER",
      level: "SUB",
      parentMeterId: METER_SU_ANA,
      zoneName: "1. Kat",
      floorNumber: 1,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    },
    {
      id: METER_SU_KAT2,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "SU-KAT2",
      name: "2. Kat Su Alt Sayacı",
      utilityType: "WATER",
      level: "SUB",
      parentMeterId: METER_SU_ANA,
      zoneName: "2. Kat",
      floorNumber: 2,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    },
    {
      id: METER_SU_SPA,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "SU-SPA",
      name: "Spa & Havuz Su Alt Sayacı",
      utilityType: "WATER",
      level: "SUB",
      parentMeterId: METER_SU_ANA,
      zoneName: "Spa",
      floorNumber: -1,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    },
    {
      id: METER_GAZ_ANA,
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "GAZ-ANA",
      name: "Ana Doğalgaz Sayacı (Kazan)",
      utilityType: "GAS",
      level: "MAIN",
      parentMeterId: null,
      zoneName: "Kazan Dairesi",
      floorNumber: -1,
      unit: "m3",
      multiplier: 1,
      rolloverMaxValue: null,
      isActive: true
    }
  ],
  dailyMetrics: [
    {
      id: "a2000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-18",
      occupiedRooms: 20,
      totalRooms: 60,
      occupancyRateBps: 3333,
      avgTempCelsius: 8,
      heatingDegreeDays: 10,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-19",
      occupiedRooms: 26,
      totalRooms: 60,
      occupancyRateBps: 4333,
      avgTempCelsius: 9,
      heatingDegreeDays: 9,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000003",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-20",
      occupiedRooms: 34,
      totalRooms: 60,
      occupancyRateBps: 5667,
      avgTempCelsius: 7,
      heatingDegreeDays: 11,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000004",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-21",
      occupiedRooms: 42,
      totalRooms: 60,
      occupancyRateBps: 7000,
      avgTempCelsius: 6,
      heatingDegreeDays: 12,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000005",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-22",
      occupiedRooms: 48,
      totalRooms: 60,
      occupancyRateBps: 8000,
      avgTempCelsius: 7,
      heatingDegreeDays: 11,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000006",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-23",
      occupiedRooms: 54,
      totalRooms: 60,
      occupancyRateBps: 9000,
      avgTempCelsius: 8,
      heatingDegreeDays: 10,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000007",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-24",
      occupiedRooms: 30,
      totalRooms: 60,
      occupancyRateBps: 5000,
      avgTempCelsius: 9,
      heatingDegreeDays: 9,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000008",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-25",
      occupiedRooms: 56,
      totalRooms: 60,
      occupancyRateBps: 9333,
      avgTempCelsius: 8,
      heatingDegreeDays: 10,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000009",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-26",
      occupiedRooms: 28,
      totalRooms: 60,
      occupancyRateBps: 4667,
      avgTempCelsius: 7,
      heatingDegreeDays: 11,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    },
    {
      id: "a2000000-0000-4000-8000-000000000010",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-27",
      occupiedRooms: 24,
      totalRooms: 60,
      occupancyRateBps: 4000,
      avgTempCelsius: 8,
      heatingDegreeDays: 10,
      coolingDegreeDays: 0,
      operatingHours: 24,
      season: "WINTER"
    }
  ],
  readings: [
    // Ana Su Sayacı (dolulukla orantılı + 2026-12-27'de simüle su kaçağı)
    {
      id: "a3000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-18",
      readingTimestampUtc: new Date("2026-12-18T23:55:00Z"),
      rawIndex: 1017,
      previousIndex: 1000,
      consumptionUnits: 17,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-19",
      readingTimestampUtc: new Date("2026-12-19T23:55:00Z"),
      rawIndex: 1037,
      previousIndex: 1017,
      consumptionUnits: 20,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000003",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-20",
      readingTimestampUtc: new Date("2026-12-20T23:55:00Z"),
      rawIndex: 1059,
      previousIndex: 1037,
      consumptionUnits: 22,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000004",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-21",
      readingTimestampUtc: new Date("2026-12-21T23:55:00Z"),
      rawIndex: 1084,
      previousIndex: 1059,
      consumptionUnits: 25,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000005",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-22",
      readingTimestampUtc: new Date("2026-12-22T23:55:00Z"),
      rawIndex: 1111,
      previousIndex: 1084,
      consumptionUnits: 27,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000006",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-23",
      readingTimestampUtc: new Date("2026-12-23T23:55:00Z"),
      rawIndex: 1140,
      previousIndex: 1111,
      consumptionUnits: 29,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000007",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-24",
      readingTimestampUtc: new Date("2026-12-24T23:55:00Z"),
      rawIndex: 1161,
      previousIndex: 1140,
      consumptionUnits: 21,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000008",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-25",
      readingTimestampUtc: new Date("2026-12-25T23:55:00Z"),
      rawIndex: 1191,
      previousIndex: 1161,
      consumptionUnits: 30,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: "Yüksek doluluk (%93), normal tüketim",
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000009",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-26",
      readingTimestampUtc: new Date("2026-12-26T23:55:00Z"),
      rawIndex: 1211,
      previousIndex: 1191,
      consumptionUnits: 20,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000010",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 1269,
      previousIndex: 1211,
      consumptionUnits: 58,
      source: "SIMULATOR",
      qualityFlag: "OK",
      isInterpolated: false,
      note: "Simüle su kaçağı artışı",
      createdByUserId: USER_MGR
    },
    // Su alt sayaçları (2026-12-27 toplamı = 10 + 12 + 16 = 38 m3; ana sayaç 58 m3 → 20 m3 fark!)
    {
      id: "a3000000-0000-4000-8000-000000000011",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_KAT1,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 410,
      previousIndex: 400,
      consumptionUnits: 10,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000012",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_KAT2,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 512,
      previousIndex: 500,
      consumptionUnits: 12,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000013",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_SPA,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 816,
      previousIndex: 800,
      consumptionUnits: 16,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    // Elektrik ana + alt sayaçlar (2026-12-27)
    {
      id: "a3000000-0000-4000-8000-000000000021",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_ELK_ANA,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 5052,
      previousIndex: 5000,
      consumptionUnits: 520,
      source: "IOT_API",
      qualityFlag: "MULTIPLIER_APPLIED",
      isInterpolated: false,
      note: "x10 akım trafosu çarpanı",
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000022",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_ELK_KAT1,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 1140,
      previousIndex: 1000,
      consumptionUnits: 140,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000023",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_ELK_KAT2,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 1160,
      previousIndex: 1000,
      consumptionUnits: 160,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    },
    {
      id: "a3000000-0000-4000-8000-000000000024",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_ELK_MUTFAK,
      businessDate: "2026-12-27",
      readingTimestampUtc: new Date("2026-12-27T23:55:00Z"),
      rawIndex: 1205,
      previousIndex: 1000,
      consumptionUnits: 205,
      source: "IOT_API",
      qualityFlag: "OK",
      isInterpolated: false,
      note: null,
      createdByUserId: USER_MGR
    }
  ],
  tariffSchedules: [
    {
      id: "a4000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      utilityType: "ELECTRICITY",
      period: "DAY",
      startHour: 6,
      endHour: 17,
      rateMinorPerUnit: 450,
      currency: "TRY",
      effectiveFrom: "2026-01-01"
    },
    {
      id: "a4000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      utilityType: "ELECTRICITY",
      period: "PEAK",
      startHour: 17,
      endHour: 22,
      rateMinorPerUnit: 680,
      currency: "TRY",
      effectiveFrom: "2026-01-01"
    },
    {
      id: "a4000000-0000-4000-8000-000000000003",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      utilityType: "ELECTRICITY",
      period: "NIGHT",
      startHour: 22,
      endHour: 6,
      rateMinorPerUnit: 240,
      currency: "TRY",
      effectiveFrom: "2026-01-01"
    },
    {
      id: "a4000000-0000-4000-8000-000000000004",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      utilityType: "WATER",
      period: "DAY",
      startHour: 0,
      endHour: 24,
      rateMinorPerUnit: 4500,
      currency: "TRY",
      effectiveFrom: "2026-01-01"
    }
  ],
  anomalyTasks: [
    {
      id: "a5000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_SU_ANA,
      businessDate: "2026-12-27",
      utilityType: "WATER",
      actualUnits: 58,
      expectedUnits: 19,
      upperBoundUnits: 23,
      excessUnits: 39,
      estimatedLossMinor: 175_500,
      currency: "TRY",
      status: "OPEN",
      assignedToUserId: USER_MGR,
      fieldNote: null,
      photoUrl: null,
      verifiedByUserId: null,
      verifiedAt: null,
      createdAt: new Date("2026-12-27T08:00:00Z"),
      version: 1
    }
  ],
  loadShiftPlans: [
    {
      id: "a6000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      meterId: METER_ELK_ANA,
      equipmentName: "Çamaşırhane Kurutucu & Havuz Isı Pompası",
      fromPeriod: "PEAK",
      toPeriod: "NIGHT",
      shiftableUnitsPerDay: 90,
      daysPerMonth: 30,
      estimatedMonthlySavingsMinor: 1_188_000,
      currency: "TRY",
      status: "PROPOSED",
      createdAt: new Date("2026-12-27T08:00:00Z"),
      version: 1
    }
  ],
  floorClosures: [
    {
      id: "a7000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      floorNumber: 4,
      businessDateStart: "2026-12-28",
      businessDateEnd: "2026-12-30",
      occupancyRateBps: 2800,
      existingReservationsOnFloor: 0,
      canCloseSafely: true,
      estimatedDailySavingsMinor: 85_000,
      estimatedTotalSavingsMinor: 255_000,
      currency: "TRY",
      status: "PROPOSED",
      approvedByUserId: null,
      rejectionReason: null,
      createdAt: new Date("2026-12-27T08:00:00Z"),
      version: 1
    },
    {
      id: "a7000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      floorNumber: 2,
      businessDateStart: "2026-12-28",
      businessDateEnd: "2026-12-30",
      occupancyRateBps: 2800,
      existingReservationsOnFloor: 4,
      canCloseSafely: false,
      estimatedDailySavingsMinor: 85_000,
      estimatedTotalSavingsMinor: 0,
      currency: "TRY",
      status: "PROPOSED",
      approvedByUserId: null,
      rejectionReason: null,
      createdAt: new Date("2026-12-27T08:00:00Z"),
      version: 1
    }
  ],
  verifiedSavings: [
    {
      id: "a8000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      sourceType: "LEAK_FIXED",
      sourceId: "a5000000-0000-4000-8000-000000000099",
      description: "Spa soğutma hattı vana kaçağı giderildi",
      savedUnits: 14,
      unit: "m3",
      savedAmountMinor: 63_000,
      currency: "TRY",
      verifiedDate: "2026-12-22",
      verifiedByUserId: USER_MGR
    }
  ]
};

export const PHASE11_DEMO_DATA = {
  guardrails: {
    minRateMinor: 250_000,
    maxRateMinor: 1_200_000,
    stepIncrementMinor: 5_000,
    maxDailyChangeBps: 2000,
    roundingUnitMinor: 5_000,
    autoPublishAllowed: false,
    currency: "TRY" as const
  },
  costFloor: {
    variableCostPerRoomMinor: 65_000,
    commissionBps: 1500,
    taxBps: 1000,
    minContributionMinor: 45_000,
    currency: "TRY" as const
  },
  snapshots: [
    {
      id: "b1000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-29" as const,
      roomTypeCode: "STD",
      totalPhysicalRooms: 30,
      oooRooms: 0,
      sellableRooms: 30,
      soldRooms: 27,
      cancelledRooms: 1,
      noShowRooms: 0,
      totalNightsSold: 54,
      roomRevenueMinor: 12_150_000,
      currentRateMinor: 450_000,
      currency: "TRY" as const,
      netPickup3h: 2,
      netPickup24h: 6,
      paceVsLastYearBps: 1200,
      bookingVelocityPerHourX100: 67,
      channelBreakdown: [
        {
          key: "DIRECT",
          soldRooms: 12,
          roomRevenueMinor: 5_400_000,
          adrMinor: 450_000,
          cancelledRooms: 0,
          noShowRooms: 0,
          losX100: 210
        },
        {
          key: "OTA",
          soldRooms: 15,
          roomRevenueMinor: 6_750_000,
          adrMinor: 450_000,
          cancelledRooms: 1,
          noShowRooms: 0,
          losX100: 190
        }
      ],
      segmentBreakdown: [
        {
          key: "LEISURE",
          soldRooms: 20,
          roomRevenueMinor: 9_000_000,
          adrMinor: 450_000,
          cancelledRooms: 1,
          noShowRooms: 0,
          losX100: 200
        },
        {
          key: "CORPORATE",
          soldRooms: 7,
          roomRevenueMinor: 3_150_000,
          adrMinor: 450_000,
          cancelledRooms: 0,
          noShowRooms: 0,
          losX100: 200
        }
      ],
      capturedAtUtc: new Date("2026-12-27T12:00:00Z")
    },
    {
      id: "b1000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-30" as const,
      roomTypeCode: "STD",
      totalPhysicalRooms: 30,
      oooRooms: 1,
      sellableRooms: 29,
      soldRooms: 22,
      cancelledRooms: 0,
      noShowRooms: 0,
      totalNightsSold: 44,
      roomRevenueMinor: 10_560_000,
      currentRateMinor: 480_000,
      currency: "TRY" as const,
      netPickup3h: 6,
      netPickup24h: 11,
      paceVsLastYearBps: 1850,
      bookingVelocityPerHourX100: 200,
      channelBreakdown: [],
      segmentBreakdown: [],
      capturedAtUtc: new Date("2026-12-27T12:00:00Z")
    },
    {
      id: "b1000000-0000-4000-8000-000000000003",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2027-01-10" as const,
      roomTypeCode: "STD",
      totalPhysicalRooms: 30,
      oooRooms: 0,
      sellableRooms: 30,
      soldRooms: 20,
      cancelledRooms: 1,
      noShowRooms: 0,
      totalNightsSold: 40,
      roomRevenueMinor: 8_400_000,
      currentRateMinor: 420_000,
      currency: "TRY" as const,
      netPickup3h: 1,
      netPickup24h: 4,
      paceVsLastYearBps: 500,
      bookingVelocityPerHourX100: 33,
      channelBreakdown: [],
      segmentBreakdown: [],
      capturedAtUtc: new Date("2026-12-27T12:00:00Z")
    }
  ],
  competitorRates: [
    {
      id: "b2000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      competitorName: "Grand Marina Hotel",
      businessDate: "2026-12-29" as const,
      roomTypeCode: "STD",
      rateMinor: 510_000,
      currency: "TRY" as const,
      source: "PERMITTED_FEED" as const,
      isPermittedSource: true,
      enteredByUserId: null,
      capturedAtUtc: new Date("2026-12-27T10:00:00Z")
    },
    {
      id: "b2000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      competitorName: "Palace Suites",
      businessDate: "2026-12-29" as const,
      roomTypeCode: "STD",
      rateMinor: 495_000,
      currency: "TRY" as const,
      source: "MANUAL" as const,
      isPermittedSource: true,
      enteredByUserId: USER_MGR,
      capturedAtUtc: new Date("2026-12-27T11:00:00Z")
    }
  ],
  historicalPickupPoints: [
    {
      businessDate: "2026-12-20" as const,
      actualFinalSoldRooms: 26,
      otbAtSameLeadTime: 22,
      historicalPickupToArrival: 4
    },
    {
      businessDate: "2026-12-21" as const,
      actualFinalSoldRooms: 28,
      otbAtSameLeadTime: 23,
      historicalPickupToArrival: 5
    },
    {
      businessDate: "2026-12-22" as const,
      actualFinalSoldRooms: 24,
      otbAtSameLeadTime: 21,
      historicalPickupToArrival: 3
    }
  ],
  heatmap90Days: [
    { weekLabel: "H1", dayLabel: "Pzt", occupancyPct: 62 },
    { weekLabel: "H1", dayLabel: "Sal", occupancyPct: 68 },
    { weekLabel: "H1", dayLabel: "Çar", occupancyPct: 74 },
    { weekLabel: "H1", dayLabel: "Per", occupancyPct: 81 },
    { weekLabel: "H1", dayLabel: "Cum", occupancyPct: 92 },
    { weekLabel: "H1", dayLabel: "Cmt", occupancyPct: 95 },
    { weekLabel: "H1", dayLabel: "Paz", occupancyPct: 70 },
    { weekLabel: "H2", dayLabel: "Pzt", occupancyPct: 45 },
    { weekLabel: "H2", dayLabel: "Sal", occupancyPct: 48 },
    { weekLabel: "H2", dayLabel: "Çar", occupancyPct: 55 },
    { weekLabel: "H2", dayLabel: "Per", occupancyPct: 60 },
    { weekLabel: "H2", dayLabel: "Cum", occupancyPct: 78 },
    { weekLabel: "H2", dayLabel: "Cmt", occupancyPct: 84 },
    { weekLabel: "H2", dayLabel: "Paz", occupancyPct: 52 }
  ],
  recommendations: [
    {
      id: "b3000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-29" as const,
      roomTypeCode: "STD",
      currentRateMinor: 450_000,
      recommendedRateMinor: 540_000,
      currency: "TRY" as const,
      snapshotHash: "2026-12-29:STD:30:27:450000:2",
      status: "PROPOSED" as const,
      explanation: {
        isManualBlackout: false,
        triggeredRuleCode: "LAST_MINUTE_HIGH_OCC",
        triggeredRuleName: "Son <=3 gün ve doluluk > %85",
        actionType: "PERCENT_CHANGE" as const,
        packageSuggestionCode: null,
        triggerAlert: false,
        rawRuleChangeBps: 5000,
        appliedChangeBps: 2000,
        wasClippedByDailyLimit: true,
        limitClippedReason: "öneri %50, limit nedeniyle %20",
        wasClampedToFloorOrCeiling: false,
        netFloorMinor: 142_353,
        effectiveMinRateMinor: 250_000,
        effectiveMaxRateMinor: 1_200_000,
        estimatedDailyRevenueImpactMinor: 270_000,
        daysToArrival: 2,
        occupancyBps: 9000,
        netPickup3h: 2
      },
      approvedByUserId: null,
      approvedAt: null,
      publishedAt: null,
      revertedByUserId: null,
      revertedAt: null,
      revertReason: null,
      createdAt: new Date("2026-12-27T12:05:00Z"),
      version: 1
    },
    {
      id: "b3000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      businessDate: "2026-12-30" as const,
      roomTypeCode: "STD",
      currentRateMinor: 480_000,
      recommendedRateMinor: 575_000,
      currency: "TRY" as const,
      snapshotHash: "2026-12-30:STD:29:22:480000:6",
      status: "PROPOSED" as const,
      explanation: {
        isManualBlackout: false,
        triggeredRuleCode: "PICKUP_SURGE_3H",
        triggeredRuleName: "Son 3 saatte hızlı pickup (>= 5 oda)",
        actionType: "PERCENT_CHANGE" as const,
        packageSuggestionCode: null,
        triggerAlert: true,
        rawRuleChangeBps: 2000,
        appliedChangeBps: 2000,
        wasClippedByDailyLimit: false,
        limitClippedReason: null,
        wasClampedToFloorOrCeiling: false,
        netFloorMinor: 142_353,
        effectiveMinRateMinor: 250_000,
        effectiveMaxRateMinor: 1_200_000,
        estimatedDailyRevenueImpactMinor: 665_000,
        daysToArrival: 3,
        occupancyBps: 7586,
        netPickup3h: 6
      },
      approvedByUserId: null,
      approvedAt: null,
      publishedAt: null,
      revertedByUserId: null,
      revertedAt: null,
      revertReason: null,
      createdAt: new Date("2026-12-27T12:06:00Z"),
      version: 1
    }
  ],
  experiments: [
    {
      id: "b4000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      name: "Aralık Hafta Sonu Dinamik Fiyat Deneyi",
      startDate: "2026-12-01" as const,
      endDate: "2026-12-20" as const,
      status: "RUNNING" as const,
      controlRevparMinor: 310_000,
      treatmentRevparMinor: 345_000,
      measuredUpliftBps: 1129,
      sampleNights: 10,
      currency: "TRY" as const,
      version: 1
    }
  ]
};

export const PHASE12_DEMO_DATA: {
  readonly connections: readonly ChannelConnection[];
  readonly mappings: readonly ChannelRoomRateMapping[];
  readonly outboundJobs: readonly OutboundSyncJob[];
  readonly inboundLogs: readonly InboundMessageLog[];
  readonly reservations: readonly ChannelReservationRecord[];
  readonly reconciliationItems: readonly ReconciliationItem[];
} = {
  connections: [
    {
      id: "c1000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      channelCode: "ANATOLIA_CM",
      channelName: "Anatolia Channel Manager",
      providerType: "CHANNEL_MANAGER",
      parentConnectionId: null,
      directCertificationDeferred: true,
      status: "HEALTHY",
      commissionBps: 1500,
      webhookSecret: "demo-secret-anatolia-cm",
      lastSyncAtUtc: new Date("2026-12-27T11:30:00Z"),
      consecutiveFailures: 0,
      version: 1
    },
    {
      id: "c1000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      channelCode: "DIRECT_WEB",
      channelName: "Web Rezervasyon Motoru",
      providerType: "DIRECT_WEB",
      parentConnectionId: null,
      directCertificationDeferred: false,
      status: "HEALTHY",
      commissionBps: 0,
      webhookSecret: "demo-secret-direct-web",
      lastSyncAtUtc: new Date("2026-12-27T11:45:00Z"),
      consecutiveFailures: 0,
      version: 1
    }
  ],
  mappings: [
    {
      id: "c2000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      connectionId: "c1000000-0000-4000-8000-000000000001",
      pmsRoomTypeCode: "STD",
      pmsRatePlanCode: "BAR",
      externalRoomTypeId: "CM-RM-STD",
      externalRatePlanId: "CM-RP-BAR",
      externalLabel: "Standard Oda / Esnek Fiyat",
      commissionBps: 1500,
      isActive: true,
      version: 1
    },
    {
      id: "c2000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      connectionId: "c1000000-0000-4000-8000-000000000001",
      pmsRoomTypeCode: "DLX",
      pmsRatePlanCode: "BAR",
      externalRoomTypeId: "CM-RM-DLX",
      externalRatePlanId: "CM-RP-BAR",
      externalLabel: "Deluxe Oda / Esnek Fiyat",
      commissionBps: 1500,
      isActive: true,
      version: 1
    }
  ],
  outboundJobs: [
    {
      id: "c3000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      connectionId: "c1000000-0000-4000-8000-000000000001",
      syncType: "INVENTORY",
      businessDate: "2026-12-28",
      roomTypeCode: "STD",
      ratePlanCode: "BAR",
      payload: { availableRooms: 12 },
      status: "SUCCEEDED",
      attemptCount: 1,
      maxAttempts: 3,
      nextRetryAtUtc: new Date("2026-12-27T11:30:00Z"),
      lastError: null,
      createdAtUtc: new Date("2026-12-27T11:29:00Z"),
      updatedAtUtc: new Date("2026-12-27T11:30:00Z"),
      version: 1
    },
    {
      id: "c3000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      connectionId: "c1000000-0000-4000-8000-000000000001",
      syncType: "RATE",
      businessDate: "2026-12-29",
      roomTypeCode: "DLX",
      ratePlanCode: "BAR",
      payload: { rateMinor: 560_000, currency: "TRY" },
      status: "DEAD_LETTER",
      attemptCount: 3,
      maxAttempts: 3,
      nextRetryAtUtc: new Date("2026-12-27T11:35:00Z"),
      lastError: "HTTP 503: Kanal yöneticisi zaman aşımı",
      createdAtUtc: new Date("2026-12-27T11:31:00Z"),
      updatedAtUtc: new Date("2026-12-27T11:35:00Z"),
      version: 3
    }
  ],
  inboundLogs: [
    {
      id: "c4000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      connectionId: "c1000000-0000-4000-8000-000000000001",
      messageId: "msg-cm-1001",
      channelCode: "ANATOLIA_CM",
      externalReservationId: "CM-RES-8801",
      sequenceNumber: 1,
      action: "NEW",
      payloadHash: "hash-cm-1001",
      status: "PROCESSED",
      pmsReservationId: "c5000000-0000-4000-8000-000000000001",
      reason: "Rezervasyon işlendi (CONFIRMED)",
      receivedAtUtc: new Date("2026-12-27T10:15:00Z")
    }
  ],
  reservations: [
    {
      id: "c5000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      channelCode: "ANATOLIA_CM",
      externalReservationId: "CM-RES-8801",
      lastSequenceNumber: 1,
      lastEventTimestampUtc: "2026-12-27T10:15:00Z",
      status: "CONFIRMED",
      guestFullName: "Mert Kaya",
      roomTypeCode: "STD",
      ratePlanCode: "BAR",
      checkInDate: "2026-12-28",
      checkOutDate: "2026-12-30",
      totalAmountMinor: 840_000,
      commissionMinor: 126_000,
      currency: "TRY",
      version: 1,
      updatedAtUtc: new Date("2026-12-27T10:15:00Z")
    },
    {
      id: "c5000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      channelCode: "DIRECT_WEB",
      externalReservationId: "WEB-772100",
      lastSequenceNumber: 1,
      lastEventTimestampUtc: "2026-12-27T11:00:00Z",
      status: "CONFIRMED",
      guestFullName: "Selin Yıldız",
      roomTypeCode: "DLX",
      ratePlanCode: "BAR",
      checkInDate: "2026-12-29",
      checkOutDate: "2026-12-31",
      totalAmountMinor: 1_232_000,
      commissionMinor: 0,
      currency: "TRY",
      version: 1,
      updatedAtUtc: new Date("2026-12-27T11:00:00Z")
    }
  ],
  reconciliationItems: [
    {
      id: "c6000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      connectionId: "c1000000-0000-4000-8000-000000000001",
      businessDate: "2026-12-29",
      roomTypeCode: "STD",
      ratePlanCode: "BAR",
      discrepancyType: "INVENTORY_MISMATCH",
      pmsValue: "10",
      channelValue: "12",
      status: "OPEN",
      detectedAtUtc: new Date("2026-12-27T11:40:00Z")
    }
  ]
};

export const PHASE13_DEMO_DATA = {
  asOfDate: "2026-12-27" as const,
  sellableRooms: 60,
  soldRoomsByTimeframe: {
    TODAY: 50,
    MTD: 1320,
    YTD: 15840
  },
  roomsRevenueMinorByTimeframe: {
    TODAY: 18_500_000,
    MTD: 462_000_000,
    YTD: 5_280_000_000
  },
  periods: [
    {
      id: "91000000-0000-4000-8000-000000000000",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "2026-11",
      startDate: "2026-11-01" as const,
      endDate: "2026-11-30" as const,
      status: "LOCKED" as const,
      lockedAt: new Date("2026-12-03T10:00:00Z"),
      lockedByUserId: USER_MGR,
      version: 2
    },
    {
      id: "91000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      code: "2026-12",
      startDate: "2026-12-01" as const,
      endDate: "2026-12-31" as const,
      status: "OPEN" as const,
      lockedAt: null,
      lockedByUserId: null,
      version: 1
    }
  ],
  closedBusinessDates: ["2026-12-25", "2026-12-26"] as const,
  nonOperatingInputs: {
    managementFeeMinor: 85_000,
    rentMinor: 120_000,
    insuranceMinor: 35_000,
    depreciationMinor: 90_000,
    interestMinor: 45_000,
    taxMinor: 110_000
  },
  fxRates: [
    {
      id: "d1000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      fromCurrency: "EUR" as const,
      toCurrency: "TRY" as const,
      rateScaled10000: 365_000,
      effectiveDate: "2026-12-27" as const,
      version: 1
    },
    {
      id: "d1000000-0000-4000-8000-000000000002",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      fromCurrency: "USD" as const,
      toCurrency: "TRY" as const,
      rateScaled10000: 342_000,
      effectiveDate: "2026-12-27" as const,
      version: 1
    }
  ],
  emailSchedules: [
    {
      id: "d2000000-0000-4000-8000-000000000001",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      recipientEmails: ["gm@grandantalya.example", "cfo@grandantalya.example"],
      frequency: "DAILY" as const,
      format: "PDF" as const,
      includeLeakRadar: true,
      includeMultiProperty: true,
      sendHourUtc: 7,
      isActive: true,
      lastSentAtUtc: new Date("2026-12-26T07:00:00Z"),
      version: 1
    }
  ],
  leakSignals: [
    {
      id: "d3000000-0000-4000-8000-000000000001",
      category: "STOCK_VARIANCE" as const,
      titleTr: "F&B Antrikot & Zeytinyağı Teorik-Fiili Sapması",
      titleEn: "F&B Ribeye & Olive Oil Theoretical-Actual Variance",
      descriptionTr:
        "Ana mutfak kör sayımında teorik reçete tüketimine göre %6.4 fire dışı sapma tespit edildi.",
      descriptionEn:
        "Main kitchen blind count detected 6.4% unexplained variance vs theoretical recipe usage.",
      impactMinor: 425_000,
      currency: "TRY" as const,
      eventCount: 4,
      thresholdCount: 2,
      sourceModuleRoute: "/fb-cost",
      sourceRecordId: "84000000-0000-4000-8000-000000000001",
      detectedAtUtc: new Date("2026-12-27T09:15:00Z")
    },
    {
      id: "d3000000-0000-4000-8000-000000000002",
      category: "ENERGY_ANOMALY" as const,
      titleTr: "Gece Su Tüketimi Anomalisi (Blok B)",
      titleEn: "Overnight Water Consumption Anomaly (Block B)",
      descriptionTr:
        "02:00-05:00 arası baz çizgi üstü +18.5 m³ su tüketimi; tesisat kaçağı şüphesi.",
      descriptionEn:
        "+18.5 m³ water usage above baseline between 02:00-05:00; suspected pipe leak.",
      impactMinor: 610_000,
      currency: "TRY" as const,
      eventCount: 3,
      thresholdCount: 1,
      sourceModuleRoute: "/energy",
      sourceRecordId: "e5000000-0000-4000-8000-000000000001",
      detectedAtUtc: new Date("2026-12-27T06:30:00Z")
    },
    {
      id: "d3000000-0000-4000-8000-000000000003",
      category: "CANCELLATION_OVERRIDE" as const,
      titleTr: "Yetkili Override ve Son Dakika İptal Yoğunluğu",
      titleEn: "Manager Override & Last-Minute Cancellation Spike",
      descriptionTr:
        "Son 24 saatte 7 adet folio override ve 3 adet ücretsiz geç iptal işlemi gerçekleşti.",
      descriptionEn: "7 folio overrides and 3 fee-waived late cancellations in the last 24 hours.",
      impactMinor: 290_000,
      currency: "TRY" as const,
      eventCount: 10,
      thresholdCount: 5,
      sourceModuleRoute: "/pos",
      sourceRecordId: "71000000-0000-4000-8000-000000000001",
      detectedAtUtc: new Date("2026-12-27T11:20:00Z")
    },
    {
      id: "d3000000-0000-4000-8000-000000000004",
      category: "CASH_VARIANCE" as const,
      titleTr: "Lobi Bar Vardiya Kasa Farkı",
      titleEn: "Lobby Bar Shift Cash Drawer Variance",
      descriptionTr:
        "Akşam vardiyası Z-raporu kapanışında nakit kasada -1.450 TL açık tespit edildi.",
      descriptionEn: "Evening shift Z-report closing recorded -1,450 TRY cash drawer shortage.",
      impactMinor: 145_000,
      currency: "TRY" as const,
      eventCount: 2,
      thresholdCount: 1,
      sourceModuleRoute: "/pos",
      sourceRecordId: "72000000-0000-4000-8000-000000000001",
      detectedAtUtc: new Date("2026-12-27T23:45:00Z")
    }
  ],
  multiPropertySnapshots: [
    {
      propertyId: PROP_A1,
      propertyCode: "AYT-GRN",
      propertyName: "Grand Antalya Resort",
      currency: "TRY" as const,
      sellableRooms: 60,
      soldRooms: 50,
      roomsRevenueMinor: 18_500_000,
      totalRevenueMinor: 24_800_000,
      gopMinor: 9_920_000,
      netProfitMinor: 6_450_000,
      leakImpactMinor: 1_470_000,
      finalityStatus: "ESTIMATED" as const
    },
    {
      propertyId: PROP_A2,
      propertyCode: "NAV-KAP",
      propertyName: "Kapadokya Cave Suites",
      currency: "EUR" as const,
      sellableRooms: 32,
      soldRooms: 28,
      roomsRevenueMinor: 490_000,
      totalRevenueMinor: 640_000,
      gopMinor: 288_000,
      netProfitMinor: 195_000,
      leakImpactMinor: 12_000,
      finalityStatus: "FINALIZED" as const
    }
  ]
};

export const PHASE14_DEMO_DATA = {
  threats: [
    {
      id: "thr-1",
      category: "INFORMATION_DISCLOSURE" as const,
      title: "Kiracılar Arası Veri Sızıntısı (IDOR / SQLi)",
      affectedSurface: "PostgreSQL & API Bağlamı",
      severity: "CRITICAL" as const,
      status: "MITIGATED" as const,
      mitigationControl: "FORCE ROW LEVEL SECURITY (NOBYPASSRLS) + oturumdan tenant_id çözümü",
      verifiedByTest: "tests/isolation/rls-and-tenant.test.ts"
    },
    {
      id: "thr-2",
      category: "ELEVATION_OF_PRIVILEGE" as const,
      title: "Yetki Yükseltme (Buton Gizleme / Eksik Sunucu Kontrolü)",
      affectedSurface: "RBAC & ABAC Katmanı",
      severity: "HIGH" as const,
      status: "MITIGATED" as const,
      mitigationControl: "Tek merkezi assertCan() + tutar/tesis/vardiya ABAC koşulları",
      verifiedByTest: "tests/rbac/can.test.ts"
    },
    {
      id: "thr-3",
      category: "TAMPERING" as const,
      title: "Finansal ve Denetim Kayıtlarının Değiştirilmesi",
      affectedSurface: "audit_logs, folio_entries, fin_journal_lines",
      severity: "CRITICAL" as const,
      status: "MITIGATED" as const,
      mitigationControl: "DB BEFORE UPDATE/DELETE trigger + SHA-256 hash zinciri",
      verifiedByTest: "tests/auth/auth-and-audit.test.ts"
    },
    {
      id: "thr-4",
      category: "SPOOFING" as const,
      title: "Oturum Ele Geçirme / Kaba Kuvvet Giriş",
      affectedSurface: "Better Auth + TOTP MFA + PIN",
      severity: "HIGH" as const,
      status: "MITIGATED" as const,
      mitigationControl: "TOTP MFA zorunluluğu + hız sınırı + hesap kilitleme",
      verifiedByTest: "tests/auth/auth-and-audit.test.ts"
    }
  ],
  pentestFindings: [
    {
      id: "pt-1",
      vector: "Cross-Tenant Header Spoofing (x-tenant-id enjeksiyonu)",
      severity: "CRITICAL" as const,
      status: "BLOCKED" as const,
      evidence: "resolveRequestContext istemci başlıklarını yoksayar; oturum token'ından çözer."
    },
    {
      id: "pt-2",
      vector: "XSS / Clickjacking / MIME Sniffing",
      severity: "HIGH" as const,
      status: "REMEDIATED" as const,
      evidence:
        "next.config.ts CSP, HSTS, X-Frame-Options: DENY ve X-Content-Type-Options: nosniff."
    }
  ],
  keyVersions: [
    {
      id: "key-a1-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      keyAlias: "folio-pii-aes",
      version: 1,
      algorithm: "AES-256-GCM" as const,
      status: "ACTIVE" as const,
      createdAtUtc: "2026-10-01T00:00:00.000Z",
      rotatedAtUtc: null,
      expiresAtUtc: "2026-12-30T00:00:00.000Z"
    },
    {
      id: "key-b1-1",
      tenantId: TENANT_B,
      propertyId: PROP_B1,
      keyAlias: "folio-pii-aes",
      version: 1,
      algorithm: "AES-256-GCM" as const,
      status: "ACTIVE" as const,
      createdAtUtc: "2026-10-01T00:00:00.000Z",
      rotatedAtUtc: null,
      expiresAtUtc: "2026-12-30T00:00:00.000Z"
    }
  ],
  restoreDrills: [
    {
      id: "drill-a1-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      backupId: "bkp-2026-12-27-0300",
      backupType: "WAL_PITR" as const,
      pointInTimeUtc: "2026-12-27T02:55:00.000Z",
      rpoMinutes: 4,
      rtoMinutes: 7,
      durationSeconds: 412,
      verifiedRecordsCount: 14820,
      status: "PASSED" as const,
      executedByUserId: USER_A_MANAGER,
      executedAtUtc: "2026-12-27T04:10:00.000Z",
      reportSummary:
        "Tatbikat PASSED (RPO/RTO UYUMLU): Süre 412 sn, RPO 4 dk, RTO 7 dk, Doğrulanan kayıt: 14820"
    },
    {
      id: "drill-b1-1",
      tenantId: TENANT_B,
      propertyId: PROP_B1,
      backupId: "bkp-b-2026-12-27-0300",
      backupType: "FULL" as const,
      pointInTimeUtc: "2026-12-27T03:00:00.000Z",
      rpoMinutes: 9,
      rtoMinutes: 18,
      durationSeconds: 640,
      verifiedRecordsCount: 5120,
      status: "PASSED" as const,
      executedByUserId: USER_B_ADMIN,
      executedAtUtc: "2026-12-27T05:00:00.000Z",
      reportSummary:
        "Tatbikat PASSED (RPO/RTO UYUMLU): Süre 640 sn, RPO 9 dk, RTO 18 dk, Doğrulanan kayıt: 5120"
    }
  ],
  incidents: [
    {
      id: "inc-a1-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      title: "Şüpheli Çoklu Başarısız Oturum Denemesi (Otomatik Engellendi)",
      severity: "SEV3" as const,
      status: "CLOSED" as const,
      detectedAtUtc: "2026-12-26T21:15:00.000Z",
      kvkkBreachNotificationRequired: false,
      kvkkDeadlineUtc: null,
      kvkkNotifiedAtUtc: null,
      containmentNotes:
        "Hız sınırı devreye girdi, IP geçici olarak engellendi; veri sızıntısı yok.",
      version: 1
    }
  ],
  dataGovernanceRecords: [
    {
      id: "dg-a1-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      assetName: "Misafir Kimlik & İletişim (guests)",
      classification: "RESTRICTED_PII" as const,
      ownerRole: "PROPERTY_MANAGER",
      retentionDays: 1095,
      destructionMethod: "ANONYMIZE" as const,
      legalHold: false,
      lastPurgedAtUtc: "2026-11-01T00:00:00.000Z",
      nextReviewAtUtc: "2027-02-01T00:00:00.000Z"
    },
    {
      id: "dg-a1-2",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      assetName: "Folio & Yevmiye Kayıtları (folio_entries, fin_journal_lines)",
      classification: "CONFIDENTIAL" as const,
      ownerRole: "ACCOUNTANT",
      retentionDays: 3650,
      destructionMethod: "HARD_DELETE_AFTER_LEGAL_HOLD" as const,
      legalHold: true,
      lastPurgedAtUtc: null,
      nextReviewAtUtc: "2027-12-31T00:00:00.000Z"
    }
  ]
};

export const PHASE15_DEMO_DATA = {
  twelveMonthSeries: generateTwelveMonthDemoSeries(2026, 60),
  baselines: [
    {
      id: "pilot-base-a1-0",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      label: "Pilot Öncesi Başlangıç (Eski Sistem)",
      measuredAtDate: "2026-11-01" as const,
      pilotStatus: "BASELINE" as const,
      fbWasteRateBps: 780, // %7,80
      energyCostPerOccupiedRoomMinor: 14_200, // 142 TL/dolu oda
      adrMinor: 315_000, // 3.150 TL
      revparMinor: 226_800, // 2.268 TL
      monthCloseDurationMinutes: 480, // 8 saat
      parallelRunMatchRateBps: 0,
      rollbackPlanReady: true,
      rollbackTriggerNotes:
        "İlk 14 gün eski PMS paralel çalışır; %99.5 mutabakat altında geçiş durdurulur.",
      version: 1
    },
    {
      id: "pilot-base-a1-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      label: "Pilot 4. Hafta (Paralel Çalışma)",
      measuredAtDate: "2026-12-27" as const,
      pilotStatus: "PARALLEL_RUN" as const,
      fbWasteRateBps: 490, // %4,90 (-290 bps)
      energyCostPerOccupiedRoomMinor: 11_800, // 118 TL/dolu oda
      adrMinor: 342_000, // 3.420 TL
      revparMinor: 266_760, // 2.667,60 TL
      monthCloseDurationMinutes: 115, // 1 saat 55 dk
      parallelRunMatchRateBps: 9980, // %99,80
      rollbackPlanReady: true,
      rollbackTriggerNotes:
        "Geri dönüş planı hazır: günlük CSV/JSON anlık görüntüsü + son 24 saat yevmiye yedeklemesi.",
      version: 2
    },
    {
      id: "pilot-base-b1-0",
      tenantId: TENANT_B,
      propertyId: PROP_B1,
      label: "B Oteli Pilot Başlangıç",
      measuredAtDate: "2026-12-01" as const,
      pilotStatus: "BASELINE" as const,
      fbWasteRateBps: 650,
      energyCostPerOccupiedRoomMinor: 13_000,
      adrMinor: 280_000,
      revparMinor: 196_000,
      monthCloseDurationMinutes: 360,
      parallelRunMatchRateBps: 0,
      rollbackPlanReady: true,
      rollbackTriggerNotes: "Eski sistem salt-okunur modda tutulur.",
      version: 1
    }
  ],
  feedbacks: [
    {
      id: "fb-pilot-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      authorUserId: USER_A_DESK,
      roleCode: "FRONT_DESK" as const,
      moduleCode: "PMS",
      severity: "INFO" as const,
      rating: 5 as const,
      comment:
        "Sürükle-bırak oda takvimi ve klavye kısayolları yoğun check-in saatinde çok hızlandırdı.",
      status: "TRIAGED" as const,
      createdAtUtc: "2026-12-26T14:20:00.000Z"
    },
    {
      id: "fb-pilot-2",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      authorUserId: USER_A_ACCOUNTANT,
      roleCode: "ACCOUNTANT" as const,
      moduleCode: "FINANCE",
      severity: "IMPROVEMENT" as const,
      rating: 4 as const,
      comment:
        "Mizan satırından kaynak adisyona tek tıkla inmek ay sonu kapanışını 8 saatten 2 saatin altına düşürdü.",
      status: "OPEN" as const,
      createdAtUtc: "2026-12-27T09:10:00.000Z"
    }
  ],
  resetLogs: [
    {
      id: "demo-rst-a1-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      triggeredByUserId: USER_A_ADMIN,
      triggeredAtUtc: "2026-12-27T08:00:00.000Z",
      monthsGenerated: 12,
      totalReservationsSeeded: 794,
      totalFolioEntriesSeeded: 2382,
      status: "COMPLETED" as const
    }
  ],
  demoLeads: [
    {
      id: "lead-a1-1",
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      hotelName: "Akdeniz Yıldızı Resort",
      contactName: "Selin Kaya",
      contactEmail: "selin@akdenizyildizi.example",
      contactPhone: "+90 532 000 11 22",
      roomCount: 85,
      interestedPackage: "KURUMSAL" as const,
      notes: "RMS ve enerji kaçak radarı için 7 dakikalık canlı demo talep edildi.",
      status: "DEMO_SCHEDULED" as const,
      createdAtUtc: "2026-12-26T11:30:00.000Z"
    }
  ]
};
