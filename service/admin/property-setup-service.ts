import { previewCsvImport } from "@/domain/admin/csv-import";
import {
  clonePropertyTemplate,
  validatePropertyWizardConfig
} from "@/domain/admin/property-wizard";
import type { CsvImportKind, CsvImportPreview, PropertyWizardConfig } from "@/domain/admin/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";

export interface MultiPropertySummaryItem {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly propertyCode: string;
  readonly propertyName: string;
  readonly roomTypesCount: number;
  readonly roomsCount: number;
  readonly departmentsCount: number;
  readonly currency: string;
  readonly timeZone: string;
}

export class InMemoryPropertySetupService {
  private readonly configs = new Map<string, PropertyWizardConfig>();

  constructor(private readonly auditStore: InMemoryAuditStore) {}

  private key(tenantId: UUID, propertyId: UUID): string {
    return `${tenantId}:${propertyId}`;
  }

  seed(configs: readonly PropertyWizardConfig[]): void {
    for (const cfg of configs) {
      this.configs.set(this.key(cfg.tenantId, cfg.propertyId), cfg);
    }
  }

  listMultiPropertySummary(
    subject: AuthSubject,
    tenantId: UUID
  ): readonly MultiPropertySummaryItem[] {
    assertCan(subject, PERMISSIONS.TENANT_PROPERTY_READ, { tenantId });

    const items: MultiPropertySummaryItem[] = [];
    for (const cfg of this.configs.values()) {
      if (cfg.tenantId !== tenantId) continue;
      items.push({
        tenantId: cfg.tenantId,
        propertyId: cfg.propertyId,
        propertyCode: cfg.propertyCode,
        propertyName: cfg.propertyName,
        roomTypesCount: cfg.roomTypes.length,
        roomsCount: cfg.rooms.length,
        departmentsCount: cfg.departments.length,
        currency: cfg.policies.currency,
        timeZone: cfg.policies.timeZone
      });
    }
    return items;
  }

  saveWizardConfig(
    subject: AuthSubject,
    config: PropertyWizardConfig,
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): PropertyWizardConfig {
    assertCan(subject, PERMISSIONS.TENANT_SETTINGS_UPDATE, {
      tenantId: config.tenantId,
      propertyId: config.propertyId
    });

    const errors = validatePropertyWizardConfig(config);
    if (errors.length > 0) {
      throw new Error(`Tesis sihirbazı doğrulama hatası: ${errors.join(" | ")}`);
    }

    const k = this.key(config.tenantId, config.propertyId);
    const prev = this.configs.get(k);
    this.configs.set(k, config);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: config.tenantId,
      propertyId: config.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.property.wizard_saved",
      resourceType: "property_wizard",
      resourceId: config.propertyId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: prev
        ? {
            roomTypes: prev.roomTypes.length,
            rooms: prev.rooms.length,
            departments: prev.departments.length
          }
        : null,
      afterState: {
        roomTypes: config.roomTypes.length,
        rooms: config.rooms.length,
        departments: config.departments.length
      },
      createdAt: now
    });

    return config;
  }

  cloneFromProperty(
    subject: AuthSubject,
    tenantId: UUID,
    sourcePropertyId: UUID,
    target: {
      propertyId: UUID;
      propertyCode: string;
      propertyName: string;
      includeRooms?: boolean;
    },
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): PropertyWizardConfig {
    assertCan(subject, PERMISSIONS.TENANT_PROPERTY_MANAGE, { tenantId });

    const source = this.configs.get(this.key(tenantId, sourcePropertyId));
    if (!source) {
      throw new Error("Kaynak tesis şablonu bulunamadı.");
    }

    const cloned = clonePropertyTemplate(source, target);
    this.configs.set(this.key(tenantId, cloned.propertyId), cloned);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: cloned.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.property.cloned_from_template",
      resourceType: "property",
      resourceId: cloned.propertyId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: {
        sourcePropertyId,
        propertyCode: cloned.propertyCode,
        roomTypesCount: cloned.roomTypes.length
      },
      createdAt: now
    });

    return cloned;
  }

  executeCsvImport(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    kind: CsvImportKind,
    csvText: string,
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): CsvImportPreview {
    assertCan(subject, PERMISSIONS.ADMIN_IMPORT_EXECUTE, {
      tenantId,
      propertyId
    });

    const preview = previewCsvImport(kind, csvText);
    if (preview.errorCount > 0) {
      throw new Error(
        `CSV içe aktarımında ${preview.errorCount} hatalı satır var; önce hataları düzeltin.`
      );
    }

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.csv.imported",
      resourceType: `csv_${kind.toLowerCase()}`,
      resourceId: propertyId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: { kind, importedRows: preview.validCount },
      createdAt: now
    });

    return preview;
  }
}
