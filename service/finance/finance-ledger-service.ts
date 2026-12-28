import { randomUUID } from "node:crypto";
import {
  computeBudgetVsActual,
  computeTrialBalance,
  validateDoubleEntryLines,
  type JournalLineInput
} from "@/domain/finance/finance-rules";
import type {
  AccountingPeriod,
  AccountType,
  BankStatementLine,
  BudgetComparisonRow,
  BudgetLine,
  CashBankAccount,
  CashBankKind,
  ChartOfAccount,
  CostCenter,
  CostCenterDepartment,
  Counterparty,
  CounterpartyKind,
  JournalEntry,
  JournalLine,
  JournalSourceType,
  NormalBalance,
  TrialBalanceReport
} from "@/domain/finance/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import { compareBusinessDate, type BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export class InMemoryFinanceLedgerService {
  private readonly accounts = new Map<string, ChartOfAccount>();
  private readonly costCenters = new Map<string, CostCenter>();
  private readonly periods = new Map<string, AccountingPeriod>();
  private readonly journalEntries = new Map<string, JournalEntry>();
  private readonly cashBankAccounts = new Map<string, CashBankAccount>();
  private readonly counterparties = new Map<string, Counterparty>();
  private readonly bankStatementLines = new Map<string, BankStatementLine>();
  private readonly budgetLines = new Map<string, BudgetLine>();
  private entryCounter = 1;

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  upsertAccount(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly code: string;
      readonly name: string;
      readonly accountType: AccountType;
      readonly normalBalance: NormalBalance;
    }
  ): ChartOfAccount {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    const key = `${input.tenantId}:${input.propertyId}:${input.code}`;
    const existing = this.accounts.get(key);
    const account: ChartOfAccount = {
      id: existing?.id ?? input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      code: input.code,
      name: input.name,
      accountType: input.accountType,
      normalBalance: input.normalBalance,
      isActive: true
    };
    this.accounts.set(key, account);
    return account;
  }

  listAccounts(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly ChartOfAccount[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    return Array.from(this.accounts.values()).filter(
      (a) => a.tenantId === tenantId && a.propertyId === propertyId
    );
  }

  upsertCostCenter(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly code: string;
      readonly name: string;
      readonly departmentType: CostCenterDepartment;
    }
  ): CostCenter {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    const key = `${input.tenantId}:${input.propertyId}:${input.code}`;
    const existing = this.costCenters.get(key);
    const cc: CostCenter = {
      id: existing?.id ?? input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      code: input.code,
      name: input.name,
      departmentType: input.departmentType,
      isActive: true
    };
    this.costCenters.set(key, cc);
    return cc;
  }

  listCostCenters(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly CostCenter[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    return Array.from(this.costCenters.values()).filter(
      (c) => c.tenantId === tenantId && c.propertyId === propertyId
    );
  }

  createPeriod(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly code: string;
      readonly startDate: BusinessDate;
      readonly endDate: BusinessDate;
    }
  ): AccountingPeriod {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_PERIOD_LOCK, { propertyId: input.propertyId });

    const period: AccountingPeriod = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      code: input.code,
      startDate: input.startDate,
      endDate: input.endDate,
      status: "OPEN",
      lockedAt: null,
      lockedByUserId: null,
      version: 1
    };
    this.periods.set(period.id, period);
    return period;
  }

  lockPeriod(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly periodId: UUID;
      readonly expectedVersion: number;
      readonly reason: string;
    }
  ): AccountingPeriod {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_PERIOD_LOCK, { propertyId: input.propertyId });

    const existing = this.periods.get(input.periodId);
    if (
      !existing ||
      existing.tenantId !== input.tenantId ||
      existing.propertyId !== input.propertyId
    ) {
      throw new Error("Dönem bulunamadı");
    }
    assertExpectedVersion(existing.version, input.expectedVersion);

    const updated: AccountingPeriod = {
      ...existing,
      status: "LOCKED",
      lockedAt: new Date(),
      lockedByUserId: subject.userId,
      version: existing.version + 1
    };
    this.periods.set(updated.id, updated);

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "FINANCE_PERIOD_LOCKED",
      resourceType: "fin_accounting_periods",
      resourceId: updated.id,
      reason: input.reason,
      ipAddress: "127.0.0.1",
      userAgent: "finance-service",
      beforeState: { status: existing.status, version: existing.version },
      afterState: { status: updated.status, version: updated.version }
    });

    return updated;
  }

  unlockPeriod(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly periodId: UUID;
      readonly expectedVersion: number;
      readonly reason: string;
    }
  ): AccountingPeriod {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_PERIOD_LOCK, { propertyId: input.propertyId });

    const existing = this.periods.get(input.periodId);
    if (
      !existing ||
      existing.tenantId !== input.tenantId ||
      existing.propertyId !== input.propertyId
    ) {
      throw new Error("Dönem bulunamadı");
    }
    assertExpectedVersion(existing.version, input.expectedVersion);

    const updated: AccountingPeriod = {
      ...existing,
      status: "OPEN",
      lockedAt: null,
      lockedByUserId: null,
      version: existing.version + 1
    };
    this.periods.set(updated.id, updated);

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "FINANCE_PERIOD_UNLOCKED",
      resourceType: "fin_accounting_periods",
      resourceId: updated.id,
      reason: input.reason,
      ipAddress: "127.0.0.1",
      userAgent: "finance-service",
      beforeState: { status: existing.status },
      afterState: { status: updated.status }
    });

    return updated;
  }

  resolveOpenPeriodForDate(
    tenantId: UUID,
    propertyId: UUID,
    businessDate: BusinessDate
  ): AccountingPeriod {
    const match = Array.from(this.periods.values()).find(
      (p) =>
        p.tenantId === tenantId &&
        p.propertyId === propertyId &&
        compareBusinessDate(p.startDate, businessDate) <= 0 &&
        compareBusinessDate(p.endDate, businessDate) >= 0
    );
    if (!match) {
      throw new Error(`İş günü için muhasebe dönemi tanımlı değil: ${businessDate}`);
    }
    if (match.status === "LOCKED") {
      throw new Error(`Dönem kilitli, kayıt işlenemez: ${match.code}`);
    }
    return match;
  }

  async postJournalEntry(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly businessDate: BusinessDate;
      readonly description: string;
      readonly sourceType: JournalSourceType;
      readonly sourceId: UUID;
      readonly lines: readonly JournalLineInput[];
      readonly idempotencyKey: string;
    }
  ): Promise<JournalEntry> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      input.tenantId,
      "finance.postJournalEntry",
      input.idempotencyKey,
      input,
      async () => {
        const period = this.resolveOpenPeriodForDate(
          input.tenantId,
          input.propertyId,
          input.businessDate
        );
        const { currency, totalMinor } = validateDoubleEntryLines(input.lines);

        for (const line of input.lines) {
          const accKey = `${input.tenantId}:${input.propertyId}:${line.accountCode}`;
          if (!this.accounts.has(accKey)) {
            throw new Error(`Hesap planında bulunmayan hesap kodu: ${line.accountCode}`);
          }
        }

        const entryId = randomUUID();
        const entryNumber = `YEV-${period.code}-${String(this.entryCounter++).padStart(5, "0")}`;
        const lines: JournalLine[] = input.lines.map((l) => ({
          id: randomUUID(),
          journalEntryId: entryId,
          accountCode: l.accountCode,
          costCenterId: l.costCenterId ?? null,
          counterpartyId: l.counterpartyId ?? null,
          debitMinor: l.debitMinor,
          creditMinor: l.creditMinor,
          currency: l.currency,
          description: l.description
        }));

        const entry: JournalEntry = {
          id: entryId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          entryNumber,
          periodId: period.id,
          businessDate: input.businessDate,
          description: input.description,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          status: "POSTED",
          reversedEntryId: null,
          currency,
          lines,
          createdByUserId: subject.userId,
          createdAt: new Date()
        };

        this.journalEntries.set(entry.id, entry);

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          actorType: "USER",
          action: "FINANCE_JOURNAL_POSTED",
          resourceType: "fin_journal_entries",
          resourceId: entry.id,
          ipAddress: "127.0.0.1",
          userAgent: "finance-service",
          afterState: {
            entryNumber: entry.entryNumber,
            sourceType: entry.sourceType,
            sourceId: entry.sourceId,
            totalMinor
          }
        });

        return entry;
      }
    );
  }

  async reverseJournalEntry(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly journalEntryId: UUID;
      readonly businessDate: BusinessDate;
      readonly reason: string;
      readonly idempotencyKey: string;
    }
  ): Promise<JournalEntry> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    const original = this.journalEntries.get(input.journalEntryId);
    if (
      !original ||
      original.tenantId !== input.tenantId ||
      original.propertyId !== input.propertyId
    ) {
      throw new Error("Ters kayıt yapılacak yevmiye fişi bulunamadı");
    }
    if (original.status === "REVERSED") {
      throw new Error("Bu yevmiye fişi zaten ters kayıtla iptal edilmiş");
    }

    const reversalLines: JournalLineInput[] = original.lines.map((l) => ({
      accountCode: l.accountCode,
      costCenterId: l.costCenterId,
      counterpartyId: l.counterpartyId,
      debitMinor: l.creditMinor,
      creditMinor: l.debitMinor,
      currency: l.currency,
      description: `Ters Kayıt: ${l.description}`
    }));

    const reversalEntry = await this.postJournalEntry(subject, {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      businessDate: input.businessDate,
      description: `Ters Kayıt (${original.entryNumber}): ${input.reason}`,
      sourceType: "REVERSAL",
      sourceId: original.id,
      lines: reversalLines,
      idempotencyKey: input.idempotencyKey
    });

    this.journalEntries.set(original.id, {
      ...original,
      status: "REVERSED",
      reversedEntryId: reversalEntry.id
    });

    return reversalEntry;
  }

  /**
   * Satış, tahsilat ve mal kabul olaylarından otomatik yevmiye fişi üretir.
   */
  async postFromDomainEvent(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly eventType: "POS_SALE" | "FOLIO_PAYMENT" | "GOODS_RECEIPT";
      readonly sourceId: UUID;
      readonly businessDate: BusinessDate;
      readonly netMinor: number;
      readonly taxMinor: number;
      readonly accommodationTaxMinor?: number;
      readonly currency: CurrencyCode;
      readonly costCenterId?: UUID | null;
      readonly counterpartyId?: UUID | null;
      readonly idempotencyKey: string;
    }
  ): Promise<JournalEntry> {
    const accomTax = input.accommodationTaxMinor ?? 0;
    const grossMinor = input.netMinor + input.taxMinor + accomTax;

    if (input.eventType === "POS_SALE") {
      const lines: JournalLineInput[] = [
        {
          accountCode: "120",
          counterpartyId: input.counterpartyId ?? null,
          debitMinor: grossMinor,
          creditMinor: 0,
          currency: input.currency,
          description: "POS/Oda Satış Alacağı"
        },
        {
          accountCode: "600",
          costCenterId: input.costCenterId ?? null,
          debitMinor: 0,
          creditMinor: input.netMinor,
          currency: input.currency,
          description: "Satış Geliri"
        },
        {
          accountCode: "391",
          debitMinor: 0,
          creditMinor: input.taxMinor,
          currency: input.currency,
          description: "Hesaplanan KDV"
        }
      ];
      if (accomTax > 0) {
        lines.push({
          accountCode: "392",
          debitMinor: 0,
          creditMinor: accomTax,
          currency: input.currency,
          description: "Konaklama Vergisi"
        });
      }
      return this.postJournalEntry(subject, {
        tenantId: input.tenantId,
        propertyId: input.propertyId,
        businessDate: input.businessDate,
        description: "Otomatik Satış Fişi",
        sourceType: "POS_SALE",
        sourceId: input.sourceId,
        lines,
        idempotencyKey: input.idempotencyKey
      });
    }

    if (input.eventType === "FOLIO_PAYMENT") {
      return this.postJournalEntry(subject, {
        tenantId: input.tenantId,
        propertyId: input.propertyId,
        businessDate: input.businessDate,
        description: "Otomatik Tahsilat Fişi",
        sourceType: "FOLIO_PAYMENT",
        sourceId: input.sourceId,
        lines: [
          {
            accountCode: "102",
            debitMinor: grossMinor,
            creditMinor: 0,
            currency: input.currency,
            description: "Banka/POS Tahsilatı"
          },
          {
            accountCode: "120",
            counterpartyId: input.counterpartyId ?? null,
            debitMinor: 0,
            creditMinor: grossMinor,
            currency: input.currency,
            description: "Misafir Cari Kapama"
          }
        ],
        idempotencyKey: input.idempotencyKey
      });
    }

    // GOODS_RECEIPT
    return this.postJournalEntry(subject, {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      businessDate: input.businessDate,
      description: "Otomatik Mal Kabul Fişi",
      sourceType: "GOODS_RECEIPT",
      sourceId: input.sourceId,
      lines: [
        {
          accountCode: "150",
          costCenterId: input.costCenterId ?? null,
          debitMinor: input.netMinor,
          creditMinor: 0,
          currency: input.currency,
          description: "İlk Madde ve Malzeme Stoğu"
        },
        {
          accountCode: "191",
          debitMinor: input.taxMinor,
          creditMinor: 0,
          currency: input.currency,
          description: "İndirilecek KDV"
        },
        {
          accountCode: "320",
          counterpartyId: input.counterpartyId ?? null,
          debitMinor: 0,
          creditMinor: grossMinor,
          currency: input.currency,
          description: "Tedarikçi Cari Borcu"
        }
      ],
      idempotencyKey: input.idempotencyKey
    });
  }

  listJournalEntries(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly JournalEntry[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    return Array.from(this.journalEntries.values()).filter(
      (e) => e.tenantId === tenantId && e.propertyId === propertyId
    );
  }

  getTrialBalance(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    currency: CurrencyCode = "TRY"
  ): TrialBalanceReport {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    const accounts = this.listAccounts(subject, tenantId, propertyId);
    const entries = this.listJournalEntries(subject, tenantId, propertyId);
    return computeTrialBalance(accounts, entries, currency);
  }

  drillDownByAccount(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    accountCode: string
  ): readonly JournalEntry[] {
    return this.listJournalEntries(subject, tenantId, propertyId).filter((e) =>
      e.lines.some((l) => l.accountCode === accountCode)
    );
  }

  createCashBankAccount(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly kind: CashBankKind;
      readonly code: string;
      readonly name: string;
      readonly iban?: string | null;
      readonly ledgerAccountCode: string;
      readonly currency: CurrencyCode;
      readonly initialBalanceMinor?: number;
    }
  ): CashBankAccount {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    const account: CashBankAccount = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      kind: input.kind,
      code: input.code,
      name: input.name,
      iban: input.iban ?? null,
      ledgerAccountCode: input.ledgerAccountCode,
      currency: input.currency,
      balanceMinor: input.initialBalanceMinor ?? 0,
      version: 1
    };
    this.cashBankAccounts.set(account.id, account);
    return account;
  }

  adjustCashBankBalance(
    tenantId: UUID,
    propertyId: UUID,
    cashBankAccountId: UUID,
    deltaMinor: number
  ): CashBankAccount {
    const existing = this.cashBankAccounts.get(cashBankAccountId);
    if (!existing || existing.tenantId !== tenantId || existing.propertyId !== propertyId) {
      throw new Error("Kasa/Banka hesabı bulunamadı");
    }
    const updated: CashBankAccount = {
      ...existing,
      balanceMinor: existing.balanceMinor + deltaMinor,
      version: existing.version + 1
    };
    this.cashBankAccounts.set(updated.id, updated);
    return updated;
  }

  createCounterparty(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly kind: CounterpartyKind;
      readonly code: string;
      readonly name: string;
      readonly taxNumber: string;
      readonly currency: CurrencyCode;
    }
  ): Counterparty {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    const cp: Counterparty = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      kind: input.kind,
      code: input.code,
      name: input.name,
      taxNumber: input.taxNumber,
      currency: input.currency,
      isActive: true
    };
    this.counterparties.set(cp.id, cp);
    return cp;
  }

  listCounterparties(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly Counterparty[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    return Array.from(this.counterparties.values()).filter(
      (c) => c.tenantId === tenantId && c.propertyId === propertyId
    );
  }

  async importBankStatement(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly cashBankAccountId: UUID;
      readonly lines: readonly {
        readonly transactionDate: BusinessDate;
        readonly reference: string;
        readonly description: string;
        readonly amountMinor: number;
        readonly currency: CurrencyCode;
      }[];
      readonly idempotencyKey: string;
    }
  ): Promise<readonly BankStatementLine[]> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_RECONCILE_MANAGE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      input.tenantId,
      "finance.importBankStatement",
      input.idempotencyKey,
      input,
      async () => {
        const created: BankStatementLine[] = [];
        for (const l of input.lines) {
          const line: BankStatementLine = {
            id: randomUUID(),
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            cashBankAccountId: input.cashBankAccountId,
            transactionDate: l.transactionDate,
            reference: l.reference,
            description: l.description,
            amountMinor: l.amountMinor,
            currency: l.currency,
            status: "UNMATCHED",
            matchedJournalEntryId: null,
            matchedAt: null
          };
          this.bankStatementLines.set(line.id, line);
          created.push(line);
        }
        return created;
      }
    );
  }

  reconcileBankStatementLine(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly statementLineId: UUID;
      readonly journalEntryId: UUID;
    }
  ): BankStatementLine {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_RECONCILE_MANAGE, { propertyId: input.propertyId });

    const line = this.bankStatementLines.get(input.statementLineId);
    if (!line || line.tenantId !== input.tenantId || line.propertyId !== input.propertyId) {
      throw new Error("Banka ekstre satırı bulunamadı");
    }
    const entry = this.journalEntries.get(input.journalEntryId);
    if (!entry || entry.tenantId !== input.tenantId || entry.propertyId !== input.propertyId) {
      throw new Error("Eşleştirilecek yevmiye fişi bulunamadı");
    }

    const updated: BankStatementLine = {
      ...line,
      status: "MATCHED",
      matchedJournalEntryId: entry.id,
      matchedAt: new Date()
    };
    this.bankStatementLines.set(updated.id, updated);

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "FINANCE_BANK_RECONCILED",
      resourceType: "fin_bank_statement_lines",
      resourceId: updated.id,
      ipAddress: "127.0.0.1",
      userAgent: "finance-service",
      afterState: { matchedJournalEntryId: entry.id }
    });

    return updated;
  }

  upsertBudgetLine(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly periodId: UUID;
      readonly costCenterId: UUID;
      readonly accountCode: string;
      readonly budgetMinor: number;
      readonly currency: CurrencyCode;
    }
  ): BudgetLine {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    const key = `${input.tenantId}:${input.propertyId}:${input.periodId}:${input.costCenterId}:${input.accountCode}`;
    const existing = this.budgetLines.get(key);
    const line: BudgetLine = {
      id: existing?.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      periodId: input.periodId,
      costCenterId: input.costCenterId,
      accountCode: input.accountCode,
      budgetMinor: input.budgetMinor,
      currency: input.currency
    };
    this.budgetLines.set(key, line);
    return line;
  }

  getBudgetComparison(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly BudgetComparisonRow[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    const budgets = Array.from(this.budgetLines.values()).filter(
      (b) => b.tenantId === tenantId && b.propertyId === propertyId
    );
    const entries = this.listJournalEntries(subject, tenantId, propertyId);
    const accounts = this.listAccounts(subject, tenantId, propertyId);
    return computeBudgetVsActual(budgets, entries, accounts);
  }
}
