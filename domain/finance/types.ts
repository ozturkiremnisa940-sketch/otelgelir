import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
export type NormalBalance = "DEBIT" | "CREDIT";

export interface ChartOfAccount {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly name: string;
  readonly accountType: AccountType;
  readonly normalBalance: NormalBalance;
  readonly isActive: boolean;
}

export type CostCenterDepartment =
  | "ROOMS"
  | "FB"
  | "SPA"
  | "ADMIN"
  | "MAINTENANCE"
  | "ENERGY"
  | "MARKETING";

export interface CostCenter {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string;
  readonly name: string;
  readonly departmentType: CostCenterDepartment;
  readonly isActive: boolean;
}

export type AccountingPeriodStatus = "OPEN" | "LOCKED";

export interface AccountingPeriod {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly code: string; // e.g. "2026-12"
  readonly startDate: BusinessDate;
  readonly endDate: BusinessDate;
  readonly status: AccountingPeriodStatus;
  readonly lockedAt: Date | null;
  readonly lockedByUserId: UUID | null;
  readonly version: number;
}

export type JournalSourceType =
  | "MANUAL"
  | "POS_SALE"
  | "FOLIO_PAYMENT"
  | "GOODS_RECEIPT"
  | "INVOICE"
  | "EXPENSE"
  | "PAYMENT"
  | "REVERSAL";

export type JournalEntryStatus = "POSTED" | "REVERSED";

export interface JournalLine {
  readonly id: UUID;
  readonly journalEntryId: UUID;
  readonly accountCode: string;
  readonly costCenterId: UUID | null;
  readonly counterpartyId: UUID | null;
  readonly debitMinor: number;
  readonly creditMinor: number;
  readonly currency: CurrencyCode;
  readonly description: string;
}

export interface JournalEntry {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly entryNumber: string;
  readonly periodId: UUID;
  readonly businessDate: BusinessDate;
  readonly description: string;
  readonly sourceType: JournalSourceType;
  readonly sourceId: UUID;
  readonly status: JournalEntryStatus;
  readonly reversedEntryId: UUID | null;
  readonly currency: CurrencyCode;
  readonly lines: readonly JournalLine[];
  readonly createdByUserId: UUID;
  readonly createdAt: Date;
}

export type CashBankKind = "CASH" | "BANK";

export interface CashBankAccount {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly kind: CashBankKind;
  readonly code: string;
  readonly name: string;
  readonly iban: string | null;
  readonly ledgerAccountCode: string;
  readonly currency: CurrencyCode;
  readonly balanceMinor: number;
  readonly version: number;
}

export type CounterpartyKind = "CUSTOMER" | "SUPPLIER" | "AGENCY";

export interface Counterparty {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly kind: CounterpartyKind;
  readonly code: string;
  readonly name: string;
  readonly taxNumber: string;
  readonly currency: CurrencyCode;
  readonly isActive: boolean;
}

export type InvoiceDirection = "SALES" | "PURCHASE";
export type FinanceInvoiceStatus = "DRAFT" | "POSTED" | "PARTIALLY_PAID" | "PAID" | "CANCELLED";

export interface FinanceInvoice {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly direction: InvoiceDirection;
  readonly invoiceNumber: string;
  readonly counterpartyId: UUID;
  readonly issueDate: BusinessDate;
  readonly dueDate: BusinessDate;
  readonly subtotalMinor: number;
  readonly vatMinor: number;
  readonly accommodationTaxMinor: number;
  readonly withholdingMinor: number;
  readonly totalMinor: number;
  readonly paidMinor: number;
  readonly currency: CurrencyCode;
  readonly status: FinanceInvoiceStatus;
  readonly journalEntryId: UUID | null;
  readonly version: number;
  readonly createdByUserId: UUID;
  readonly createdAt: Date;
}

export type AccrualExpenseKind = "ACCRUAL" | "EXPENSE";

export interface AccrualExpense {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly kind: AccrualExpenseKind;
  readonly costCenterId: UUID;
  readonly accountCode: string;
  readonly businessDate: BusinessDate;
  readonly description: string;
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
  readonly status: "DRAFT" | "POSTED";
  readonly journalEntryId: UUID | null;
  readonly createdByUserId: UUID;
}

export type PaymentOrderStatus = "PENDING_APPROVAL" | "APPROVED" | "EXECUTED" | "REJECTED";

export interface PaymentOrder {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly invoiceId: UUID | null;
  readonly counterpartyId: UUID;
  readonly cashBankAccountId: UUID;
  readonly businessDate: BusinessDate;
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
  readonly description: string;
  readonly status: PaymentOrderStatus;
  readonly requestedByUserId: UUID;
  readonly approvedByUserId: UUID | null;
  readonly journalEntryId: UUID | null;
  readonly version: number;
  readonly createdAt: Date;
}

export type BankStatementLineStatus = "UNMATCHED" | "MATCHED";

export interface BankStatementLine {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly cashBankAccountId: UUID;
  readonly transactionDate: BusinessDate;
  readonly reference: string;
  readonly description: string;
  readonly amountMinor: number; // positive = inflow, negative = outflow
  readonly currency: CurrencyCode;
  readonly status: BankStatementLineStatus;
  readonly matchedJournalEntryId: UUID | null;
  readonly matchedAt: Date | null;
}

export interface BudgetLine {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly periodId: UUID;
  readonly costCenterId: UUID;
  readonly accountCode: string;
  readonly budgetMinor: number;
  readonly currency: CurrencyCode;
}

export type UsaliSection =
  | "ROOMS_REVENUE"
  | "ROOMS_EXPENSE"
  | "FB_REVENUE"
  | "FB_EXPENSE"
  | "OTHER_OPERATING_REVENUE"
  | "OTHER_OPERATING_EXPENSE"
  | "UNDISTRIBUTED_ADMIN"
  | "UNDISTRIBUTED_MARKETING"
  | "UNDISTRIBUTED_MAINTENANCE"
  | "UNDISTRIBUTED_UTILITIES";

export interface UsaliMapping {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly accountCode: string;
  readonly usaliSection: UsaliSection;
  readonly labelTr: string;
  readonly labelEn: string;
}

export type TaxRuleType = "KDV" | "ACCOMMODATION_TAX" | "WITHHOLDING";

export interface TaxRule {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly taxType: TaxRuleType;
  readonly category: string;
  readonly rateBps: number;
  readonly effectiveFrom: BusinessDate;
  readonly effectiveTo: BusinessDate | null;
  readonly isActive: boolean;
}

export type EInvoiceProfile = "E_FATURA" | "E_ARSIV";
export type EInvoiceEnvironment = "TEST" | "PRODUCTION";
export type EInvoiceStatus = "QUEUED" | "SENT" | "ACCEPTED" | "REJECTED" | "FAILED";

export interface EInvoiceDocument {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly invoiceId: UUID;
  readonly profile: EInvoiceProfile;
  readonly environment: EInvoiceEnvironment;
  readonly ettn: string;
  readonly status: EInvoiceStatus;
  readonly retryCount: number;
  readonly lastError: string | null;
  readonly sentAt: Date | null;
  readonly version: number;
}

export type KvkkRequestType = "ACCESS" | "ERASURE";
export type KvkkRequestStatus = "OPEN" | "COMPLETED" | "REJECTED_LEGAL_RETENTION";

export interface KvkkConsent {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly subjectType: "GUEST" | "EMPLOYEE" | "SUPPLIER";
  readonly subjectId: UUID;
  readonly purpose: string;
  readonly noticeVersion: string;
  readonly granted: boolean;
  readonly updatedAt: Date;
}

export interface RetentionPolicy {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly resourceType: "INVOICE" | "FOLIO" | "JOURNAL" | "GUEST_PROFILE" | "MARKETING_CONSENT";
  readonly retentionYears: number;
  readonly legalBasis: string;
}

export interface KvkkRequest {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly requestType: KvkkRequestType;
  readonly subjectType: "GUEST" | "EMPLOYEE" | "SUPPLIER";
  readonly subjectId: UUID;
  readonly resourceType: RetentionPolicy["resourceType"];
  readonly recordBusinessDate: BusinessDate;
  readonly status: KvkkRequestStatus;
  readonly resolutionNote: string | null;
  readonly requestedAt: Date;
  readonly resolvedAt: Date | null;
}

export interface TrialBalanceRow {
  readonly accountCode: string;
  readonly accountName: string;
  readonly accountType: AccountType;
  readonly debitTotalMinor: number;
  readonly creditTotalMinor: number;
  readonly netBalanceMinor: number;
  readonly journalEntryIds: readonly UUID[];
}

export interface TrialBalanceReport {
  readonly rows: readonly TrialBalanceRow[];
  readonly totalDebitMinor: number;
  readonly totalCreditMinor: number;
  readonly isBalanced: boolean;
  readonly currency: CurrencyCode;
}

export type AgingBucket = "CURRENT" | "DAYS_1_30" | "DAYS_31_60" | "DAYS_61_90" | "DAYS_90_PLUS";

export interface AgingRow {
  readonly counterpartyId: UUID;
  readonly counterpartyName: string;
  readonly direction: InvoiceDirection;
  readonly currentMinor: number;
  readonly days1To30Minor: number;
  readonly days31To60Minor: number;
  readonly days61To90Minor: number;
  readonly days90PlusMinor: number;
  readonly totalOpenMinor: number;
  readonly currency: CurrencyCode;
}

export interface BudgetComparisonRow {
  readonly costCenterId: UUID;
  readonly accountCode: string;
  readonly budgetMinor: number;
  readonly actualMinor: number;
  readonly varianceMinor: number;
  readonly varianceBps: number;
  readonly currency: CurrencyCode;
}

export interface UsaliLineSummary {
  readonly section: UsaliSection;
  readonly amountMinor: number;
  readonly accountCodes: readonly string[];
  readonly journalEntryIds: readonly UUID[];
}

export interface UsaliStatement {
  readonly roomsProfitMinor: number;
  readonly fbProfitMinor: number;
  readonly otherOperatingProfitMinor: number;
  readonly totalDepartmentalProfitMinor: number;
  readonly totalUndistributedExpensesMinor: number;
  readonly gopMinor: number;
  readonly totalRevenueMinor: number;
  readonly gopMarginBps: number;
  readonly sections: readonly UsaliLineSummary[];
  readonly currency: CurrencyCode;
}
