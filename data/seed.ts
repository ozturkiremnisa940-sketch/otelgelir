import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import type { PropertySettingsValue } from "@/domain/auth/types";
import type { UUID } from "@/domain/shared/types";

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
