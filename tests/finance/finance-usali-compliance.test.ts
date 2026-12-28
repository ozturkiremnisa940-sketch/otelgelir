import { describe, expect, it } from "vitest";
import { PHASE2_SEED } from "@/data/seed";
import type { AuthSubject } from "@/domain/rbac/can";
import { InMemoryAuditStore, verifyAuditChain } from "@/service/audit/audit-log";
import { InMemoryFinanceApArService } from "@/service/finance/finance-ap-ar-service";
import {
  InMemoryFinanceComplianceService,
  SimulatedEInvoiceAdapter
} from "@/service/finance/finance-compliance-service";
import { InMemoryFinanceLedgerService } from "@/service/finance/finance-ledger-service";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const tenantA = PHASE2_SEED.tenants[0]!.id;
const propA1 = PHASE2_SEED.properties[0]!.id;
const propA2 = PHASE2_SEED.properties[1]!.id;
const tenantB = PHASE2_SEED.tenants[1]!.id;

const managerSubject: AuthSubject = {
  userId: "12000000-0000-4000-8000-000000000001",
  tenantId: tenantA,
  activePropertyId: propA1,
  roleCode: "PROPERTY_MANAGER",
  departmentId: null,
  mfaRequired: true,
  mfaVerified: true,
  activeShiftId: "shift-fin-1"
};

const accountantSubject: AuthSubject = {
  userId: "12000000-0000-4000-8000-000000000006",
  tenantId: tenantA,
  activePropertyId: propA1,
  roleCode: "ACCOUNTANT",
  departmentId: null,
  mfaRequired: true,
  mfaVerified: true,
  activeShiftId: "shift-fin-2"
};

const frontDeskSubject: AuthSubject = {
  userId: "12000000-0000-4000-8000-000000000003",
  tenantId: tenantA,
  activePropertyId: propA1,
  roleCode: "FRONT_DESK",
  departmentId: null,
  mfaRequired: false,
  mfaVerified: false,
  activeShiftId: "shift-fin-3"
};

function setupFinance() {
  const auditStore = new InMemoryAuditStore();
  const idempotencyStore = new InMemoryIdempotencyStore();
  const ledger = new InMemoryFinanceLedgerService(auditStore, idempotencyStore);
  const apar = new InMemoryFinanceApArService(ledger, auditStore, idempotencyStore);
  const compliance = new InMemoryFinanceComplianceService(
    ledger,
    auditStore,
    new SimulatedEInvoiceAdapter(1)
  );

  const accountSeeds = [
    {
      code: "102",
      name: "Bankalar",
      accountType: "ASSET" as const,
      normalBalance: "DEBIT" as const
    },
    {
      code: "120",
      name: "Alıcılar",
      accountType: "ASSET" as const,
      normalBalance: "DEBIT" as const
    },
    {
      code: "150",
      name: "Stoklar",
      accountType: "ASSET" as const,
      normalBalance: "DEBIT" as const
    },
    {
      code: "191",
      name: "İndirilecek KDV",
      accountType: "ASSET" as const,
      normalBalance: "DEBIT" as const
    },
    {
      code: "320",
      name: "Satıcılar",
      accountType: "LIABILITY" as const,
      normalBalance: "CREDIT" as const
    },
    {
      code: "391",
      name: "Hesaplanan KDV",
      accountType: "LIABILITY" as const,
      normalBalance: "CREDIT" as const
    },
    {
      code: "392",
      name: "Konaklama Vergisi",
      accountType: "LIABILITY" as const,
      normalBalance: "CREDIT" as const
    },
    {
      code: "600",
      name: "Oda Gelirleri",
      accountType: "REVENUE" as const,
      normalBalance: "CREDIT" as const
    },
    {
      code: "601",
      name: "F&B Gelirleri",
      accountType: "REVENUE" as const,
      normalBalance: "CREDIT" as const
    },
    {
      code: "740",
      name: "F&B Giderleri",
      accountType: "EXPENSE" as const,
      normalBalance: "DEBIT" as const
    },
    {
      code: "770",
      name: "Genel Yönetim",
      accountType: "EXPENSE" as const,
      normalBalance: "DEBIT" as const
    }
  ];

  for (const acc of accountSeeds) {
    ledger.upsertAccount(accountantSubject, { tenantId: tenantA, propertyId: propA1, ...acc });
  }

  const period = ledger.createPeriod(accountantSubject, {
    tenantId: tenantA,
    propertyId: propA1,
    code: "2026-12",
    startDate: "2026-12-01",
    endDate: "2026-12-31"
  });

  const ccRooms = ledger.upsertCostCenter(accountantSubject, {
    tenantId: tenantA,
    propertyId: propA1,
    code: "CC-ROOMS",
    name: "Odalar",
    departmentType: "ROOMS"
  });

  const bankAcc = ledger.createCashBankAccount(accountantSubject, {
    tenantId: tenantA,
    propertyId: propA1,
    kind: "BANK",
    code: "BNK-01",
    name: "Ana Vadesiz TRY",
    ledgerAccountCode: "102",
    currency: "TRY",
    initialBalanceMinor: 1_000_000
  });

  const supplier = ledger.createCounterparty(accountantSubject, {
    tenantId: tenantA,
    propertyId: propA1,
    kind: "SUPPLIER",
    code: "SUP-01",
    name: "Ege Gıda A.Ş.",
    taxNumber: "9876543210",
    currency: "TRY"
  });

  return { auditStore, ledger, apar, compliance, period, ccRooms, bankAcc, supplier };
}

describe("Faz 9: Finans, USALI ve Türkiye Mevzuat Uyumu", () => {
  it("kabul kriteri: çift taraflı yevmiye dengede olmalı, mizan dengelenmeli ve rapor satırından kaynak işleme inilebilmeli", async () => {
    const { ledger, auditStore, ccRooms } = setupFinance();

    const saleSourceId = "a0000000-0000-4000-8000-000000000001";
    const entry = await ledger.postFromDomainEvent(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      eventType: "POS_SALE",
      sourceId: saleSourceId,
      businessDate: "2026-12-27",
      netMinor: 100_000,
      taxMinor: 10_000,
      accommodationTaxMinor: 2_000,
      currency: "TRY",
      costCenterId: ccRooms.id,
      idempotencyKey: "sale-evt-1"
    });

    const tb = ledger.getTrialBalance(accountantSubject, tenantA, propA1, "TRY");
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebitMinor).toBe(112_000);
    expect(tb.totalCreditMinor).toBe(112_000);

    // Rapor satırından kaynak işleme drill-down
    const revenueRow = tb.rows.find((r) => r.accountCode === "600");
    expect(revenueRow?.journalEntryIds).toContain(entry.id);
    const drilled = ledger.drillDownByAccount(accountantSubject, tenantA, propA1, "600");
    expect(drilled).toHaveLength(1);
    expect(drilled[0]!.sourceType).toBe("POS_SALE");
    expect(drilled[0]!.sourceId).toBe(saleSourceId);

    // Dengesiz fiş reddedilir
    await expect(
      ledger.postJournalEntry(accountantSubject, {
        tenantId: tenantA,
        propertyId: propA1,
        businessDate: "2026-12-27",
        description: "Dengesiz Fiş",
        sourceType: "MANUAL",
        sourceId: "a0000000-0000-4000-8000-000000000099",
        lines: [
          {
            accountCode: "102",
            debitMinor: 50_000,
            creditMinor: 0,
            currency: "TRY",
            description: "Borç"
          },
          {
            accountCode: "600",
            debitMinor: 0,
            creditMinor: 40_000,
            currency: "TRY",
            description: "Alacak"
          }
        ],
        idempotencyKey: "unbalanced-1"
      })
    ).rejects.toThrow("dengede değil");

    // Ters kayıtla düzeltme
    const reversal = await ledger.reverseJournalEntry(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      journalEntryId: entry.id,
      businessDate: "2026-12-27",
      reason: "Hatalı departman",
      idempotencyKey: "rev-1"
    });
    expect(reversal.sourceType).toBe("REVERSAL");
    const tbAfterReversal = ledger.getTrialBalance(accountantSubject, tenantA, propA1, "TRY");
    expect(tbAfterReversal.isBalanced).toBe(true);
    expect(tbAfterReversal.rows.find((r) => r.accountCode === "600")?.netBalanceMinor).toBe(0);

    expect(verifyAuditChain(auditStore.listByTenant(tenantA)).valid).toBe(true);
  });

  it("dönem kilidi sonrası kilitli tarihe yevmiye işlenemez", async () => {
    const { ledger, period } = setupFinance();

    const locked = ledger.lockPeriod(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      periodId: period.id,
      expectedVersion: 1,
      reason: "Aralık ay kapanışı"
    });
    expect(locked.status).toBe("LOCKED");

    await expect(
      ledger.postFromDomainEvent(accountantSubject, {
        tenantId: tenantA,
        propertyId: propA1,
        eventType: "FOLIO_PAYMENT",
        sourceId: "a0000000-0000-4000-8000-000000000002",
        businessDate: "2026-12-27",
        netMinor: 50_000,
        taxMinor: 0,
        currency: "TRY",
        idempotencyKey: "locked-period-1"
      })
    ).rejects.toThrow("Dönem kilitli");
  });

  it("fatura yaşlandırma, maker-checker ödeme onayı ve banka mutabakatı", async () => {
    const { ledger, apar, bankAcc, supplier } = setupFinance();

    const inv = await apar.createAndPostInvoice(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      direction: "PURCHASE",
      invoiceNumber: "AL-2026-002",
      counterpartyId: supplier.id,
      issueDate: "2026-12-01",
      dueDate: "2026-12-10",
      subtotalMinor: 200_000,
      vatMinor: 20_000,
      revenueOrExpenseAccountCode: "740",
      currency: "TRY",
      idempotencyKey: "inv-2"
    });

    const aging = apar.getAgingReport(accountantSubject, tenantA, propA1, "2026-12-27", "TRY");
    expect(aging).toHaveLength(1);
    expect(aging[0]!.days1To30Minor).toBe(220_000);

    const payOrder = apar.requestPaymentOrder(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      invoiceId: inv.id,
      counterpartyId: supplier.id,
      cashBankAccountId: bankAcc.id,
      businessDate: "2026-12-27",
      amountMinor: 220_000,
      currency: "TRY",
      description: "Tedarikçi Havalesi"
    });

    // Kendi talebini onaylayamaz
    await expect(
      apar.approveAndExecutePaymentOrder(accountantSubject, {
        tenantId: tenantA,
        propertyId: propA1,
        paymentOrderId: payOrder.id,
        expectedVersion: 1,
        idempotencyKey: "pay-self-1"
      })
    ).rejects.toThrow("kendi talebini onaylayamaz");

    // Yönetici onaylar ve öder
    const executed = await apar.approveAndExecutePaymentOrder(managerSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      paymentOrderId: payOrder.id,
      expectedVersion: 1,
      idempotencyKey: "pay-exec-1"
    });
    expect(executed.status).toBe("EXECUTED");
    expect(executed.journalEntryId).not.toBeNull();

    // Banka ekstresi içe aktarma ve mutabakat
    const lines = await ledger.importBankStatement(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      cashBankAccountId: bankAcc.id,
      lines: [
        {
          transactionDate: "2026-12-27",
          reference: "HAV-1001",
          description: "Ege Gıda Ödemesi",
          amountMinor: -220_000,
          currency: "TRY"
        }
      ],
      idempotencyKey: "stmt-1"
    });
    const matched = ledger.reconcileBankStatementLine(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      statementLineId: lines[0]!.id,
      journalEntryId: executed.journalEntryId!
    });
    expect(matched.status).toBe("MATCHED");
  });

  it("USALI departman kârı, dağıtılmamış gider, GOP ve bütçe-gerçekleşen karşılaştırması hesaplanır", async () => {
    const { ledger, compliance, period, ccRooms } = setupFinance();

    compliance.upsertUsaliMapping(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      accountCode: "600",
      usaliSection: "ROOMS_REVENUE",
      labelTr: "Odalar Geliri",
      labelEn: "Rooms Revenue"
    });
    compliance.upsertUsaliMapping(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      accountCode: "740",
      usaliSection: "FB_EXPENSE",
      labelTr: "F&B Gideri",
      labelEn: "F&B Expense"
    });
    compliance.upsertUsaliMapping(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      accountCode: "770",
      usaliSection: "UNDISTRIBUTED_ADMIN",
      labelTr: "Genel Yönetim",
      labelEn: "Admin & General"
    });

    ledger.upsertBudgetLine(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      periodId: period.id,
      costCenterId: ccRooms.id,
      accountCode: "600",
      budgetMinor: 500_000,
      currency: "TRY"
    });

    await ledger.postJournalEntry(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      businessDate: "2026-12-27",
      description: "USALI Test Kaydı",
      sourceType: "MANUAL",
      sourceId: "a0000000-0000-4000-8000-000000000010",
      lines: [
        {
          accountCode: "102",
          debitMinor: 600_000,
          creditMinor: 0,
          currency: "TRY",
          description: "Banka"
        },
        {
          accountCode: "600",
          costCenterId: ccRooms.id,
          debitMinor: 0,
          creditMinor: 600_000,
          currency: "TRY",
          description: "Oda Geliri"
        },
        {
          accountCode: "740",
          debitMinor: 100_000,
          creditMinor: 0,
          currency: "TRY",
          description: "F&B Gider"
        },
        {
          accountCode: "770",
          debitMinor: 150_000,
          creditMinor: 0,
          currency: "TRY",
          description: "Admin Gider"
        },
        {
          accountCode: "102",
          debitMinor: 0,
          creditMinor: 250_000,
          currency: "TRY",
          description: "Banka Çıkış"
        }
      ],
      idempotencyKey: "usali-je-1"
    });

    const usali = compliance.getUsaliStatement(accountantSubject, tenantA, propA1, "TRY");
    expect(usali.roomsProfitMinor).toBe(600_000);
    expect(usali.fbProfitMinor).toBe(-100_000);
    expect(usali.totalDepartmentalProfitMinor).toBe(500_000);
    expect(usali.totalUndistributedExpensesMinor).toBe(150_000);
    expect(usali.gopMinor).toBe(350_000);

    const budgetCmp = ledger.getBudgetComparison(accountantSubject, tenantA, propA1);
    expect(budgetCmp[0]!.actualMinor).toBe(600_000);
    expect(budgetCmp[0]!.varianceMinor).toBe(100_000);
  });

  it("tarih geçerlilikli vergi kuralları, e-Fatura retry, e-Defter paketi ve KVKK yasal saklama koruması çalışır", async () => {
    const { ledger, compliance } = setupFinance();

    compliance.upsertTaxRule(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      taxType: "KDV",
      category: "ACCOMMODATION",
      rateBps: 800,
      effectiveFrom: "2020-01-01",
      effectiveTo: "2023-07-09"
    });
    compliance.upsertTaxRule(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      taxType: "KDV",
      category: "ACCOMMODATION",
      rateBps: 1000,
      effectiveFrom: "2023-07-10",
      effectiveTo: null
    });

    const oldTax = compliance.calculateTax(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      taxType: "KDV",
      category: "ACCOMMODATION",
      baseMinor: 100_000,
      currency: "TRY",
      businessDate: "2023-05-01"
    });
    expect(oldTax.taxMinor).toBe(8_000);

    const newTax = compliance.calculateTax(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      taxType: "KDV",
      category: "ACCOMMODATION",
      baseMinor: 100_000,
      currency: "TRY",
      businessDate: "2026-12-27"
    });
    expect(newTax.taxMinor).toBe(10_000);

    // e-Fatura test ortamı + retry
    const doc = compliance.queueEInvoice(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      invoiceId: "a0000000-0000-4000-8000-000000000020",
      profile: "E_FATURA",
      environment: "TEST"
    });
    const firstTry = await compliance.sendOrRetryEInvoice(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      eInvoiceId: doc.id
    });
    expect(firstTry.status).toBe("FAILED");
    expect(firstTry.retryCount).toBe(1);

    const retry = await compliance.sendOrRetryEInvoice(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      eInvoiceId: doc.id
    });
    expect(retry.status).toBe("SENT");

    const accepted = await compliance.refreshEInvoiceStatus(
      accountantSubject,
      tenantA,
      propA1,
      doc.id
    );
    expect(accepted.status).toBe("ACCEPTED");

    // e-Defter paketi
    await ledger.postFromDomainEvent(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      eventType: "FOLIO_PAYMENT",
      sourceId: "a0000000-0000-4000-8000-000000000021",
      businessDate: "2026-12-27",
      netMinor: 50_000,
      taxMinor: 0,
      currency: "TRY",
      idempotencyKey: "edefter-evt-1"
    });
    const eDefter = compliance.exportEDefter(accountantSubject, tenantA, propA1, "2026-12", "TRY");
    expect(eDefter.entryCount).toBe(1);
    expect(eDefter.totalDebitMinor).toBe(50_000);
    expect(eDefter.xmlPayload).toContain("<EDefterPackage");

    // KVKK: yasal saklama süresi devam eden fatura silme talebinden korunur
    compliance.upsertRetentionPolicy(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      resourceType: "INVOICE",
      retentionYears: 5,
      legalBasis: "VUK Md. 253"
    });

    const blockedErasure = compliance.processKvkkRequest(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      requestType: "ERASURE",
      subjectType: "GUEST",
      subjectId: "a0000000-0000-4000-8000-000000000030",
      resourceType: "INVOICE",
      recordBusinessDate: "2024-06-01",
      currentBusinessDate: "2026-12-27"
    });
    expect(blockedErasure.status).toBe("REJECTED_LEGAL_RETENTION");

    const allowedErasure = compliance.processKvkkRequest(accountantSubject, {
      tenantId: tenantA,
      propertyId: propA1,
      requestType: "ERASURE",
      subjectType: "GUEST",
      subjectId: "a0000000-0000-4000-8000-000000000031",
      resourceType: "MARKETING_CONSENT",
      recordBusinessDate: "2024-06-01",
      currentBusinessDate: "2026-12-27"
    });
    expect(allowedErasure.status).toBe("COMPLETED");
  });

  it("yetki ve kiracı/tesis izolasyonu: yetkisiz rol veya farklı tesis finans işlemi yapamaz", async () => {
    const { ledger } = setupFinance();

    expect(() => ledger.listAccounts(frontDeskSubject, tenantA, propA1)).toThrow();

    expect(() =>
      ledger.listAccounts({ ...accountantSubject, activePropertyId: propA2 }, tenantA, propA1)
    ).toThrow("kapsamı uyuşmazlığı");

    expect(() =>
      ledger.listAccounts({ ...accountantSubject, tenantId: tenantB }, tenantA, propA1)
    ).toThrow("kapsamı uyuşmazlığı");
  });
});
