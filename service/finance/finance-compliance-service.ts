import { randomUUID } from "node:crypto";
import {
  buildEDefterExportPackage,
  calculateTaxMinorFromRule,
  computeUsaliStatement,
  isWithinLegalRetention,
  resolveEffectiveTaxRule
} from "@/domain/finance/finance-rules";
import type {
  EInvoiceDocument,
  EInvoiceEnvironment,
  EInvoiceProfile,
  KvkkConsent,
  KvkkRequest,
  KvkkRequestType,
  RetentionPolicy,
  TaxRule,
  TaxRuleType,
  UsaliMapping,
  UsaliSection,
  UsaliStatement
} from "@/domain/finance/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryFinanceLedgerService } from "@/service/finance/finance-ledger-service";

export interface EInvoiceIntegratorAdapter {
  sendDocument(doc: EInvoiceDocument): Promise<{
    readonly status: "SENT" | "ACCEPTED" | "FAILED";
    readonly errorMessage?: string;
  }>;
  checkStatus(doc: EInvoiceDocument): Promise<"SENT" | "ACCEPTED" | "REJECTED">;
}

export class SimulatedEInvoiceAdapter implements EInvoiceIntegratorAdapter {
  constructor(private readonly failFirstAttempts = 0) {}

  async sendDocument(doc: EInvoiceDocument): Promise<{
    readonly status: "SENT" | "ACCEPTED" | "FAILED";
    readonly errorMessage?: string;
  }> {
    if (doc.retryCount < this.failFirstAttempts) {
      return {
        status: "FAILED",
        errorMessage: "Özel entegratör geçici zaman aşımı (simülasyon)"
      };
    }
    return { status: "SENT" };
  }

  async checkStatus(doc: EInvoiceDocument): Promise<"SENT" | "ACCEPTED" | "REJECTED"> {
    return doc.status === "SENT" ? "ACCEPTED" : "SENT";
  }
}

export class InMemoryFinanceComplianceService {
  private readonly usaliMappings = new Map<string, UsaliMapping>();
  private readonly taxRules = new Map<string, TaxRule>();
  private readonly einvoices = new Map<string, EInvoiceDocument>();
  private readonly consents = new Map<string, KvkkConsent>();
  private readonly retentionPolicies = new Map<string, RetentionPolicy>();
  private readonly kvkkRequests = new Map<string, KvkkRequest>();

  constructor(
    private readonly ledgerService: InMemoryFinanceLedgerService,
    private readonly auditStore: InMemoryAuditStore,
    private readonly eInvoiceAdapter: EInvoiceIntegratorAdapter = new SimulatedEInvoiceAdapter()
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  upsertUsaliMapping(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly accountCode: string;
      readonly usaliSection: UsaliSection;
      readonly labelTr: string;
      readonly labelEn: string;
    }
  ): UsaliMapping {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_USALI_MANAGE, { propertyId: input.propertyId });

    const key = `${input.tenantId}:${input.propertyId}:${input.accountCode}`;
    const existing = this.usaliMappings.get(key);
    const mapping: UsaliMapping = {
      id: existing?.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      accountCode: input.accountCode,
      usaliSection: input.usaliSection,
      labelTr: input.labelTr,
      labelEn: input.labelEn
    };
    this.usaliMappings.set(key, mapping);
    return mapping;
  }

  getUsaliStatement(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    currency: CurrencyCode = "TRY"
  ): UsaliStatement {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    const mappings = Array.from(this.usaliMappings.values()).filter(
      (m) => m.tenantId === tenantId && m.propertyId === propertyId
    );
    const entries = this.ledgerService.listJournalEntries(subject, tenantId, propertyId);
    return computeUsaliStatement(mappings, entries, currency);
  }

  upsertTaxRule(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly taxType: TaxRuleType;
      readonly category: string;
      readonly rateBps: number;
      readonly effectiveFrom: BusinessDate;
      readonly effectiveTo: BusinessDate | null;
    }
  ): TaxRule {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_TAX_MANAGE, { propertyId: input.propertyId });

    const rule: TaxRule = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      taxType: input.taxType,
      category: input.category,
      rateBps: input.rateBps,
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
      isActive: true
    };
    this.taxRules.set(rule.id, rule);
    return rule;
  }

  calculateTax(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly taxType: TaxRuleType;
      readonly category: string;
      readonly baseMinor: number;
      readonly currency: CurrencyCode;
      readonly businessDate: BusinessDate;
    }
  ): { readonly rule: TaxRule; readonly taxMinor: number } {
    this.assertScope(subject, input.tenantId, input.propertyId);
    const scopedRules = Array.from(this.taxRules.values()).filter(
      (r) => r.tenantId === input.tenantId && r.propertyId === input.propertyId
    );
    const rule = resolveEffectiveTaxRule(
      scopedRules,
      input.taxType,
      input.category,
      input.businessDate
    );
    return {
      rule,
      taxMinor: calculateTaxMinorFromRule(input.baseMinor, input.currency, rule)
    };
  }

  queueEInvoice(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly invoiceId: UUID;
      readonly profile: EInvoiceProfile;
      readonly environment?: EInvoiceEnvironment;
    }
  ): EInvoiceDocument {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_EINVOICE_SEND, { propertyId: input.propertyId });

    const doc: EInvoiceDocument = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      invoiceId: input.invoiceId,
      profile: input.profile,
      environment: input.environment ?? "TEST",
      ettn: randomUUID(),
      status: "QUEUED",
      retryCount: 0,
      lastError: null,
      sentAt: null,
      version: 1
    };
    this.einvoices.set(doc.id, doc);
    return doc;
  }

  async sendOrRetryEInvoice(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly eInvoiceId: UUID;
    }
  ): Promise<EInvoiceDocument> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_EINVOICE_SEND, { propertyId: input.propertyId });

    const existing = this.einvoices.get(input.eInvoiceId);
    if (
      !existing ||
      existing.tenantId !== input.tenantId ||
      existing.propertyId !== input.propertyId
    ) {
      throw new Error("e-Fatura / e-Arşiv belgesi bulunamadı");
    }

    const res = await this.eInvoiceAdapter.sendDocument(existing);
    const updated: EInvoiceDocument = {
      ...existing,
      status: res.status,
      retryCount: res.status === "FAILED" ? existing.retryCount + 1 : existing.retryCount,
      lastError: res.errorMessage ?? null,
      sentAt: res.status === "SENT" || res.status === "ACCEPTED" ? new Date() : existing.sentAt,
      version: existing.version + 1
    };
    this.einvoices.set(updated.id, updated);
    return updated;
  }

  async refreshEInvoiceStatus(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    eInvoiceId: UUID
  ): Promise<EInvoiceDocument> {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_EINVOICE_SEND, { propertyId });

    const existing = this.einvoices.get(eInvoiceId);
    if (!existing || existing.tenantId !== tenantId || existing.propertyId !== propertyId) {
      throw new Error("e-Fatura / e-Arşiv belgesi bulunamadı");
    }
    const nextStatus = await this.eInvoiceAdapter.checkStatus(existing);
    const updated: EInvoiceDocument = {
      ...existing,
      status: nextStatus,
      version: existing.version + 1
    };
    this.einvoices.set(updated.id, updated);
    return updated;
  }

  exportEDefter(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    periodCode: string,
    currency: CurrencyCode = "TRY"
  ) {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    const accounts = this.ledgerService.listAccounts(subject, tenantId, propertyId);
    const entries = this.ledgerService.listJournalEntries(subject, tenantId, propertyId);
    const pkg = buildEDefterExportPackage(periodCode, entries, accounts, currency);

    this.auditStore.append({
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "FINANCE_EDEFTER_EXPORTED",
      resourceType: "fin_journal_entries",
      resourceId: periodCode,
      ipAddress: "127.0.0.1",
      userAgent: "finance-service",
      afterState: { entryCount: pkg.entryCount, totalDebitMinor: pkg.totalDebitMinor }
    });

    return pkg;
  }

  recordKvkkConsent(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly subjectType: "GUEST" | "EMPLOYEE" | "SUPPLIER";
      readonly subjectId: UUID;
      readonly purpose: string;
      readonly noticeVersion: string;
      readonly granted: boolean;
    }
  ): KvkkConsent {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_KVKK_MANAGE, { propertyId: input.propertyId });

    const consent: KvkkConsent = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      purpose: input.purpose,
      noticeVersion: input.noticeVersion,
      granted: input.granted,
      updatedAt: new Date()
    };
    this.consents.set(consent.id, consent);
    return consent;
  }

  upsertRetentionPolicy(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly resourceType: RetentionPolicy["resourceType"];
      readonly retentionYears: number;
      readonly legalBasis: string;
    }
  ): RetentionPolicy {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_KVKK_MANAGE, { propertyId: input.propertyId });

    const key = `${input.tenantId}:${input.propertyId}:${input.resourceType}`;
    const existing = this.retentionPolicies.get(key);
    const policy: RetentionPolicy = {
      id: existing?.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      resourceType: input.resourceType,
      retentionYears: input.retentionYears,
      legalBasis: input.legalBasis
    };
    this.retentionPolicies.set(key, policy);
    return policy;
  }

  processKvkkRequest(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly requestType: KvkkRequestType;
      readonly subjectType: "GUEST" | "EMPLOYEE" | "SUPPLIER";
      readonly subjectId: UUID;
      readonly resourceType: RetentionPolicy["resourceType"];
      readonly recordBusinessDate: BusinessDate;
      readonly currentBusinessDate: BusinessDate;
    }
  ): KvkkRequest {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_KVKK_MANAGE, { propertyId: input.propertyId });

    const policyKey = `${input.tenantId}:${input.propertyId}:${input.resourceType}`;
    const policy = this.retentionPolicies.get(policyKey);

    let status: KvkkRequest["status"] = "COMPLETED";
    let resolutionNote =
      input.requestType === "ACCESS"
        ? "Kişisel veri erişim raporu hazırlandı."
        : "Kişisel veriler anonimleştirildi.";

    if (
      input.requestType === "ERASURE" &&
      policy &&
      isWithinLegalRetention(policy, input.recordBusinessDate, input.currentBusinessDate)
    ) {
      status = "REJECTED_LEGAL_RETENTION";
      resolutionNote = `Yasal saklama süresi (${policy.retentionYears} yıl - ${policy.legalBasis}) devam ettiği için silme talebi reddedildi.`;
    }

    const req: KvkkRequest = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      requestType: input.requestType,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      resourceType: input.resourceType,
      recordBusinessDate: input.recordBusinessDate,
      status,
      resolutionNote,
      requestedAt: new Date(),
      resolvedAt: new Date()
    };
    this.kvkkRequests.set(req.id, req);

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action:
        status === "REJECTED_LEGAL_RETENTION"
          ? "KVKK_ERASURE_BLOCKED_BY_RETENTION"
          : "KVKK_REQUEST_COMPLETED",
      resourceType: "fin_kvkk_requests",
      resourceId: req.id,
      ipAddress: "127.0.0.1",
      userAgent: "finance-service",
      afterState: { status, resourceType: input.resourceType }
    });

    return req;
  }
}
