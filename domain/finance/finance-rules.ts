import type {
  AgingBucket,
  AgingRow,
  BudgetComparisonRow,
  BudgetLine,
  ChartOfAccount,
  FinanceInvoice,
  JournalEntry,
  JournalLine,
  RetentionPolicy,
  TaxRule,
  TaxRuleType,
  TrialBalanceReport,
  TrialBalanceRow,
  UsaliMapping,
  UsaliSection,
  UsaliStatement
} from "@/domain/finance/types";
import type { BusinessDate } from "@/domain/shared/business-date";
import { compareBusinessDate } from "@/domain/shared/business-date";
import { createMoney, multiplyMoneyBps, type CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export interface JournalLineInput {
  readonly accountCode: string;
  readonly costCenterId?: UUID | null;
  readonly counterpartyId?: UUID | null;
  readonly debitMinor: number;
  readonly creditMinor: number;
  readonly currency: CurrencyCode;
  readonly description: string;
}

/**
 * Çift taraflı yevmiye doğrulaması:
 * - En az 2 satır
 * - Tamsayı minor unit, negatif yok
 * - Aynı satırda hem borç hem alacak > 0 olamaz; ikisi birden 0 olamaz
 * - Tek para birimi ve toplam borç === toplam alacak
 */
export function validateDoubleEntryLines(lines: readonly JournalLineInput[]): {
  readonly currency: CurrencyCode;
  readonly totalMinor: number;
} {
  if (lines.length < 2) {
    throw new Error("Çift taraflı yevmiye fişi en az 2 satır içermelidir.");
  }

  const currency = lines[0]!.currency;
  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of lines) {
    if (line.currency !== currency) {
      throw new Error(`Yevmiye satırları aynı para biriminde olmalıdır: ${line.currency} != ${currency}`);
    }
    if (!Number.isSafeInteger(line.debitMinor) || !Number.isSafeInteger(line.creditMinor)) {
      throw new Error("Yevmiye tutarları tamsayı (minor unit) olmalıdır.");
    }
    if (line.debitMinor < 0 || line.creditMinor < 0) {
      throw new Error("Yevmiye tutarları negatif olamaz.");
    }
    if (line.debitMinor > 0 && line.creditMinor > 0) {
      throw new Error("Tek bir yevmiye satırında hem borç hem alacak sıfırdan büyük olamaz.");
    }
    if (line.debitMinor === 0 && line.creditMinor === 0) {
      throw new Error("Yevmiye satırında borç veya alacak tutarından biri sıfırdan büyük olmalıdır.");
    }
    totalDebit += line.debitMinor;
    totalCredit += line.creditMinor;
  }

  if (totalDebit !== totalCredit) {
    throw new Error(`Yevmiye fişi dengede değil: borç=${totalDebit}, alacak=${totalCredit}`);
  }

  return { currency, totalMinor: totalDebit };
}

/**
 * Hesap planı ve yevmiye satırlarından mizan üretir; her satırda kaynak fiş ID'leri tutulur (drill-down).
 */
export function computeTrialBalance(
  accounts: readonly ChartOfAccount[],
  entries: readonly JournalEntry[],
  currency: CurrencyCode = "TRY"
): TrialBalanceReport {
  const accountMap = new Map(accounts.map((a) => [a.code, a]));
  const accAgg = new Map<
    string,
    { debit: number; credit: number; entryIds: Set<UUID> }
  >();

  for (const entry of entries) {
    if (entry.currency !== currency) continue;
    for (const line of entry.lines) {
      const prev = accAgg.get(line.accountCode) ?? {
        debit: 0,
        credit: 0,
        entryIds: new Set<UUID>()
      };
      prev.debit += line.debitMinor;
      prev.credit += line.creditMinor;
      prev.entryIds.add(entry.id);
      accAgg.set(line.accountCode, prev);
    }
  }

  const rows: TrialBalanceRow[] = [];
  let totalDebitMinor = 0;
  let totalCreditMinor = 0;

  for (const [accountCode, agg] of Array.from(accAgg.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const account = accountMap.get(accountCode);
    totalDebitMinor += agg.debit;
    totalCreditMinor += agg.credit;
    rows.push({
      accountCode,
      accountName: account?.name ?? accountCode,
      accountType: account?.accountType ?? "ASSET",
      debitTotalMinor: agg.debit,
      creditTotalMinor: agg.credit,
      netBalanceMinor: agg.debit - agg.credit,
      journalEntryIds: Array.from(agg.entryIds)
    });
  }

  return {
    rows,
    totalDebitMinor,
    totalCreditMinor,
    isBalanced: totalDebitMinor === totalCreditMinor,
    currency
  };
}

/**
 * Tarih geçerlilikli vergi kuralı çözümleme (KDV, Konaklama Vergisi, Stopaj).
 */
export function resolveEffectiveTaxRule(
  rules: readonly TaxRule[],
  taxType: TaxRuleType,
  category: string,
  businessDate: BusinessDate
): TaxRule {
  const matching = rules
    .filter(
      (r) =>
        r.isActive &&
        r.taxType === taxType &&
        r.category === category &&
        compareBusinessDate(r.effectiveFrom, businessDate) <= 0 &&
        (r.effectiveTo === null || compareBusinessDate(r.effectiveTo, businessDate) >= 0)
    )
    .sort((a, b) => compareBusinessDate(b.effectiveFrom, a.effectiveFrom));

  const chosen = matching[0];
  if (!chosen) {
    throw new Error(`Geçerli vergi kuralı bulunamadı: ${taxType}/${category} @ ${businessDate}`);
  }
  return chosen;
}

export function calculateTaxMinorFromRule(
  baseMinor: number,
  currency: CurrencyCode,
  rule: TaxRule
): number {
  return multiplyMoneyBps(createMoney(baseMinor, currency), rule.rateBps, "HALF_UP").amountMinor;
}

function daysBetweenBusinessDates(earlier: BusinessDate, later: BusinessDate): number {
  const a = new Date(`${earlier}T00:00:00Z`).getTime();
  const b = new Date(`${later}T00:00:00Z`).getTime();
  return Math.trunc((b - a) / 86_400_000);
}

export function classifyAgingBucket(dueDate: BusinessDate, asOfDate: BusinessDate): AgingBucket {
  const overdueDays = daysBetweenBusinessDates(dueDate, asOfDate);
  if (overdueDays <= 0) return "CURRENT";
  if (overdueDays <= 30) return "DAYS_1_30";
  if (overdueDays <= 60) return "DAYS_31_60";
  if (overdueDays <= 90) return "DAYS_61_90";
  return "DAYS_90_PLUS";
}

/**
 * Cari yaşlandırma raporu: açık faturaları vade tarihine göre kovalara ayırır.
 */
export function computeAgingReport(
  invoices: readonly FinanceInvoice[],
  counterpartyNames: ReadonlyMap<UUID, string>,
  asOfDate: BusinessDate,
  currency: CurrencyCode = "TRY"
): readonly AgingRow[] {
  const grouped = new Map<string, AgingRow>();

  for (const inv of invoices) {
    if (inv.currency !== currency || inv.status === "CANCELLED" || inv.status === "DRAFT") {
      continue;
    }
    const openMinor = inv.totalMinor - inv.paidMinor;
    if (openMinor <= 0) continue;

    const key = `${inv.counterpartyId}:${inv.direction}`;
    const bucket = classifyAgingBucket(inv.dueDate, asOfDate);
    const prev = grouped.get(key) ?? {
      counterpartyId: inv.counterpartyId,
      counterpartyName: counterpartyNames.get(inv.counterpartyId) ?? inv.counterpartyId,
      direction: inv.direction,
      currentMinor: 0,
      days1To30Minor: 0,
      days31To60Minor: 0,
      days61To90Minor: 0,
      days90PlusMinor: 0,
      totalOpenMinor: 0,
      currency
    };

    grouped.set(key, {
      ...prev,
      currentMinor: prev.currentMinor + (bucket === "CURRENT" ? openMinor : 0),
      days1To30Minor: prev.days1To30Minor + (bucket === "DAYS_1_30" ? openMinor : 0),
      days31To60Minor: prev.days31To60Minor + (bucket === "DAYS_31_60" ? openMinor : 0),
      days61To90Minor: prev.days61To90Minor + (bucket === "DAYS_61_90" ? openMinor : 0),
      days90PlusMinor: prev.days90PlusMinor + (bucket === "DAYS_90_PLUS" ? openMinor : 0),
      totalOpenMinor: prev.totalOpenMinor + openMinor
    });
  }

  return Array.from(grouped.values());
}

/**
 * Bütçe vs Gerçekleşen karşılaştırması.
 */
export function computeBudgetVsActual(
  budgets: readonly BudgetLine[],
  entries: readonly JournalEntry[],
  accounts: readonly ChartOfAccount[]
): readonly BudgetComparisonRow[] {
  const accountTypeMap = new Map(accounts.map((a) => [a.code, a.accountType]));
  const actualMap = new Map<string, number>();

  for (const entry of entries) {
    for (const line of entry.lines) {
      if (!line.costCenterId) continue;
      const key = `${entry.periodId}:${line.costCenterId}:${line.accountCode}`;
      const accType = accountTypeMap.get(line.accountCode);
      const signed =
        accType === "REVENUE" || accType === "LIABILITY" || accType === "EQUITY"
          ? line.creditMinor - line.debitMinor
          : line.debitMinor - line.creditMinor;
      actualMap.set(key, (actualMap.get(key) ?? 0) + signed);
    }
  }

  return budgets.map((b) => {
    const key = `${b.periodId}:${b.costCenterId}:${b.accountCode}`;
    const actualMinor = actualMap.get(key) ?? 0;
    const varianceMinor = actualMinor - b.budgetMinor;
    const varianceBps =
      b.budgetMinor === 0 ? 0 : Math.round((varianceMinor * 10_000) / b.budgetMinor);
    return {
      costCenterId: b.costCenterId,
      accountCode: b.accountCode,
      budgetMinor: b.budgetMinor,
      actualMinor,
      varianceMinor,
      varianceBps,
      currency: b.currency
    };
  });
}

const REVENUE_SECTIONS = new Set<UsaliSection>([
  "ROOMS_REVENUE",
  "FB_REVENUE",
  "OTHER_OPERATING_REVENUE"
]);

/**
 * USALI gelir-gider ve GOP (Gross Operating Profit) hesaplaması.
 */
export function computeUsaliStatement(
  mappings: readonly UsaliMapping[],
  entries: readonly JournalEntry[],
  currency: CurrencyCode = "TRY"
): UsaliStatement {
  const mappingByAccount = new Map(mappings.map((m) => [m.accountCode, m.usaliSection]));
  const sectionAgg = new Map<
    UsaliSection,
    { amountMinor: number; accounts: Set<string>; entryIds: Set<UUID> }
  >();

  for (const entry of entries) {
    if (entry.currency !== currency) continue;
    for (const line of entry.lines) {
      const section = mappingByAccount.get(line.accountCode);
      if (!section) continue;
      const prev = sectionAgg.get(section) ?? {
        amountMinor: 0,
        accounts: new Set<string>(),
        entryIds: new Set<UUID>()
      };
      const delta = REVENUE_SECTIONS.has(section)
        ? line.creditMinor - line.debitMinor
        : line.debitMinor - line.creditMinor;
      prev.amountMinor += delta;
      prev.accounts.add(line.accountCode);
      prev.entryIds.add(entry.id);
      sectionAgg.set(section, prev);
    }
  }

  const getAmt = (section: UsaliSection) => sectionAgg.get(section)?.amountMinor ?? 0;

  const roomsProfitMinor = getAmt("ROOMS_REVENUE") - getAmt("ROOMS_EXPENSE");
  const fbProfitMinor = getAmt("FB_REVENUE") - getAmt("FB_EXPENSE");
  const otherOperatingProfitMinor =
    getAmt("OTHER_OPERATING_REVENUE") - getAmt("OTHER_OPERATING_EXPENSE");
  const totalDepartmentalProfitMinor =
    roomsProfitMinor + fbProfitMinor + otherOperatingProfitMinor;

  const totalUndistributedExpensesMinor =
    getAmt("UNDISTRIBUTED_ADMIN") +
    getAmt("UNDISTRIBUTED_MARKETING") +
    getAmt("UNDISTRIBUTED_MAINTENANCE") +
    getAmt("UNDISTRIBUTED_UTILITIES");

  const gopMinor = totalDepartmentalProfitMinor - totalUndistributedExpensesMinor;
  const totalRevenueMinor =
    getAmt("ROOMS_REVENUE") + getAmt("FB_REVENUE") + getAmt("OTHER_OPERATING_REVENUE");
  const gopMarginBps =
    totalRevenueMinor === 0 ? 0 : Math.round((gopMinor * 10_000) / totalRevenueMinor);

  const sections = Array.from(sectionAgg.entries()).map(([section, agg]) => ({
    section,
    amountMinor: agg.amountMinor,
    accountCodes: Array.from(agg.accounts).sort(),
    journalEntryIds: Array.from(agg.entryIds)
  }));

  return {
    roomsProfitMinor,
    fbProfitMinor,
    otherOperatingProfitMinor,
    totalDepartmentalProfitMinor,
    totalUndistributedExpensesMinor,
    gopMinor,
    totalRevenueMinor,
    gopMarginBps,
    sections,
    currency
  };
}

/**
 * KVKK yasal saklama süresi kontrolü: saklama süresi dolmamış kayıt silinemez.
 */
export function isWithinLegalRetention(
  policy: RetentionPolicy,
  recordDate: BusinessDate,
  currentDate: BusinessDate
): boolean {
  if (policy.retentionYears <= 0) return false;
  const [yStr, mStr, dStr] = recordDate.split("-");
  const expiryYear = Number(yStr) + policy.retentionYears;
  const expiryDate = `${String(expiryYear).padStart(4, "0")}-${mStr}-${dStr}` as BusinessDate;
  return compareBusinessDate(currentDate, expiryDate) <= 0;
}

/**
 * e-Defter aktarım paketi doğrulaması ve üretimi (Yevmiye + Kebir özeti).
 */
export function buildEDefterExportPackage(
  periodCode: string,
  entries: readonly JournalEntry[],
  accounts: readonly ChartOfAccount[],
  currency: CurrencyCode = "TRY"
): {
  readonly periodCode: string;
  readonly entryCount: number;
  readonly totalDebitMinor: number;
  readonly totalCreditMinor: number;
  readonly xmlPayload: string;
} {
  const periodEntries = entries.filter((e) => e.currency === currency);
  const trialBalance = computeTrialBalance(accounts, periodEntries, currency);
  if (!trialBalance.isBalanced) {
    throw new Error(
      `e-Defter üretilemedi: ${periodCode} dönemi mizanı dengede değil.`
    );
  }

  const linesXml = periodEntries
    .map(
      (e) =>
        `  <JournalEntry number="${e.entryNumber}" date="${e.businessDate}" source="${e.sourceType}" lines="${e.lines.length}" />`
    )
    .join("\n");

  const xmlPayload = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<EDefterPackage period="${periodCode}" currency="${currency}" totalDebitMinor="${trialBalance.totalDebitMinor}" totalCreditMinor="${trialBalance.totalCreditMinor}">`,
    linesXml,
    `</EDefterPackage>`
  ].join("\n");

  return {
    periodCode,
    entryCount: periodEntries.length,
    totalDebitMinor: trialBalance.totalDebitMinor,
    totalCreditMinor: trialBalance.totalCreditMinor,
    xmlPayload
  };
}
