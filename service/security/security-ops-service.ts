import { randomUUID } from "node:crypto";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import {
  buildDefaultSecurityHeaders,
  calculateKvkkNotificationDeadline,
  evaluateBackupRpoRto,
  evaluateDataRetentionStatus,
  evaluateSecurityPosture,
  formatRestoreDrillSummary,
  scanTextForSecrets
} from "@/domain/security/security-rules";
import type {
  BackupRestoreDrill,
  DataGovernanceRecord,
  PenTestFinding,
  SecretKeyVersion,
  SecurityIncident,
  ThreatAssessment
} from "@/domain/security/types";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";
import { InMemorySecretsManager } from "./crypto-kms";

export interface SecurityActor extends AuthSubject {
  readonly ipAddress?: string;
  readonly userAgent?: string;
}

export interface SecurityOpsSeedInput {
  readonly threats?: readonly ThreatAssessment[];
  readonly pentestFindings?: readonly PenTestFinding[];
  readonly keyVersions?: readonly SecretKeyVersion[];
  readonly restoreDrills?: readonly BackupRestoreDrill[];
  readonly incidents?: readonly SecurityIncident[];
  readonly dataGovernanceRecords?: readonly DataGovernanceRecord[];
}

/**
 * Faz 14 Güvenlik, Performans, Yedekleme, Olay Müdahale ve Veri Yönetişimi servisi.
 */
export class InMemorySecurityOpsService {
  private readonly threats: ThreatAssessment[] = [];
  private readonly pentestFindings: PenTestFinding[] = [];
  private readonly keyVersions: SecretKeyVersion[] = [];
  private readonly restoreDrills: BackupRestoreDrill[] = [];
  private readonly incidents: SecurityIncident[] = [];
  private readonly dataGovernanceRecords: DataGovernanceRecord[] = [];
  private readonly secretsManager = new InMemorySecretsManager();

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore,
    seed: SecurityOpsSeedInput = {}
  ) {
    if (seed.threats) this.threats.push(...seed.threats);
    if (seed.pentestFindings) this.pentestFindings.push(...seed.pentestFindings);
    if (seed.keyVersions) {
      this.keyVersions.push(...seed.keyVersions);
      for (const kv of seed.keyVersions) {
        if (kv.status === "ACTIVE") {
          this.secretsManager.registerInitialKey(
            kv.keyAlias,
            `seed-secret-${kv.keyAlias}-v${kv.version}`,
            kv.createdAtUtc
          );
        }
      }
    }
    if (seed.restoreDrills) this.restoreDrills.push(...seed.restoreDrills);
    if (seed.incidents) this.incidents.push(...seed.incidents);
    if (seed.dataGovernanceRecords) this.dataGovernanceRecords.push(...seed.dataGovernanceRecords);
  }

  getSecurityPosture(ctx: SecurityActor) {
    assertCan(ctx, PERMISSIONS.SECURITY_POSTURE_READ, {
      tenantId: ctx.tenantId,
      propertyId: ctx.propertyId
    });
    const posture = evaluateSecurityPosture(this.threats, this.pentestFindings);
    const headers = buildDefaultSecurityHeaders();
    const tenantKeys = this.keyVersions.filter(
      (k) => k.tenantId === ctx.tenantId && k.propertyId === ctx.propertyId
    );
    return {
      posture,
      threats: this.threats,
      pentestFindings: this.pentestFindings,
      securityHeaders: headers,
      keyVersions: tenantKeys
    };
  }

  scanConfigForSecrets(ctx: SecurityActor, sampleConfigText: string) {
    assertCan(ctx, PERMISSIONS.SECURITY_POSTURE_READ, {
      tenantId: ctx.tenantId,
      propertyId: ctx.propertyId
    });
    return scanTextForSecrets(sampleConfigText);
  }

  async rotateSecretKey(
    ctx: SecurityActor,
    input: {
      readonly propertyId: UUID;
      readonly keyAlias: string;
      readonly idempotencyKey: string;
      readonly nowUtc: string;
    }
  ): Promise<SecretKeyVersion> {
    assertCan(ctx, PERMISSIONS.SECURITY_KEY_ROTATE, {
      tenantId: ctx.tenantId,
      propertyId: input.propertyId
    });

    const { body } = await executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: ctx.tenantId,
        idempotencyKey: input.idempotencyKey,
        requestBody: input
      },
      async () => {
        const existingActive = this.keyVersions.find(
          (k) =>
            k.tenantId === ctx.tenantId &&
            k.propertyId === input.propertyId &&
            k.keyAlias === input.keyAlias &&
            k.status === "ACTIVE"
        );
        if (!existingActive) {
          throw new Error(`Döndürülecek aktif anahtar bulunamadı: ${input.keyAlias}`);
        }

        const rotated = this.secretsManager.rotateKey(input.keyAlias, input.nowUtc);
        const idx = this.keyVersions.findIndex((k) => k.id === existingActive.id);
        this.keyVersions[idx] = {
          ...existingActive,
          status: "ROTATED",
          rotatedAtUtc: input.nowUtc
        };

        const expiresDate = new Date(
          Date.parse(input.nowUtc) + 90 * 24 * 60 * 60 * 1000
        ).toISOString();
        const created: SecretKeyVersion = {
          id: randomUUID(),
          tenantId: ctx.tenantId,
          propertyId: input.propertyId,
          keyAlias: input.keyAlias,
          version: rotated.newMaterial.version,
          algorithm: existingActive.algorithm,
          status: "ACTIVE",
          createdAtUtc: input.nowUtc,
          rotatedAtUtc: null,
          expiresAtUtc: expiresDate
        };
        this.keyVersions.push(created);

        await this.auditStore.append({
          tenantId: ctx.tenantId,
          propertyId: input.propertyId,
          actorUserId: ctx.userId,
          actorType: "USER",
          action: "security.key.rotated",
          resourceType: "security_key_versions",
          resourceId: created.id,
          ipAddress: ctx.ipAddress ?? "127.0.0.1",
          userAgent: ctx.userAgent ?? "security-ops",
          beforeState: { version: existingActive.version, status: "ACTIVE" },
          afterState: { version: created.version, status: "ACTIVE" }
        });

        return { status: 201, body: created };
      }
    );

    return body;
  }

  listRestoreDrills(ctx: SecurityActor, propertyId: UUID): readonly BackupRestoreDrill[] {
    if (ctx.propertyId !== propertyId) {
      throw new Error("Farklı tesis için yedekleme tatbikatı listelenemez.");
    }
    assertCan(ctx, PERMISSIONS.SECURITY_POSTURE_READ, { tenantId: ctx.tenantId, propertyId });
    return this.restoreDrills.filter(
      (d) => d.tenantId === ctx.tenantId && d.propertyId === propertyId
    );
  }

  async executeRestoreDrill(
    ctx: SecurityActor,
    input: {
      readonly propertyId: UUID;
      readonly backupId: string;
      readonly backupType: "FULL" | "WAL_PITR";
      readonly pointInTimeUtc: string;
      readonly rpoMinutes: number;
      readonly rtoMinutes: number;
      readonly durationSeconds: number;
      readonly verifiedRecordsCount: number;
      readonly idempotencyKey: string;
      readonly nowUtc: string;
    }
  ): Promise<BackupRestoreDrill> {
    assertCan(ctx, PERMISSIONS.SECURITY_BACKUP_DRILL, {
      tenantId: ctx.tenantId,
      propertyId: input.propertyId
    });

    const { body } = await executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: ctx.tenantId,
        idempotencyKey: input.idempotencyKey,
        requestBody: input
      },
      async () => {
        const evalResult = evaluateBackupRpoRto(input.rpoMinutes, input.rtoMinutes);
        const status = evalResult.passed ? "PASSED" : "FAILED";
        const draft: BackupRestoreDrill = {
          id: randomUUID(),
          tenantId: ctx.tenantId,
          propertyId: input.propertyId,
          backupId: input.backupId,
          backupType: input.backupType,
          pointInTimeUtc: input.pointInTimeUtc,
          rpoMinutes: input.rpoMinutes,
          rtoMinutes: input.rtoMinutes,
          durationSeconds: input.durationSeconds,
          verifiedRecordsCount: input.verifiedRecordsCount,
          status,
          executedByUserId: ctx.userId,
          executedAtUtc: input.nowUtc,
          reportSummary: ""
        };
        const finalized: BackupRestoreDrill = {
          ...draft,
          reportSummary: formatRestoreDrillSummary(draft)
        };
        this.restoreDrills.push(finalized);

        await this.auditStore.append({
          tenantId: ctx.tenantId,
          propertyId: input.propertyId,
          actorUserId: ctx.userId,
          actorType: "USER",
          action: "security.backup.restore_drill",
          resourceType: "backup_restore_drills",
          resourceId: finalized.id,
          ipAddress: ctx.ipAddress ?? "127.0.0.1",
          userAgent: ctx.userAgent ?? "security-ops",
          afterState: {
            backupId: finalized.backupId,
            status: finalized.status,
            durationSeconds: finalized.durationSeconds,
            rpoMinutes: finalized.rpoMinutes,
            rtoMinutes: finalized.rtoMinutes
          }
        });

        return { status: 201, body: finalized };
      }
    );

    return body;
  }

  listIncidents(ctx: SecurityActor, propertyId: UUID): readonly SecurityIncident[] {
    assertCan(ctx, PERMISSIONS.SECURITY_POSTURE_READ, { tenantId: ctx.tenantId, propertyId });
    return this.incidents.filter((i) => i.tenantId === ctx.tenantId && i.propertyId === propertyId);
  }

  async reportIncident(
    ctx: SecurityActor,
    input: {
      readonly propertyId: UUID;
      readonly title: string;
      readonly severity: SecurityIncident["severity"];
      readonly detectedAtUtc: string;
      readonly kvkkBreachNotificationRequired: boolean;
      readonly containmentNotes: string;
      readonly idempotencyKey: string;
    }
  ): Promise<SecurityIncident> {
    assertCan(ctx, PERMISSIONS.SECURITY_INCIDENT_MANAGE, {
      tenantId: ctx.tenantId,
      propertyId: input.propertyId
    });

    const { body } = await executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: ctx.tenantId,
        idempotencyKey: input.idempotencyKey,
        requestBody: input
      },
      async () => {
        const kvkkDeadlineUtc = input.kvkkBreachNotificationRequired
          ? calculateKvkkNotificationDeadline(input.detectedAtUtc).deadlineUtc
          : null;

        const incident: SecurityIncident = {
          id: randomUUID(),
          tenantId: ctx.tenantId,
          propertyId: input.propertyId,
          title: input.title,
          severity: input.severity,
          status: "DETECTED",
          detectedAtUtc: input.detectedAtUtc,
          kvkkBreachNotificationRequired: input.kvkkBreachNotificationRequired,
          kvkkDeadlineUtc,
          kvkkNotifiedAtUtc: null,
          containmentNotes: input.containmentNotes,
          version: 1
        };
        this.incidents.push(incident);

        await this.auditStore.append({
          tenantId: ctx.tenantId,
          propertyId: input.propertyId,
          actorUserId: ctx.userId,
          actorType: "USER",
          action: "security.incident.reported",
          resourceType: "security_incidents",
          resourceId: incident.id,
          ipAddress: ctx.ipAddress ?? "127.0.0.1",
          userAgent: ctx.userAgent ?? "security-ops",
          afterState: {
            title: incident.title,
            severity: incident.severity,
            kvkkBreachNotificationRequired: incident.kvkkBreachNotificationRequired,
            kvkkDeadlineUtc: incident.kvkkDeadlineUtc
          }
        });

        return { status: 201, body: incident };
      }
    );

    return body;
  }

  async markKvkkNotified(
    ctx: SecurityActor,
    input: {
      readonly propertyId: UUID;
      readonly incidentId: UUID;
      readonly expectedVersion: number;
      readonly notifiedAtUtc: string;
      readonly containmentNotes: string;
    }
  ): Promise<SecurityIncident> {
    assertCan(ctx, PERMISSIONS.SECURITY_INCIDENT_MANAGE, {
      tenantId: ctx.tenantId,
      propertyId: input.propertyId
    });

    const idx = this.incidents.findIndex(
      (i) =>
        i.id === input.incidentId &&
        i.tenantId === ctx.tenantId &&
        i.propertyId === input.propertyId
    );
    if (idx < 0) {
      throw new Error("Güvenlik olayı bulunamadı.");
    }
    const existing = this.incidents[idx]!;
    assertExpectedVersion("security_incidents", existing, input.expectedVersion);

    const updated: SecurityIncident = {
      ...existing,
      status: "CONTAINED",
      kvkkNotifiedAtUtc: input.notifiedAtUtc,
      containmentNotes: input.containmentNotes,
      version: existing.version + 1
    };
    this.incidents[idx] = updated;

    await this.auditStore.append({
      tenantId: ctx.tenantId,
      propertyId: input.propertyId,
      actorUserId: ctx.userId,
      actorType: "USER",
      action: "security.incident.kvkk_notified",
      resourceType: "security_incidents",
      resourceId: updated.id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
      beforeState: { status: existing.status, kvkkNotifiedAtUtc: existing.kvkkNotifiedAtUtc },
      afterState: { status: updated.status, kvkkNotifiedAtUtc: updated.kvkkNotifiedAtUtc }
    });

    return updated;
  }

  listDataGovernanceRecords(ctx: SecurityActor, propertyId: UUID, referenceUtc: string) {
    assertCan(ctx, PERMISSIONS.SECURITY_POSTURE_READ, { tenantId: ctx.tenantId, propertyId });
    return this.dataGovernanceRecords
      .filter((r) => r.tenantId === ctx.tenantId && r.propertyId === propertyId)
      .map((record) => ({
        ...record,
        retentionStatus: evaluateDataRetentionStatus(record, referenceUtc)
      }));
  }

  async recordDataPurge(
    ctx: SecurityActor,
    input: {
      readonly propertyId: UUID;
      readonly recordId: UUID;
      readonly purgedAtUtc: string;
    }
  ): Promise<DataGovernanceRecord> {
    assertCan(ctx, PERMISSIONS.SECURITY_DATA_GOVERNANCE, {
      tenantId: ctx.tenantId,
      propertyId: input.propertyId
    });

    const idx = this.dataGovernanceRecords.findIndex(
      (r) =>
        r.id === input.recordId && r.tenantId === ctx.tenantId && r.propertyId === input.propertyId
    );
    if (idx < 0) {
      throw new Error("Veri yönetişimi kaydı bulunamadı.");
    }
    const existing = this.dataGovernanceRecords[idx]!;
    if (existing.legalHold) {
      throw new Error("Yasal saklama (legal hold) altındaki veri imha edilemez.");
    }

    const nextReview = new Date(
      Date.parse(input.purgedAtUtc) + existing.retentionDays * 24 * 60 * 60 * 1000
    ).toISOString();

    const updated: DataGovernanceRecord = {
      ...existing,
      lastPurgedAtUtc: input.purgedAtUtc,
      nextReviewAtUtc: nextReview
    };
    this.dataGovernanceRecords[idx] = updated;

    await this.auditStore.append({
      tenantId: ctx.tenantId,
      propertyId: input.propertyId,
      actorUserId: ctx.userId,
      actorType: "USER",
      action: "security.data_governance.purged",
      resourceType: "data_governance_records",
      resourceId: updated.id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
      beforeState: { lastPurgedAtUtc: existing.lastPurgedAtUtc },
      afterState: {
        lastPurgedAtUtc: updated.lastPurgedAtUtc,
        destructionMethod: updated.destructionMethod
      }
    });

    return updated;
  }
}
