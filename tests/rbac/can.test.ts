import { describe, expect, it } from "vitest";
import { assertCan, can, evaluateCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS, ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import { PHASE2_SEED } from "@/data/seed";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const TENANT_B = PHASE2_SEED.tenants[1]!.id;
const PROP_A1 = PHASE2_SEED.properties[0]!.id;
const PROP_A2 = PHASE2_SEED.properties[1]!.id;
const DEPT_FO = PHASE2_SEED.departments[0]!.id;
const DEPT_HK = PHASE2_SEED.departments[1]!.id;

function makeSubject(
  role: keyof typeof ROLE_TEMPLATES,
  overrides: Partial<AuthSubject> = {}
): AuthSubject {
  return {
    userId: "u-1",
    tenantId: TENANT_A,
    propertyId: PROP_A1,
    departmentId: DEPT_FO,
    activeShiftId: "shift-1",
    roleCode: role,
    grants: ROLE_TEMPLATES[role].grants,
    isActive: true,
    ...overrides
  };
}

describe("RBAC + ABAC can() motoru", () => {
  it("rol-izin matrisi: FRONT_DESK check-in yapabilir ama gün sonu kapatamaz", () => {
    const fd = makeSubject("FRONT_DESK");
    expect(
      can(fd, PERMISSIONS.PMS_FRONT_DESK_CHECKIN, { tenantId: TENANT_A, propertyId: PROP_A1 })
    ).toBe(true);
    expect(
      can(fd, PERMISSIONS.FINANCE_CLOSE_DAY, { tenantId: TENANT_A, propertyId: PROP_A1 })
    ).toBe(false);
  });

  it("ABAC tutar limiti: FRONT_DESK 500 TL'ye kadar override yapabilir, üstünü yapamaz", () => {
    const fd = makeSubject("FRONT_DESK");
    expect(
      can(fd, PERMISSIONS.FOLIO_CHARGE_OVERRIDE, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        departmentId: DEPT_FO,
        amountMinor: 50_000
      })
    ).toBe(true);
    expect(
      evaluateCan(fd, PERMISSIONS.FOLIO_CHARGE_OVERRIDE, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        departmentId: DEPT_FO,
        amountMinor: 50_001
      }).reason
    ).toBe("ABAC_AMOUNT_LIMIT_EXCEEDED");
  });

  it("ABAC departman, vardiya ve tesis koşullarını denetler", () => {
    const fd = makeSubject("FRONT_DESK");
    expect(
      can(fd, PERMISSIONS.FOLIO_CHARGE_OVERRIDE, {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        departmentId: DEPT_HK,
        amountMinor: 10_000
      })
    ).toBe(false);

    const noShift = makeSubject("FRONT_DESK", { activeShiftId: null });
    expect(
      can(noShift, PERMISSIONS.PMS_FRONT_DESK_CHECKIN, {
        tenantId: TENANT_A,
        propertyId: PROP_A1
      })
    ).toBe(false);

    expect(
      can(fd, PERMISSIONS.PMS_FRONT_DESK_CHECKIN, {
        tenantId: TENANT_A,
        propertyId: PROP_A2
      })
    ).toBe(false);
  });

  it("farklı kiracı kaynağına erişimi her zaman reddeder", () => {
    const admin = makeSubject("TENANT_ADMIN");
    expect(
      evaluateCan(admin, PERMISSIONS.TENANT_PROPERTY_READ, { tenantId: TENANT_B }).reason
    ).toBe("TENANT_ISOLATION_DENIED");
    expect(() =>
      assertCan(admin, PERMISSIONS.TENANT_PROPERTY_READ, { tenantId: TENANT_B })
    ).toThrow();
  });
});
