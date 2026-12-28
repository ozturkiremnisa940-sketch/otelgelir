import { randomUUID } from "node:crypto";
import { computeAgingReport } from "@/domain/finance/finance-rules";
import type {
  AccrualExpense,
  AccrualExpenseKind,
  AgingRow,
  FinanceInvoice,
  InvoiceDirection,
  PaymentOrder
} from "@/domain/finance/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryFinanceLedgerService } from "@/service/finance/finance-ledger-service";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export class InMemoryFinanceApArService {
  private readonly invoices = new Map<string, FinanceInvoice>();
  private readonly accruals = new Map<string, AccrualExpense>();
  private readonly paymentOrders = new Map<string, PaymentOrder>();

  constructor(
    private readonly ledgerService: InMemoryFinanceLedgerService,
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  async createAndPostInvoice(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly direction: InvoiceDirection;
      readonly invoiceNumber: string;
      readonly counterpartyId: UUID;
      readonly issueDate: BusinessDate;
      readonly dueDate: BusinessDate;
      readonly subtotalMinor: number;
      readonly vatMinor: number;
      readonly accommodationTaxMinor?: number;
      readonly withholdingMinor?: number;
      readonly revenueOrExpenseAccountCode: string;
      readonly costCenterId?: UUID | null;
      readonly currency: CurrencyCode;
      readonly idempotencyKey: string;
    }
  ): Promise<FinanceInvoice> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_INVOICE_WRITE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      input.tenantId,
      "finance.createAndPostInvoice",
      input.idempotencyKey,
      input,
      async () => {
        const accomTax = input.accommodationTaxMinor ?? 0;
        const withholding = input.withholdingMinor ?? 0;
        const totalMinor = input.subtotalMinor + input.vatMinor + accomTax - withholding;

        const lines =
          input.direction === "SALES"
            ? [
                {
                  accountCode: "120",
                  counterpartyId: input.counterpartyId,
                  debitMinor: totalMinor,
                  creditMinor: 0,
                  currency: input.currency,
                  description: `Satış Faturası ${input.invoiceNumber}`
                },
                {
                  accountCode: input.revenueOrExpenseAccountCode,
                  costCenterId: input.costCenterId ?? null,
                  debitMinor: 0,
                  creditMinor: input.subtotalMinor,
                  currency: input.currency,
                  description: `Satış Matrahı ${input.invoiceNumber}`
                },
                {
                  accountCode: "391",
                  debitMinor: 0,
                  creditMinor: input.vatMinor + accomTax,
                  currency: input.currency,
                  description: `Hesaplanan Vergi ${input.invoiceNumber}`
                }
              ]
            : [
                {
                  accountCode: input.revenueOrExpenseAccountCode,
                  costCenterId: input.costCenterId ?? null,
                  debitMinor: input.subtotalMinor,
                  creditMinor: 0,
                  currency: input.currency,
                  description: `Alış/Masraf Faturası ${input.invoiceNumber}`
                },
                {
                  accountCode: "191",
                  debitMinor: input.vatMinor,
                  creditMinor: 0,
                  currency: input.currency,
                  description: `İndirilecek KDV ${input.invoiceNumber}`
                },
                {
                  accountCode: "320",
                  counterpartyId: input.counterpartyId,
                  debitMinor: 0,
                  creditMinor: totalMinor + withholding,
                  currency: input.currency,
                  description: `Tedarikçi Cari ${input.invoiceNumber}`
                }
              ];

        const invoiceId = randomUUID();
        const entry = await this.ledgerService.postJournalEntry(subject, {
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          businessDate: input.issueDate,
          description: `${input.direction === "SALES" ? "Satış" : "Alış"} Faturası ${input.invoiceNumber}`,
          sourceType: "INVOICE",
          sourceId: invoiceId,
          lines,
          idempotencyKey: `${input.idempotencyKey}:je`
        });

        const invoice: FinanceInvoice = {
          id: invoiceId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          direction: input.direction,
          invoiceNumber: input.invoiceNumber,
          counterpartyId: input.counterpartyId,
          issueDate: input.issueDate,
          dueDate: input.dueDate,
          subtotalMinor: input.subtotalMinor,
          vatMinor: input.vatMinor,
          accommodationTaxMinor: accomTax,
          withholdingMinor: withholding,
          totalMinor,
          paidMinor: 0,
          currency: input.currency,
          status: "POSTED",
          journalEntryId: entry.id,
          version: 1,
          createdByUserId: subject.userId,
          createdAt: new Date()
        };

        this.invoices.set(invoice.id, invoice);
        return invoice;
      }
    );
  }

  async postAccrualOrExpense(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly kind: AccrualExpenseKind;
      readonly costCenterId: UUID;
      readonly expenseAccountCode: string;
      readonly offsetAccountCode: string;
      readonly businessDate: BusinessDate;
      readonly description: string;
      readonly amountMinor: number;
      readonly currency: CurrencyCode;
      readonly idempotencyKey: string;
    }
  ): Promise<AccrualExpense> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_JOURNAL_WRITE, { propertyId: input.propertyId });

    const accrualId = randomUUID();
    const entry = await this.ledgerService.postJournalEntry(subject, {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      businessDate: input.businessDate,
      description: input.description,
      sourceType: "EXPENSE",
      sourceId: accrualId,
      lines: [
        {
          accountCode: input.expenseAccountCode,
          costCenterId: input.costCenterId,
          debitMinor: input.amountMinor,
          creditMinor: 0,
          currency: input.currency,
          description: input.description
        },
        {
          accountCode: input.offsetAccountCode,
          debitMinor: 0,
          creditMinor: input.amountMinor,
          currency: input.currency,
          description: input.description
        }
      ],
      idempotencyKey: input.idempotencyKey
    });

    const record: AccrualExpense = {
      id: accrualId,
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      kind: input.kind,
      costCenterId: input.costCenterId,
      accountCode: input.expenseAccountCode,
      businessDate: input.businessDate,
      description: input.description,
      amountMinor: input.amountMinor,
      currency: input.currency,
      status: "POSTED",
      journalEntryId: entry.id,
      createdByUserId: subject.userId
    };
    this.accruals.set(record.id, record);
    return record;
  }

  requestPaymentOrder(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly invoiceId?: UUID | null;
      readonly counterpartyId: UUID;
      readonly cashBankAccountId: UUID;
      readonly businessDate: BusinessDate;
      readonly amountMinor: number;
      readonly currency: CurrencyCode;
      readonly description: string;
    }
  ): PaymentOrder {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_INVOICE_WRITE, { propertyId: input.propertyId });

    const order: PaymentOrder = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      invoiceId: input.invoiceId ?? null,
      counterpartyId: input.counterpartyId,
      cashBankAccountId: input.cashBankAccountId,
      businessDate: input.businessDate,
      amountMinor: input.amountMinor,
      currency: input.currency,
      description: input.description,
      status: "PENDING_APPROVAL",
      requestedByUserId: subject.userId,
      approvedByUserId: null,
      journalEntryId: null,
      version: 1,
      createdAt: new Date()
    };
    this.paymentOrders.set(order.id, order);
    return order;
  }

  async approveAndExecutePaymentOrder(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly paymentOrderId: UUID;
      readonly expectedVersion: number;
      readonly idempotencyKey: string;
    }
  ): Promise<PaymentOrder> {
    this.assertScope(subject, input.tenantId, input.propertyId);

    const existing = this.paymentOrders.get(input.paymentOrderId);
    if (
      !existing ||
      existing.tenantId !== input.tenantId ||
      existing.propertyId !== input.propertyId
    ) {
      throw new Error("Ödeme emri bulunamadı");
    }

    assertCan(subject, PERMISSIONS.FINANCE_PAYMENT_APPROVE, {
      propertyId: input.propertyId,
      amountMinor: existing.amountMinor
    });

    if (existing.requestedByUserId === subject.userId) {
      throw new Error("Ödeme talebini oluşturan kullanıcı kendi talebini onaylayamaz.");
    }
    assertExpectedVersion(existing.version, input.expectedVersion);

    if (existing.status !== "PENDING_APPROVAL") {
      throw new Error(`Ödeme emri onaylanabilir durumda değil: ${existing.status}`);
    }

    return executeIdempotent(
      this.idempotencyStore,
      input.tenantId,
      "finance.approveAndExecutePaymentOrder",
      input.idempotencyKey,
      input,
      async () => {
        const entry = await this.ledgerService.postJournalEntry(subject, {
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          businessDate: existing.businessDate,
          description: `Onaylı Ödeme: ${existing.description}`,
          sourceType: "PAYMENT",
          sourceId: existing.id,
          lines: [
            {
              accountCode: "320",
              counterpartyId: existing.counterpartyId,
              debitMinor: existing.amountMinor,
              creditMinor: 0,
              currency: existing.currency,
              description: existing.description
            },
            {
              accountCode: "102",
              debitMinor: 0,
              creditMinor: existing.amountMinor,
              currency: existing.currency,
              description: existing.description
            }
          ],
          idempotencyKey: `${input.idempotencyKey}:je`
        });

        this.ledgerService.adjustCashBankBalance(
          input.tenantId,
          input.propertyId,
          existing.cashBankAccountId,
          -existing.amountMinor
        );

        if (existing.invoiceId) {
          const inv = this.invoices.get(existing.invoiceId);
          if (inv) {
            const nextPaid = inv.paidMinor + existing.amountMinor;
            this.invoices.set(inv.id, {
              ...inv,
              paidMinor: nextPaid,
              status: nextPaid >= inv.totalMinor ? "PAID" : "PARTIALLY_PAID",
              version: inv.version + 1
            });
          }
        }

        const executed: PaymentOrder = {
          ...existing,
          status: "EXECUTED",
          approvedByUserId: subject.userId,
          journalEntryId: entry.id,
          version: existing.version + 1
        };
        this.paymentOrders.set(executed.id, executed);

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          actorType: "USER",
          action: "FINANCE_PAYMENT_EXECUTED",
          resourceType: "fin_payment_orders",
          resourceId: executed.id,
          ipAddress: "127.0.0.1",
          userAgent: "finance-service",
          afterState: { amountMinor: executed.amountMinor, journalEntryId: entry.id }
        });

        return executed;
      }
    );
  }

  getAgingReport(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    asOfDate: BusinessDate,
    currency: CurrencyCode = "TRY"
  ): readonly AgingRow[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FINANCE_REPORT_READ, { propertyId });
    const invoices = Array.from(this.invoices.values()).filter(
      (i) => i.tenantId === tenantId && i.propertyId === propertyId
    );
    const cpMap = new Map(
      this.ledgerService
        .listCounterparties(subject, tenantId, propertyId)
        .map((c) => [c.id, c.name])
    );
    return computeAgingReport(invoices, cpMap, asOfDate, currency);
  }
}
