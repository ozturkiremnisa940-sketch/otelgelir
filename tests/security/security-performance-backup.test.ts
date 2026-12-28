import { describe, expect, it } from "vitest";
import { PHASE2_SEED, PHASE14_DEMO_DATA } from "@/data/seed";
import { ROLE_TEMPLATES } from "@/domain/rbac/permissions";
import {
  buildDefaultSecurityHeaders,
  calculateKvkkNotificationDeadline,
  evaluateBackupRpoRto,
  evaluateDataRetentionStatus,
  evaluateSecurityPosture,
  evaluateSloCompliance,
  scanTextForSecrets
} from "@/domain/security/security-rules";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import {
  decryptAtRest,
  encryptAtRest,
  InMemorySecretsManager
} from "@/service/security/crypto-kms";
import { ObservabilityCollector, TtlReadCache } from "@/service/security/observability";
import {
  InMemorySecurityOpsService,
  type SecurityActor
} from "@/service/security/security-ops-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const _TENANT_B = PHASE2_SEED.tenants[1]!.id;
const PROP_A1 = PHASE2_SEED.properties[0]!.id;
const PROP_B1 = PHASE2_SEED.properties[2]!.id;

const tenantAdminActor: SecurityActor = {
  userId: PHASE2_SEED.users[0]!.id,
  tenantId: TENANT_A,
  propertyId: PROP_A1,
  departmentId: null,
  activeShiftId: null,
  roleCode: "TENANT_ADMIN",
  grants: ROLE_TEMPLATES.TENANT_ADMIN.grants,
  isActive: true,
  ipAddress: "127.0.0.1",
  userAgent: "vitest"
};

const housekeepingActor: SecurityActor = {
  userId: "u-hk-sec-1",
  tenantId: TENANT_A,
  propertyId: PROP_A1,
  departmentId: "dep-hk",
  activeShiftId: null,
  roleCode: "HOUSEKEEPING",
  grants: ROLE_TEMPLATES.HOUSEKEEPING.grants,
  isActive: true,
  ipAddress: "127.0.0.1",
  userAgent: "vitest"
};

function createService() {
  const auditStore = new InMemoryAuditStore();
  const idempotencyStore = new InMemoryIdempotencyStore();
  const service = new InMemorySecurityOpsService(auditStore, idempotencyStore, {
    threats: PHASE14_DEMO_DATA.threats,
    pentestFindings: PHASE14_DEMO_DATA.pentestFindings,
    keyVersions: PHASE14_DEMO_DATA.keyVersions,
    restoreDrills: PHASE14_DEMO_DATA.restoreDrills,
    incidents: PHASE14_DEMO_DATA.incidents,
    dataGovernanceRecords: PHASE14_DEMO_DATA.dataGovernanceRecords
  });
  return { service, auditStore };
}

describe("Faz 14: Güvenlik, Performans, Yedekleme ve Veri Yönetişimi", () => {
  it("STRIDE ve sızma testi kabulü: açık CRITICAL veya HIGH güvenlik açığı yoktur", () => {
    const result = evaluateSecurityPosture(
      PHASE14_DEMO_DATA.threats,
      PHASE14_DEMO_DATA.pentestFindings
    );
    expect(result.openCriticalCount).toBe(0);
    expect(result.openHighCount).toBe(0);
    expect(result.acceptancePassed).toBe(true);
  });

  it("OWASP güvenlik başlıkları ve secret tarayıcısı beklenen kontrolleri uygular", () => {
    const headers = buildDefaultSecurityHeaders().map((h) => h.header);
    expect(headers).toContain("Content-Security-Policy");
    expect(headers).toContain("Strict-Transport-Security");
    expect(headers).toContain("X-Frame-Options");
    expect(headers).toContain("X-Content-Type-Options");

    const sampleLeak = [
      'const safe = "hello";',
      'const AUTH_SECRET = "super-secret-value-123456";',
      "const aws = 'AKIAIOSFODNN7EXAMPLE';"
    ].join("\n");
    const findings = scanTextForSecrets(sampleLeak);
    expect(findings).toHaveLength(2);
    expect(findings[0]!.maskedPreview).not.toContain("super-secret-value-123456");
    expect(findings[1]!.severity).toBe("CRITICAL");
  });

  it("AES-256-GCM beklemede şifreleme ve sıfır kesintili anahtar döndürme çalışır", async () => {
    const kms = new InMemorySecretsManager();
    const v1 = kms.registerInitialKey(
      "folio-pii",
      "master-secret-v1-32-chars-minimum",
      "2026-12-27T00:00:00.000Z"
    );
    const envelopeV1 = encryptAtRest("12345678901", v1.rawSecret, v1.keyAlias, v1.version);
    expect(decryptAtRest(envelopeV1, v1.rawSecret)).toBe("12345678901");

    const rotated = kms.rotateKey("folio-pii", "2026-12-27T01:00:00.000Z");
    expect(rotated.newMaterial.version).toBe(2);
    const reencrypted = kms.reencryptEnvelope(envelopeV1);
    expect(reencrypted.keyVersion).toBe(2);
    expect(decryptAtRest(reencrypted, rotated.newMaterial.rawSecret)).toBe("12345678901");

    const { service, auditStore } = createService();
    const keyRow = await service.rotateSecretKey(tenantAdminActor, {
      propertyId: PROP_A1,
      keyAlias: "folio-pii-aes",
      idempotencyKey: "rot-1",
      nowUtc: "2026-12-27T02:00:00.000Z"
    });
    expect(keyRow.version).toBe(2);
    expect(auditStore.listByTenant(TENANT_A).some((a) => a.action === "security.key.rotated")).toBe(
      true
    );
  });

  it("SLO hedefleri (p95 < 500ms, erişilebilirlik >= %99,9), cache ve alarm kuralları doğrulanır", () => {
    const collector = new ObservabilityCollector();
    for (let i = 0; i < 1000; i++) {
      collector.recordApiCall({
        endpointGroup: "reservations",
        durationMs: 120 + (i % 80),
        failed: false,
        tenantId: TENANT_A,
        operationName: "POST /reservations",
        nowUtc: "2026-12-27T10:00:00.000Z"
      });
    }
    const slo = collector.getSloSummary("reservations");
    expect(slo.p95Ms).toBeLessThan(500);
    expect(slo.availabilityPct).toBeGreaterThanOrEqual(99.9);
    expect(slo.compliant).toBe(true);
    expect(
      collector.evaluateSystemAlerts("reservations", 4, "2026-12-27T10:01:00.000Z")
    ).toHaveLength(0);

    const breachSlo = evaluateSloCompliance("slow-api", [600, 750, 800], 10);
    expect(breachSlo.compliant).toBe(false);

    const cache = new TtlReadCache<string>();
    cache.set("k1", "val", 1000, 100);
    expect(cache.get("k1", 500)).toBe("val");
    expect(cache.get("k1", 1200)).toBeNull();
  });

  it("yedekleme, PITR ve restore tatbikatı RPO <= 15dk, RTO <= 2 saat hedeflerini süresiyle raporlar", async () => {
    expect(evaluateBackupRpoRto(15, 120).passed).toBe(true);
    expect(evaluateBackupRpoRto(16, 120).passed).toBe(false);
    expect(evaluateBackupRpoRto(10, 121).passed).toBe(false);

    const { service, auditStore } = createService();
    const drill = await service.executeRestoreDrill(tenantAdminActor, {
      propertyId: PROP_A1,
      backupId: "bkp-pitr-test-01",
      backupType: "WAL_PITR",
      pointInTimeUtc: "2026-12-27T08:45:00.000Z",
      rpoMinutes: 4,
      rtoMinutes: 8,
      durationSeconds: 455,
      verifiedRecordsCount: 16200,
      idempotencyKey: "drill-idem-1",
      nowUtc: "2026-12-27T09:00:00.000Z"
    });
    expect(drill.status).toBe("PASSED");
    expect(drill.reportSummary).toContain("Süre 455 sn");
    expect(
      auditStore.listByTenant(TENANT_A).some((a) => a.action === "security.backup.restore_drill")
    ).toBe(true);
  });

  it("olay müdahale ve KVKK 72 saat ihlal bildirimi akışı çalışır", async () => {
    const deadline = calculateKvkkNotificationDeadline("2026-12-27T10:00:00.000Z");
    expect(deadline.hoursLimit).toBe(72);
    expect(deadline.deadlineUtc).toBe("2026-12-30T10:00:00.000Z");

    const { service, auditStore } = createService();
    const incident = await service.reportIncident(tenantAdminActor, {
      propertyId: PROP_A1,
      title: "Yetkisiz Dışa Aktarma Denemesi",
      severity: "SEV1",
      detectedAtUtc: "2026-12-27T10:00:00.000Z",
      kvkkBreachNotificationRequired: true,
      containmentNotes: "İlgili API anahtarı iptal edildi.",
      idempotencyKey: "inc-idem-1"
    });
    expect(incident.kvkkDeadlineUtc).toBe("2026-12-30T10:00:00.000Z");

    const notified = await service.markKvkkNotified(tenantAdminActor, {
      propertyId: PROP_A1,
      incidentId: incident.id,
      expectedVersion: 1,
      notifiedAtUtc: "2026-12-27T14:00:00.000Z",
      containmentNotes: "KVK Kurumu portalından bildirim iletildi."
    });
    expect(notified.status).toBe("CONTAINED");
    expect(notified.version).toBe(2);
    expect(
      auditStore.listByTenant(TENANT_A).some((a) => a.action === "security.incident.kvkk_notified")
    ).toBe(true);
  });

  it("veri sınıflandırma, saklama ve legal hold korumasını uygular; RBAC ve tenant izolasyonunu zorlar", async () => {
    const { service } = createService();
    const gov = service.listDataGovernanceRecords(
      tenantAdminActor,
      PROP_A1,
      "2027-03-01T00:00:00.000Z"
    );
    expect(gov).toHaveLength(2);
    expect(
      evaluateDataRetentionStatus(
        PHASE14_DEMO_DATA.dataGovernanceRecords[1]!,
        "2028-01-01T00:00:00.000Z"
      )
    ).toBe("LEGAL_HOLD");

    await expect(
      service.recordDataPurge(tenantAdminActor, {
        propertyId: PROP_A1,
        recordId: "dg-a1-2",
        purgedAtUtc: "2027-03-01T00:00:00.000Z"
      })
    ).rejects.toThrow("legal hold");

    await expect(
      service.executeRestoreDrill(housekeepingActor, {
        propertyId: PROP_A1,
        backupId: "bkp-x",
        backupType: "FULL",
        pointInTimeUtc: "2026-12-27T00:00:00.000Z",
        rpoMinutes: 5,
        rtoMinutes: 10,
        durationSeconds: 300,
        verifiedRecordsCount: 100,
        idempotencyKey: "hk-deny",
        nowUtc: "2026-12-27T00:00:00.000Z"
      })
    ).rejects.toThrow();

    expect(() => service.listRestoreDrills(tenantAdminActor, PROP_B1)).toThrow();
  });
});
