import { randomUUID } from "node:crypto";
import {
  buildFolioReversalEntry,
  computeFolioBalances,
  convertCurrencyMinor
} from "@/domain/pos/pos-rules";
import type {
  Folio,
  FolioEntry,
  FolioPayment,
  FolioSourceModule,
  FolioWindow,
  FolioWindowType,
  PaymentMethod,
  PaymentProviderToken
} from "@/domain/pos/types";
import type { FolioBalanceSummary } from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode, RoundingMode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { FolioGateway } from "@/service/pms/front-desk-service";
import type { PaymentProviderAdapter } from "@/service/pos/payment-adapter";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";

/**
 * Dijital Folio Servisi.
 * Kural 5: Kayıt silme yolu yoktur; iptal ve iade yalnızca ters kayıtla yapılır.
 * Kabul: Folio toplamı her zaman hareketlerin toplamına eşittir.
 */
export class InMemoryFolioService implements FolioGateway {
  private readonly folios = new Map<string, Folio>();

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore,
    private readonly paymentAdapter: PaymentProviderAdapter
  ) {}

  private key(tenantId: UUID, propertyId: UUID, folioId: UUID): string {
    return `${tenantId}:${propertyId}:${folioId}`;
  }

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  seedFolio(folio: Folio): void {
    this.folios.set(this.key(folio.tenantId, folio.propertyId, folio.id), folio);
  }

  getFolio(tenantId: UUID, propertyId: UUID, folioId: UUID): Folio {
    const found = this.folios.get(this.key(tenantId, propertyId, folioId));
    if (!found) {
      throw new Error(`Folio bulunamadı: ${folioId}`);
    }
    return found;
  }

  findFolioByReservation(tenantId: UUID, propertyId: UUID, reservationId: UUID): Folio | undefined {
    for (const folio of this.folios.values()) {
      if (
        folio.tenantId === tenantId &&
        folio.propertyId === propertyId &&
        folio.reservationId === reservationId
      ) {
        return folio;
      }
    }
    return undefined;
  }

  listFolios(tenantId: UUID, propertyId: UUID): readonly Folio[] {
    return Array.from(this.folios.values()).filter(
      (f) => f.tenantId === tenantId && f.propertyId === propertyId
    );
  }

  getOrCreateReservationFolio(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly reservationId: UUID;
    readonly guestId: UUID | null;
    readonly currency: CurrencyCode;
  }): Folio {
    const existing = this.findFolioByReservation(
      params.tenantId,
      params.propertyId,
      params.reservationId
    );
    if (existing) return existing;

    const folioId = randomUUID();
    const guestWindow: FolioWindow = {
      id: randomUUID(),
      folioId,
      windowNumber: 1,
      windowType: "GUEST",
      label: "Misafir Penceresi"
    };
    const folio: Folio = {
      id: folioId,
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      reservationId: params.reservationId,
      guestId: params.guestId,
      currency: params.currency,
      status: "OPEN",
      windows: [guestWindow],
      entries: [],
      payments: [],
      version: 1
    };
    this.folios.set(this.key(params.tenantId, params.propertyId, folioId), folio);
    return folio;
  }

  createWalkInFolio(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly currency: CurrencyCode;
    readonly label?: string;
  }): Folio {
    const folioId = randomUUID();
    const window1: FolioWindow = {
      id: randomUUID(),
      folioId,
      windowNumber: 1,
      windowType: "GUEST",
      label: params.label ?? "POS Adisyon"
    };
    const folio: Folio = {
      id: folioId,
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      reservationId: null,
      guestId: null,
      currency: params.currency,
      status: "OPEN",
      windows: [window1],
      entries: [],
      payments: [],
      version: 1
    };
    this.folios.set(this.key(params.tenantId, params.propertyId, folioId), folio);
    return folio;
  }

  addWindow(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly folioId: UUID;
    readonly windowType: FolioWindowType;
    readonly label: string;
    readonly companyName?: string;
    readonly taxId?: string;
  }): FolioWindow {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.FOLIO_WINDOW_MANAGE, {
      propertyId: params.propertyId
    });

    const folio = this.getFolio(params.tenantId, params.propertyId, params.folioId);
    const nextNumber = folio.windows.reduce((max, w) => Math.max(max, w.windowNumber), 0) + 1;

    const newWindow: FolioWindow = {
      id: randomUUID(),
      folioId: folio.id,
      windowNumber: nextNumber,
      windowType: params.windowType,
      label: params.label,
      companyName: params.companyName,
      taxId: params.taxId
    };

    const updated: Folio = {
      ...folio,
      windows: [...folio.windows, newWindow],
      version: folio.version + 1
    };
    this.folios.set(this.key(params.tenantId, params.propertyId, folio.id), updated);
    return newWindow;
  }

  appendChargeEntry(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly folioId: UUID;
    readonly windowId?: UUID;
    readonly sourceModule: FolioSourceModule;
    readonly sourceRefId: string;
    readonly description: string;
    readonly amountMinor: number;
    readonly currency: CurrencyCode;
    readonly businessDate: BusinessDate;
    readonly idempotencyKey: string;
  }): FolioEntry {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.FOLIO_CHARGE_CREATE, {
      propertyId: params.propertyId,
      amountMinor: params.amountMinor
    });

    if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
      throw new Error("Folio harcama tutarı pozitif tam sayı olmalıdır");
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "folio.charge",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const folio = this.getFolio(params.tenantId, params.propertyId, params.folioId);
        const targetWindow =
          folio.windows.find((w) => w.id === params.windowId) ?? folio.windows[0];
        if (!targetWindow) {
          throw new Error("Folio penceresi bulunamadı");
        }

        const entry: FolioEntry = {
          id: randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          windowId: targetWindow.id,
          entryType: "CHARGE",
          sourceModule: params.sourceModule,
          sourceRefId: params.sourceRefId,
          description: params.description,
          signedAmountMinor: params.amountMinor,
          currency: params.currency,
          businessDate: params.businessDate,
          createdBy: params.subject.userId,
          createdAt: new Date().toISOString()
        };

        const updated: Folio = {
          ...folio,
          entries: [...folio.entries, entry],
          status: "OPEN",
          version: folio.version + 1
        };
        this.folios.set(this.key(params.tenantId, params.propertyId, folio.id), updated);

        this.auditStore.append({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          actorUserId: params.subject.userId,
          action: "folio.charge.posted",
          entityType: "folio_entry",
          entityId: entry.id,
          after: {
            folioId: folio.id,
            windowId: targetWindow.id,
            signedAmountMinor: entry.signedAmountMinor,
            sourceModule: entry.sourceModule,
            sourceRefId: entry.sourceRefId
          }
        });

        return entry;
      }
    );
  }

  recordFolioPayment(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly folioId: UUID;
    readonly windowId?: UUID;
    readonly method: PaymentMethod;
    readonly originalAmountMinor: number;
    readonly originalCurrency: CurrencyCode;
    readonly exchangeRateScaled?: number;
    readonly rounding?: RoundingMode;
    readonly providerTokenInput?: string;
    readonly businessDate: BusinessDate;
    readonly idempotencyKey: string;
    readonly description?: string;
  }): { readonly payment: FolioPayment; readonly entry: FolioEntry; readonly folio: Folio } {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.FOLIO_PAYMENT_CREATE, {
      propertyId: params.propertyId,
      amountMinor: params.originalAmountMinor
    });

    if (!Number.isSafeInteger(params.originalAmountMinor) || params.originalAmountMinor <= 0) {
      throw new Error("Tahsilat tutarı pozitif tam sayı olmalıdır");
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "folio.payment",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const folio = this.getFolio(params.tenantId, params.propertyId, params.folioId);
        const targetWindow =
          folio.windows.find((w) => w.id === params.windowId) ?? folio.windows[0];
        if (!targetWindow) {
          throw new Error("Folio penceresi bulunamadı");
        }

        const exchangeRateScaled =
          params.originalCurrency === folio.currency
            ? 10_000
            : (params.exchangeRateScaled ?? 10_000);

        const baseAmountMinor = convertCurrencyMinor({
          amountMinor: params.originalAmountMinor,
          fromCurrency: params.originalCurrency,
          toCurrency: folio.currency,
          exchangeRateScaled,
          rounding: params.rounding
        });

        let providerToken: PaymentProviderToken | undefined;
        if (params.method === "CARD") {
          providerToken = this.paymentAdapter.capture({
            amountMinor: params.originalAmountMinor,
            currency: params.originalCurrency,
            providerTokenInput: params.providerTokenInput ?? "tok_sim_default",
            idempotencyKey: params.idempotencyKey
          });
        }

        const now = new Date().toISOString();
        const payment: FolioPayment = {
          id: randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          windowId: targetWindow.id,
          method: params.method,
          originalAmountMinor: params.originalAmountMinor,
          originalCurrency: params.originalCurrency,
          exchangeRateScaled,
          baseAmountMinor,
          baseCurrency: folio.currency,
          providerToken,
          receivedBy: params.subject.userId,
          businessDate: params.businessDate,
          createdAt: now
        };

        const entry: FolioEntry = {
          id: randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          windowId: targetWindow.id,
          entryType: "PAYMENT",
          sourceModule: "POS",
          sourceRefId: payment.id,
          description:
            params.description ??
            `Tahsilat (${params.method}) ${params.originalAmountMinor / 100} ${params.originalCurrency}`,
          signedAmountMinor: -baseAmountMinor,
          currency: folio.currency,
          businessDate: params.businessDate,
          createdBy: params.subject.userId,
          createdAt: now
        };

        const nextEntries = [...folio.entries, entry];
        const balances = computeFolioBalances(nextEntries);
        const updated: Folio = {
          ...folio,
          entries: nextEntries,
          payments: [...folio.payments, payment],
          status: balances.totalBalanceMinor === 0 ? "SETTLED" : "OPEN",
          version: folio.version + 1
        };
        this.folios.set(this.key(params.tenantId, params.propertyId, folio.id), updated);

        this.auditStore.append({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          actorUserId: params.subject.userId,
          action: "folio.payment.recorded",
          entityType: "folio_payment",
          entityId: payment.id,
          after: {
            folioId: folio.id,
            method: payment.method,
            baseAmountMinor: payment.baseAmountMinor,
            originalCurrency: payment.originalCurrency,
            exchangeRateScaled: payment.exchangeRateScaled
          }
        });

        return { payment, entry, folio: updated };
      }
    );
  }

  /**
   * Folio penceresi arasında tutar aktarma (ör. Misafir -> Firma penceresi).
   * Orijinal kayıt değişmez; TRANSFER_OUT + TRANSFER_IN çifti ile net toplam korunur.
   */
  transferBetweenWindows(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly folioId: UUID;
    readonly fromWindowId: UUID;
    readonly toWindowId: UUID;
    readonly amountMinor: number;
    readonly description: string;
    readonly businessDate: BusinessDate;
  }): readonly [FolioEntry, FolioEntry] {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.FOLIO_WINDOW_MANAGE, {
      propertyId: params.propertyId
    });

    if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
      throw new Error("Aktarım tutarı pozitif tam sayı olmalıdır");
    }
    if (params.fromWindowId === params.toWindowId) {
      throw new Error("Kaynak ve hedef pencere aynı olamaz");
    }

    const folio = this.getFolio(params.tenantId, params.propertyId, params.folioId);
    const fromWin = folio.windows.find((w) => w.id === params.fromWindowId);
    const toWin = folio.windows.find((w) => w.id === params.toWindowId);
    if (!fromWin || !toWin) {
      throw new Error("Kaynak veya hedef folio penceresi bulunamadı");
    }

    const now = new Date().toISOString();
    const transferRef = randomUUID();

    const outEntry: FolioEntry = {
      id: randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      folioId: folio.id,
      windowId: fromWin.id,
      entryType: "TRANSFER_OUT",
      sourceModule: "POS",
      sourceRefId: transferRef,
      description: `Aktarım Çıkış -> ${toWin.label}: ${params.description}`,
      signedAmountMinor: -params.amountMinor,
      currency: folio.currency,
      businessDate: params.businessDate,
      createdBy: params.subject.userId,
      createdAt: now
    };

    const inEntry: FolioEntry = {
      id: randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      folioId: folio.id,
      windowId: toWin.id,
      entryType: "TRANSFER_IN",
      sourceModule: "POS",
      sourceRefId: transferRef,
      description: `Aktarım Giriş <- ${fromWin.label}: ${params.description}`,
      signedAmountMinor: params.amountMinor,
      currency: folio.currency,
      businessDate: params.businessDate,
      createdBy: params.subject.userId,
      createdAt: now
    };

    const updated: Folio = {
      ...folio,
      entries: [...folio.entries, outEntry, inEntry],
      version: folio.version + 1
    };
    this.folios.set(this.key(params.tenantId, params.propertyId, folio.id), updated);

    this.auditStore.append({
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId: params.subject.userId,
      action: "folio.window.transferred",
      entityType: "folio",
      entityId: folio.id,
      after: {
        fromWindowId: fromWin.id,
        toWindowId: toWin.id,
        amountMinor: params.amountMinor
      }
    });

    return [outEntry, inEntry];
  }

  /**
   * İptal / iade yalnızca ters kayıtla yapılır; orijinal kayıt asla silinmez veya değiştirilmez.
   */
  reverseFolioEntry(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly folioId: UUID;
    readonly entryId: UUID;
    readonly reason: string;
    readonly businessDate: BusinessDate;
  }): FolioEntry {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    const folio = this.getFolio(params.tenantId, params.propertyId, params.folioId);
    const original = folio.entries.find((e) => e.id === params.entryId);
    if (!original) {
      throw new Error(`Folio hareketi bulunamadı: ${params.entryId}`);
    }

    assertCan(params.subject, PERMISSIONS.FOLIO_REFUND_APPROVE, {
      propertyId: params.propertyId,
      amountMinor: Math.abs(original.signedAmountMinor)
    });

    const alreadyReversed = folio.entries.some((e) => e.reversedEntryId === original.id);
    if (alreadyReversed) {
      throw new Error("Bu hareket için zaten ters kayıt oluşturulmuş");
    }

    const reversal = buildFolioReversalEntry({
      id: randomUUID(),
      originalEntry: original,
      reason: params.reason,
      createdBy: params.subject.userId,
      businessDate: params.businessDate,
      createdAt: new Date().toISOString()
    });

    const nextEntries = [...folio.entries, reversal];
    const balances = computeFolioBalances(nextEntries);
    const updated: Folio = {
      ...folio,
      entries: nextEntries,
      status: balances.totalBalanceMinor === 0 ? "SETTLED" : "OPEN",
      version: folio.version + 1
    };
    this.folios.set(this.key(params.tenantId, params.propertyId, folio.id), updated);

    this.auditStore.append({
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId: params.subject.userId,
      action: "folio.entry.reversed",
      entityType: "folio_entry",
      entityId: reversal.id,
      after: {
        originalEntryId: original.id,
        signedAmountMinor: reversal.signedAmountMinor,
        reason: reversal.reason
      }
    });

    return reversal;
  }

  getFolioTotals(tenantId: UUID, propertyId: UUID, folioId: UUID) {
    const folio = this.getFolio(tenantId, propertyId, folioId);
    return computeFolioBalances(folio.entries);
  }

  // ---- FolioGateway (Faz 6 entegrasyonu) ----

  getFolioBalance(tenantId: UUID, propertyId: UUID, reservationId: UUID): FolioBalanceSummary {
    const folio = this.findFolioByReservation(tenantId, propertyId, reservationId);
    if (!folio) {
      return {
        reservationId,
        chargesMinor: 0,
        paymentsMinor: 0,
        balanceMinor: 0,
        currency: "TRY",
        hasOpenItems: false
      };
    }
    const totals = computeFolioBalances(folio.entries);
    return {
      reservationId,
      chargesMinor: totals.totalChargesMinor,
      paymentsMinor: totals.totalPaymentsMinor,
      balanceMinor: totals.totalBalanceMinor,
      currency: folio.currency,
      hasOpenItems: folio.status === "OPEN" && totals.totalBalanceMinor > 0
    };
  }

  postCharge(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly reservationId: UUID;
    readonly amountMinor: number;
    readonly currency: CurrencyCode;
    readonly description: string;
    readonly idempotencyKey: string;
  }): void {
    executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "folio.gateway.charge",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const folio = this.getOrCreateReservationFolio({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          reservationId: params.reservationId,
          guestId: null,
          currency: params.currency
        });
        const entry: FolioEntry = {
          id: randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          windowId: folio.windows[0]!.id,
          entryType: "CHARGE",
          sourceModule: "PMS",
          sourceRefId: params.reservationId,
          description: params.description,
          signedAmountMinor: params.amountMinor,
          currency: params.currency,
          businessDate: new Date().toISOString().slice(0, 10) as BusinessDate,
          createdBy: "00000000-0000-0000-0000-000000000000",
          createdAt: new Date().toISOString()
        };
        const updated: Folio = {
          ...folio,
          entries: [...folio.entries, entry],
          status: "OPEN",
          version: folio.version + 1
        };
        this.folios.set(this.key(params.tenantId, params.propertyId, folio.id), updated);
      }
    );
  }

  recordPayment(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly reservationId: UUID;
    readonly amountMinor: number;
    readonly currency: CurrencyCode;
    readonly description: string;
    readonly idempotencyKey: string;
  }): void {
    executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "folio.gateway.payment",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const folio = this.getOrCreateReservationFolio({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          reservationId: params.reservationId,
          guestId: null,
          currency: params.currency
        });
        const entry: FolioEntry = {
          id: randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          windowId: folio.windows[0]!.id,
          entryType: "PAYMENT",
          sourceModule: "PMS",
          sourceRefId: params.reservationId,
          description: params.description,
          signedAmountMinor: -params.amountMinor,
          currency: params.currency,
          businessDate: new Date().toISOString().slice(0, 10) as BusinessDate,
          createdBy: "00000000-0000-0000-0000-000000000000",
          createdAt: new Date().toISOString()
        };
        const nextEntries = [...folio.entries, entry];
        const balances = computeFolioBalances(nextEntries);
        const updated: Folio = {
          ...folio,
          entries: nextEntries,
          status: balances.totalBalanceMinor === 0 ? "SETTLED" : "OPEN",
          version: folio.version + 1
        };
        this.folios.set(this.key(params.tenantId, params.propertyId, folio.id), updated);
      }
    );
  }
}
