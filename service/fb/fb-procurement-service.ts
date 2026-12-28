import { randomUUID } from "node:crypto";
import {
  computeMenuEngineeringMatrix,
  computeTheoreticalVsActualVariance,
  computeWeightedAverageConsumeCostMinor,
  convertToBaseUnit,
  evaluateThreeWayMatch
} from "@/domain/fb/fb-rules";
import type {
  GoodsReceipt,
  GoodsReceiptLine,
  MenuEngineeringItemInput,
  MenuEngineeringItemResult,
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseRequisition,
  PurchaseRequisitionLine,
  StockCount,
  StockCountLine,
  StockUnit,
  Supplier,
  SupplierInvoice,
  TheoreticalVsActualVariance,
  VarianceTask
} from "@/domain/fb/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryFbStockService } from "@/service/fb/fb-stock-service";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";

export class InMemoryFbProcurementService {
  private readonly suppliers = new Map<string, Supplier>();
  private readonly requisitions = new Map<string, PurchaseRequisition>();
  private readonly purchaseOrders = new Map<string, PurchaseOrder>();
  private readonly goodsReceipts = new Map<string, GoodsReceipt>();
  private readonly invoices = new Map<string, SupplierInvoice>();
  private readonly stockCounts = new Map<string, StockCount>();
  private readonly varianceTasks = new Map<string, VarianceTask>();

  constructor(
    private readonly stockService: InMemoryFbStockService,
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  createSupplier(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly code: string;
      readonly name: string;
      readonly taxNumber: string;
    }
  ): Supplier {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_PURCHASE_CREATE, { propertyId: input.propertyId });

    const now = new Date().toISOString();
    const supplier: Supplier = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      code: input.code,
      name: input.name,
      taxNumber: input.taxNumber,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.suppliers.set(supplier.id, supplier);
    return supplier;
  }

  listSuppliers(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly Supplier[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.suppliers.values()).filter(
      (s) => s.tenantId === tenantId && s.propertyId === propertyId
    );
  }

  createRequisition(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly requisitionNo: string;
      readonly warehouseId: UUID;
      readonly lines: readonly PurchaseRequisitionLine[];
      readonly notes?: string | null;
    }
  ): PurchaseRequisition {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_PURCHASE_CREATE, { propertyId: input.propertyId });

    const now = new Date().toISOString();
    const req: PurchaseRequisition = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      requisitionNo: input.requisitionNo,
      warehouseId: input.warehouseId,
      status: "SUBMITTED",
      lines: input.lines,
      requestedByUserId: subject.userId,
      approvedByUserId: null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.requisitions.set(req.id, req);
    return req;
  }

  decideRequisition(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly requisitionId: UUID;
      readonly approve: boolean;
    }
  ): PurchaseRequisition {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_PURCHASE_APPROVE, { propertyId: input.propertyId });

    const req = this.requisitions.get(input.requisitionId);
    if (!req || req.tenantId !== input.tenantId || req.propertyId !== input.propertyId) {
      throw new Error(`Satın alma talebi bulunamadı: ${input.requisitionId}`);
    }
    if (req.requestedByUserId === subject.userId) {
      throw new Error("Kendi oluşturduğunuz satın alma talebini onaylayamazsınız");
    }

    const updated: PurchaseRequisition = {
      ...req,
      status: input.approve ? "APPROVED" : "REJECTED",
      approvedByUserId: subject.userId,
      updatedAt: new Date().toISOString(),
      version: req.version + 1
    };
    this.requisitions.set(updated.id, updated);

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: input.approve ? "fb.requisition.approved" : "fb.requisition.rejected",
      entityType: "fb_purchase_requisition",
      entityId: updated.id,
      afterState: { status: updated.status }
    });
    return updated;
  }

  createPurchaseOrder(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly orderNo: string;
      readonly supplierId: UUID;
      readonly warehouseId: UUID;
      readonly requisitionId?: UUID | null;
      readonly lines: readonly {
        readonly stockItemId: UUID;
        readonly quantity: number;
        readonly unit: StockUnit;
        readonly lineTotalMinor: number;
      }[];
      readonly currency?: CurrencyCode;
    }
  ): PurchaseOrder {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_PURCHASE_CREATE, { propertyId: input.propertyId });

    const poLines: PurchaseOrderLine[] = input.lines.map((l) => {
      const item = this.stockService.getStockItem(input.tenantId, input.propertyId, l.stockItemId);
      if (!item) {
        throw new Error(`Stok kartı bulunamadı: ${l.stockItemId}`);
      }
      const orderedBaseQty = convertToBaseUnit(l.quantity, l.unit, item);
      const unitCostMinorPerThousandBase =
        orderedBaseQty > 0 ? Math.round((l.lineTotalMinor * 1000) / orderedBaseQty) : 0;
      return {
        stockItemId: l.stockItemId,
        orderedBaseQty,
        receivedBaseQty: 0,
        unitCostMinorPerThousandBase,
        lineTotalMinor: l.lineTotalMinor
      };
    });

    const totalAmountMinor = poLines.reduce((sum, l) => sum + l.lineTotalMinor, 0);
    const now = new Date().toISOString();

    const po: PurchaseOrder = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      orderNo: input.orderNo,
      supplierId: input.supplierId,
      warehouseId: input.warehouseId,
      requisitionId: input.requisitionId ?? null,
      status: "OPEN",
      lines: poLines,
      currency: input.currency ?? "TRY",
      totalAmountMinor,
      createdByUserId: subject.userId,
      approvedByUserId: null,
      createdAt: now,
      updatedAt: now,
      version: 1
    };

    this.purchaseOrders.set(po.id, po);
    if (input.requisitionId) {
      const req = this.requisitions.get(input.requisitionId);
      if (req && req.tenantId === input.tenantId && req.propertyId === input.propertyId) {
        this.requisitions.set(req.id, { ...req, status: "ORDERED", updatedAt: now });
      }
    }

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "fb.purchase_order.created",
      entityType: "fb_purchase_order",
      entityId: po.id,
      afterState: { orderNo: po.orderNo, totalAmountMinor }
    });

    return po;
  }

  /**
   * Mal kabul: kısmi teslim, fiyat/miktar farkı, lot/SKT kaydı ve ağırlıklı ortalama maliyet güncellemesi.
   */
  async receiveGoods(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly purchaseOrderId: UUID;
      readonly receiptNo: string;
      readonly businessDate: BusinessDate;
      readonly idempotencyKey: string;
      readonly lines: readonly {
        readonly stockItemId: UUID;
        readonly receivedQuantity: number;
        readonly unit: StockUnit;
        readonly totalCostMinor: number;
        readonly lotCode: string;
        readonly expiryDate: BusinessDate;
      }[];
    }
  ): Promise<GoodsReceipt> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_PURCHASE_CREATE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        actorId: subject.userId,
        operation: "fb.procurement.goods_receipt",
        key: input.idempotencyKey
      },
      async () => {
        const po = this.purchaseOrders.get(input.purchaseOrderId);
        if (!po || po.tenantId !== input.tenantId || po.propertyId !== input.propertyId) {
          throw new Error(`Satın alma siparişi bulunamadı: ${input.purchaseOrderId}`);
        }
        if (po.status === "CANCELLED" || po.status === "RECEIVED") {
          throw new Error(`Bu siparişe mal kabul yapılamaz: ${po.status}`);
        }

        const receiptId = randomUUID();
        const receiptLines: GoodsReceiptLine[] = [];
        const updatedPoLines = [...po.lines];

        for (const rl of input.lines) {
          const item = this.stockService.getStockItem(
            input.tenantId,
            input.propertyId,
            rl.stockItemId
          );
          if (!item) {
            throw new Error(`Stok kartı bulunamadı: ${rl.stockItemId}`);
          }
          const receivedBase = convertToBaseUnit(rl.receivedQuantity, rl.unit, item);
          const poLineIdx = updatedPoLines.findIndex((p) => p.stockItemId === rl.stockItemId);
          if (poLineIdx === -1) {
            throw new Error(`Siparişte bu ürün bulunamadı: ${rl.stockItemId}`);
          }
          const poLine = updatedPoLines[poLineIdx]!;
          const remainingExpected = poLine.orderedBaseQty - poLine.receivedBaseQty;
          const expectedProportionalCost =
            poLine.orderedBaseQty > 0
              ? Math.round((poLine.lineTotalMinor * receivedBase) / poLine.orderedBaseQty)
              : 0;

          updatedPoLines[poLineIdx] = {
            ...poLine,
            receivedBaseQty: poLine.receivedBaseQty + receivedBase
          };

          receiptLines.push({
            stockItemId: rl.stockItemId,
            orderedBaseQty: remainingExpected,
            receivedBaseQty: receivedBase,
            invoicedUnitTotalMinor: rl.totalCostMinor,
            lotCode: rl.lotCode,
            expiryDate: rl.expiryDate,
            quantityDiffBase: receivedBase - remainingExpected,
            priceDiffMinor: rl.totalCostMinor - expectedProportionalCost
          });

          this.stockService.receiveStockInternal({
            actorUserId: subject.userId,
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            warehouseId: po.warehouseId,
            stockItemId: rl.stockItemId,
            quantityBase: receivedBase,
            totalCostMinor: rl.totalCostMinor,
            lotCode: rl.lotCode,
            expiryDate: rl.expiryDate,
            movementType: "PURCHASE_RECEIPT",
            referenceType: "goods_receipt",
            referenceId: receiptId,
            businessDate: input.businessDate,
            reason: `Mal Kabul (${input.receiptNo})`
          });
        }

        const allReceived = updatedPoLines.every((l) => l.receivedBaseQty >= l.orderedBaseQty);
        const now = new Date().toISOString();
        this.purchaseOrders.set(po.id, {
          ...po,
          lines: updatedPoLines,
          status: allReceived ? "RECEIVED" : "PARTIALLY_RECEIVED",
          updatedAt: now,
          version: po.version + 1
        });

        const receipt: GoodsReceipt = {
          id: receiptId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          receiptNo: input.receiptNo,
          purchaseOrderId: po.id,
          warehouseId: po.warehouseId,
          lines: receiptLines,
          currency: po.currency,
          receivedByUserId: subject.userId,
          receivedAt: now,
          createdAt: now,
          updatedAt: now,
          version: 1
        };
        this.goodsReceipts.set(receipt.id, receipt);

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "fb.goods_receipt.created",
          entityType: "fb_goods_receipt",
          entityId: receipt.id,
          afterState: {
            receiptNo: receipt.receiptNo,
            poStatus: allReceived ? "RECEIVED" : "PARTIALLY_RECEIVED"
          }
        });

        return receipt;
      }
    );
  }

  /**
   * Sipariş – Mal Kabul – Fatura üçlü eşleşme (3-way match).
   */
  recordSupplierInvoiceAndMatch(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly invoiceNo: string;
      readonly purchaseOrderId: UUID;
      readonly goodsReceiptId: UUID;
      readonly invoicedTotalMinor: number;
    }
  ): SupplierInvoice {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_PURCHASE_APPROVE, { propertyId: input.propertyId });

    const po = this.purchaseOrders.get(input.purchaseOrderId);
    const gr = this.goodsReceipts.get(input.goodsReceiptId);
    if (!po || po.tenantId !== input.tenantId || po.propertyId !== input.propertyId) {
      throw new Error(`Satın alma siparişi bulunamadı: ${input.purchaseOrderId}`);
    }
    if (!gr || gr.tenantId !== input.tenantId || gr.propertyId !== input.propertyId) {
      throw new Error(`Mal kabul belgesi bulunamadı: ${input.goodsReceiptId}`);
    }

    const orderedTotalBase = po.lines.reduce((s, l) => s + l.orderedBaseQty, 0);
    const receivedTotalBase = gr.lines.reduce((s, l) => s + l.receivedBaseQty, 0);

    const match = evaluateThreeWayMatch({
      orderedBaseQty: orderedTotalBase,
      receivedBaseQty: receivedTotalBase,
      expectedTotalMinor: po.totalAmountMinor,
      invoicedTotalMinor: input.invoicedTotalMinor
    });

    const now = new Date().toISOString();
    const invoice: SupplierInvoice = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      invoiceNo: input.invoiceNo,
      purchaseOrderId: po.id,
      goodsReceiptId: gr.id,
      totalAmountMinor: input.invoicedTotalMinor,
      currency: po.currency,
      matchStatus: match.status,
      quantityVarianceBase: match.quantityVarianceBase,
      priceVarianceMinor: match.priceVarianceMinor,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.invoices.set(invoice.id, invoice);

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "fb.invoice.three_way_matched",
      entityType: "fb_supplier_invoice",
      entityId: invoice.id,
      afterState: {
        matchStatus: invoice.matchStatus,
        quantityVarianceBase: invoice.quantityVarianceBase,
        priceVarianceMinor: invoice.priceVarianceMinor
      }
    });

    return invoice;
  }

  /**
   * Mobil sayım başlatma (kör sayım seçeneği ile sistem miktarını gizleyebilir).
   */
  startStockCount(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly countNo: string;
      readonly warehouseId: UUID;
      readonly isBlind: boolean;
      readonly stockItemIds: readonly UUID[];
      readonly businessDate: BusinessDate;
    }
  ): StockCount {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_COUNT_MANAGE, { propertyId: input.propertyId });

    const lines: StockCountLine[] = input.stockItemIds.map((stockItemId) => {
      const bal = this.stockService.getBalance(
        input.tenantId,
        input.propertyId,
        input.warehouseId,
        stockItemId
      );
      return {
        stockItemId,
        systemBaseQty: input.isBlind ? null : bal.quantityBase,
        countedBaseQty: 0,
        varianceBaseQty: 0,
        varianceCostMinor: 0
      };
    });

    const now = new Date().toISOString();
    const count: StockCount = {
      id: randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      countNo: input.countNo,
      warehouseId: input.warehouseId,
      isBlind: input.isBlind,
      status: "OPEN",
      lines,
      currency: "TRY",
      countedByUserId: subject.userId,
      approvedByUserId: null,
      businessDate: input.businessDate,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.stockCounts.set(count.id, count);
    return count;
  }

  submitStockCount(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly countId: UUID;
      readonly countedLines: readonly {
        readonly stockItemId: UUID;
        readonly countedQuantity: number;
        readonly unit: StockUnit;
      }[];
    }
  ): StockCount {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_COUNT_MANAGE, { propertyId: input.propertyId });

    const count = this.stockCounts.get(input.countId);
    if (!count || count.tenantId !== input.tenantId || count.propertyId !== input.propertyId) {
      throw new Error(`Sayım bulunamadı: ${input.countId}`);
    }

    const updatedLines: StockCountLine[] = count.lines.map((line) => {
      const entry = input.countedLines.find((c) => c.stockItemId === line.stockItemId);
      const item = this.stockService.getStockItem(
        input.tenantId,
        input.propertyId,
        line.stockItemId
      );
      if (!item) {
        throw new Error(`Stok kartı bulunamadı: ${line.stockItemId}`);
      }
      const bal = this.stockService.getBalance(
        input.tenantId,
        input.propertyId,
        count.warehouseId,
        line.stockItemId
      );
      const countedBase = entry
        ? convertToBaseUnit(entry.countedQuantity, entry.unit, item)
        : line.countedBaseQty;
      const varianceBase = countedBase - bal.quantityBase;
      const varianceCostMinor =
        varianceBase === 0
          ? 0
          : computeWeightedAverageConsumeCostMinor({
              currentTotalValueMinor: bal.totalValueMinor,
              currentBaseQty: bal.quantityBase,
              consumeBaseQty: Math.abs(varianceBase)
            }) * (varianceBase < 0 ? -1 : 1);

      return {
        stockItemId: line.stockItemId,
        systemBaseQty: count.isBlind ? null : bal.quantityBase,
        countedBaseQty: countedBase,
        varianceBaseQty: varianceBase,
        varianceCostMinor
      };
    });

    const updated: StockCount = {
      ...count,
      status: "SUBMITTED",
      lines: updatedLines,
      updatedAt: new Date().toISOString(),
      version: count.version + 1
    };
    this.stockCounts.set(updated.id, updated);
    return updated;
  }

  approveStockCount(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly countId: UUID;
    }
  ): StockCount {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_VARIANCE_APPROVE, { propertyId: input.propertyId });

    const count = this.stockCounts.get(input.countId);
    if (!count || count.tenantId !== input.tenantId || count.propertyId !== input.propertyId) {
      throw new Error(`Sayım bulunamadı: ${input.countId}`);
    }
    if (count.status !== "SUBMITTED") {
      throw new Error(`Yalnızca gönderilmiş sayım onaylanabilir: ${count.status}`);
    }

    const revealedLines: StockCountLine[] = [];
    for (const line of count.lines) {
      const bal = this.stockService.getBalance(
        input.tenantId,
        input.propertyId,
        count.warehouseId,
        line.stockItemId
      );
      const diff = line.countedBaseQty - bal.quantityBase;
      if (diff < 0) {
        this.stockService.consumeStockInternal({
          actorUserId: subject.userId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          warehouseId: count.warehouseId,
          stockItemId: line.stockItemId,
          quantityBase: Math.abs(diff),
          movementType: "COUNT_ADJUSTMENT",
          referenceType: "stock_count",
          referenceId: count.id,
          businessDate: count.businessDate,
          reason: `Sayım Farkı (${count.countNo})`,
          managerApprovedNegative: true
        });
      } else if (diff > 0) {
        const unitCost =
          bal.quantityBase > 0 ? Math.round((bal.totalValueMinor * diff) / bal.quantityBase) : 0;
        this.stockService.receiveStockInternal({
          actorUserId: subject.userId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          warehouseId: count.warehouseId,
          stockItemId: line.stockItemId,
          quantityBase: diff,
          totalCostMinor: unitCost,
          lotCode: `CNT-${count.countNo}`,
          expiryDate: "2099-12-31",
          movementType: "COUNT_ADJUSTMENT",
          referenceType: "stock_count",
          referenceId: count.id,
          businessDate: count.businessDate,
          reason: `Sayım Fazlası (${count.countNo})`
        });
      }
      revealedLines.push({
        ...line,
        systemBaseQty: bal.quantityBase
      });
    }

    const approved: StockCount = {
      ...count,
      status: "APPROVED",
      lines: revealedLines,
      approvedByUserId: subject.userId,
      updatedAt: new Date().toISOString(),
      version: count.version + 1
    };
    this.stockCounts.set(approved.id, approved);

    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "fb.stock_count.approved",
      entityType: "fb_stock_count",
      entityId: approved.id,
      afterState: { countNo: approved.countNo, lineCount: approved.lines.length }
    });

    return approved;
  }

  /**
   * Teorik–fiili tüketim sapması raporu + eşik aşımında otomatik sorumlu görevi açma.
   */
  generateVarianceReportAndTasks(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly warehouseId: UUID;
      readonly businessDate: BusinessDate;
      readonly defaultAssigneeUserId?: UUID | null;
      readonly snapshots: readonly {
        readonly stockItemId: UUID;
        readonly openingBaseQty: number;
        readonly purchasesBaseQty: number;
        readonly closingBaseQty: number;
        readonly theoreticalConsumptionBaseQty: number;
        readonly totalPoolValueMinor: number;
        readonly totalPoolBaseQty: number;
      }[];
    }
  ): {
    readonly variances: readonly TheoreticalVsActualVariance[];
    readonly createdTasks: readonly VarianceTask[];
  } {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId: input.propertyId });

    const config = this.stockService.getPropertyConfig(input.tenantId, input.propertyId);
    const variances: TheoreticalVsActualVariance[] = [];
    const createdTasks: VarianceTask[] = [];

    for (const snap of input.snapshots) {
      const item = this.stockService.getStockItem(
        input.tenantId,
        input.propertyId,
        snap.stockItemId
      );
      if (!item) continue;

      const v = computeTheoreticalVsActualVariance({
        stockItemId: item.id,
        stockItemName: item.name,
        baseUnit: item.baseUnit,
        openingBaseQty: snap.openingBaseQty,
        purchasesBaseQty: snap.purchasesBaseQty,
        closingBaseQty: snap.closingBaseQty,
        theoreticalConsumptionBaseQty: snap.theoreticalConsumptionBaseQty,
        totalPoolValueMinor: snap.totalPoolValueMinor,
        totalPoolBaseQty: snap.totalPoolBaseQty,
        thresholdBps: config.varianceThresholdBps,
        thresholdMinor: config.varianceThresholdMinor,
        currency: item.currency
      });
      variances.push(v);

      if (v.thresholdExceeded) {
        const now = new Date().toISOString();
        const task: VarianceTask = {
          id: randomUUID(),
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          stockItemId: item.id,
          warehouseId: input.warehouseId,
          businessDate: input.businessDate,
          varianceCostMinor: v.varianceCostMinor,
          currency: v.currency,
          assigneeUserId: input.defaultAssigneeUserId ?? null,
          status: "OPEN",
          notes: `Eşik aşıldı: ${v.varianceBaseQty} ${v.baseUnit} (${(v.variancePercentBps / 100).toFixed(2)}%)`,
          createdAt: now,
          updatedAt: now,
          version: 1
        };
        this.varianceTasks.set(task.id, task);
        createdTasks.push(task);
      }
    }

    return { variances, createdTasks };
  }

  listVarianceTasks(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly VarianceTask[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.varianceTasks.values()).filter(
      (t) => t.tenantId === tenantId && t.propertyId === propertyId
    );
  }

  listPurchaseOrders(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly PurchaseOrder[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.purchaseOrders.values()).filter(
      (p) => p.tenantId === tenantId && p.propertyId === propertyId
    );
  }

  listStockCounts(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly StockCount[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.stockCounts.values()).filter(
      (c) => c.tenantId === tenantId && c.propertyId === propertyId
    );
  }

  getMenuEngineeringReport(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    items: readonly MenuEngineeringItemInput[]
  ): readonly MenuEngineeringItemResult[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return computeMenuEngineeringMatrix(items);
  }
}
