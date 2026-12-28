import { describe, expect, it } from "vitest";
import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import type { AuthSubject } from "@/domain/rbac/can";
import { PHASE2_SEED, PHASE4_DEMO_DATA } from "@/data/seed";
import { InMemoryAuditStore, verifyAuditChain } from "@/service/audit/audit-log";
import { InMemoryUserManagementService } from "@/service/admin/user-management-service";
import { InMemoryApprovalService } from "@/service/admin/approval-service";
import { InMemoryNotificationService } from "@/service/admin/notification-service";
import { InMemoryPropertySetupService } from "@/service/admin/property-setup-service";
import { InMemoryPlatformService } from "@/service/admin/platform-service";
import {
  diffAuditStates,
  exportAuditLogsCsv,
  queryAuditLogs
} from "@/service/admin/audit-query-service";

function makeSubject(overrides: Partial<AuthSubject> = {}): AuthSubject {
  const tenantId = PHASE2_SEED.tenants[0]!.id;
  const propertyId = PHASE2_SEED.properties[0]!.id;
  return {
    userId: PHASE4_DEMO_DATA.users[0]!.userId,
    tenantId,
    propertyId,
    departmentId: null,
    activeShiftId: "shift-1",
    roleCode: "TENANT_ADMIN",
    grants: ROLE_TEMPLATES.TENANT_ADMIN.grants,
    isActive: true,
    ...overrides
  };
}

const META = { ipAddress: "127.0.0.1", userAgent: "vitest" };

describe("Faz 4 Servisler: Yetki, Tenant İzolasyonu ve Audit Log", () => {
  it("kullanıcı davet, rol atama ve pasifleştirme işlemleri audit log üretir ve kiracı izolasyonunu korur", () => {
    const audit = new InMemoryAuditStore();
    const userSvc = new InMemoryUserManagementService(audit);
    userSvc.seed(PHASE4_DEMO_DATA.users);

    const admin = makeSubject();
    const otherTenantAdmin = makeSubject({ tenantId: PHASE2_SEED.tenants[1]!.id });

    // Başka kiracı listeyi okuyamaz
    expect(() => userSvc.listUsers(otherTenantAdmin, admin.tenantId)).toThrow(/Yetkisiz/);

    const invited = userSvc.inviteUser(
      admin,
      admin.tenantId,
      {
        userId: "14000000-0000-4000-8000-000000000099",
        email: "yeni@anadoluhotels.example",
        fullName: "Ece Aydın",
        propertyId: admin.propertyId!,
        propertyName: "Anadolu İstanbul Bosphorus",
        roleCode: "FRONT_DESK",
        departmentCode: "FO"
      },
      META
    );
    expect(invited.isActive).toBe(true);

    const deactivated = userSvc.deactivateUser(
      admin,
      admin.tenantId,
      invited.userId,
      "Deneme süresi sona erdi",
      META
    );
    expect(deactivated.isActive).toBe(false);

    const logs = audit.listByTenant(admin.tenantId);
    expect(logs.length).toBe(2);
    expect(verifyAuditChain(logs).valid).toBe(true);
  });

  it("onay servisi, bildirim merkezi, audit arama/diff ve CSV dışa aktarma çalışır", () => {
    const audit = new InMemoryAuditStore();
    const approvalSvc = new InMemoryApprovalService(audit);
    approvalSvc.seed(PHASE4_DEMO_DATA.approvals);

    const admin = makeSubject();
    const frontDesk = makeSubject({
      userId: PHASE4_DEMO_DATA.users[1]!.userId,
      roleCode: "FRONT_DESK",
      grants: ROLE_TEMPLATES.FRONT_DESK.grants
    });

    // Ön büro onay kararı veremez
    expect(() =>
      approvalSvc.decideRequest(
        frontDesk,
        admin.tenantId,
        PHASE4_DEMO_DATA.approvals[0]!.id,
        {
          approverUserId: frontDesk.userId,
          approverName: "Mehmet",
          decision: "APPROVE",
          reason: "Yetkisiz deneme"
        },
        META
      )
    ).toThrow(/Yetkisiz/);

    // Admin onaylar ve uygular
    const approved = approvalSvc.decideRequest(
      admin,
      admin.tenantId,
      PHASE4_DEMO_DATA.approvals[0]!.id,
      {
        approverUserId: admin.userId,
        approverName: "Ayşe Yılmaz",
        decision: "APPROVE",
        reason: "Yılbaşı fiyatı uygun."
      },
      META
    );
    expect(approved.status).toBe("APPROVED");

    const applied = approvalSvc.applyRequest(admin, admin.tenantId, approved.id, META);
    expect(applied.status).toBe("APPLIED");

    // Audit sorgu, diff ve CSV
    const found = queryAuditLogs(admin, admin.tenantId, audit, {
      action: "admin.approval.approved"
    });
    expect(found.length).toBe(1);
    const diffs = diffAuditStates(found[0]!.beforeState, found[0]!.afterState);
    expect(
      diffs.some(
        (d) => d.field === "status" && d.beforeValue === "PENDING" && d.afterValue === "APPROVED"
      )
    ).toBe(true);

    const csv = exportAuditLogsCsv(admin, admin.tenantId, audit);
    expect(csv).toContain("admin.approval.approved");

    // Bildirim merkezi
    const notifSvc = new InMemoryNotificationService();
    notifSvc.seed(PHASE4_DEMO_DATA.notifications);
    const unread = notifSvc.listForUser(admin, admin.tenantId, { unreadOnly: true });
    expect(unread.length).toBe(2);
    notifSvc.markAsRead(admin, admin.tenantId, unread[0]!.id);
    expect(notifSvc.listForUser(admin, admin.tenantId, { unreadOnly: true }).length).toBe(1);
  });

  it("tesis kurulumu, şablon kopyalama ve platform kiracı/modül yönetimi audit log'lu çalışır", () => {
    const audit = new InMemoryAuditStore();
    const setupSvc = new InMemoryPropertySetupService(audit);
    setupSvc.seed(PHASE4_DEMO_DATA.propertyConfigs);

    const admin = makeSubject();
    const summary = setupSvc.listMultiPropertySummary(admin, admin.tenantId);
    expect(summary.length).toBe(2);

    const cloned = setupSvc.cloneFromProperty(
      admin,
      admin.tenantId,
      admin.propertyId!,
      {
        propertyId: "11000000-0000-4000-8000-000000000055",
        propertyCode: "BOD-YAS",
        propertyName: "Anadolu Bodrum"
      },
      META
    );
    expect(cloned.propertyCode).toBe("BOD-YAS");

    const csvResult = setupSvc.executeCsvImport(
      admin,
      admin.tenantId,
      admin.propertyId!,
      "ROOM",
      PHASE4_DEMO_DATA.sampleCsv.ROOM,
      META
    );
    expect(csvResult.validCount).toBe(3);

    const platformSvc = new InMemoryPlatformService(audit);
    platformSvc.seed(PHASE4_DEMO_DATA.platformSubscriptions);
    const platformActor = {
      platformAdminId: "99000000-0000-4000-8000-000000000001",
      isPlatformAdmin: true as const
    };

    const newTenant = platformSvc.createTenant(
      platformActor,
      {
        tenantId: "30000000-0000-4000-8000-000000000003",
        tenantName: "Kapadokya Otelleri",
        tenantSlug: "kapadokya",
        plan: "STARTER",
        enabledModules: ["pms", "admin"]
      },
      META
    );
    expect(newTenant.plan).toBe("STARTER");

    const upgraded = platformSvc.updatePackageAndModules(
      platformActor,
      newTenant.tenantId,
      { plan: "PRO", enabledModules: ["pms", "pos", "finance", "admin"] },
      META
    );
    expect(upgraded.plan).toBe("PRO");
    expect(upgraded.enabledModules).toContain("finance");
  });
});
