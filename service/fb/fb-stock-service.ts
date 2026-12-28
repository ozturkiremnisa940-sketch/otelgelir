import { randomUUID } from "node:crypto";
import {
  allocateLotsFefo,
  assertNegativeStockAllowed,
  computeWeightedAverageConsumeCostMinor,
  convertToBaseUnit,
  findExpiringLots
} from "@/domain/fb/fb-rules";
import type {
  BaseStockUnit,
  ExpiringLotAlert,
  PropertyFbConfig,
  StockItem,
  StockLot,
  StockMovement,
  StockMovementType,
  StockUnit,
  Warehouse,
  WarehouseStockBalance
} from "@/domain/fb/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export class InMemoryFbStockService {
  private readonly warehouses = new Map<string, Warehouse>();
  private readonly stockItems = new Map<string, StockItem>();
  private readonly balances = new Map<string, WarehouseStockBalance>();
  private readonly lots = new Map<string, StockLot>();
  private readonly movements: StockMovement[] = [];
  private readonly configs = new Map<string, PropertyFbConfig>();

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  private scopeKey(tenantId: UUID, propertyId: UUID): string {
    return `${tenantId}:${propertyId}`;
  }

  private balanceKey(
    tenantId: UUID,
    propertyId: UUID,
    warehouseId: UUID,
    stockItemId: UUID
  ): string {
    return `${tenantId}:${propertyId}:${warehouseId}:${stockItemId}`;
  }

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  setPropertyConfig(tenantId: UUID, propertyId: UUID, config: PropertyFbConfig): void {
    this.configs.set(this.scopeKey(tenantId, propertyId), config);
  }

  getPropertyConfig(tenantId: UUID, propertyId: UUID): PropertyFbConfig {
    return (
      this.configs.get(this.scopeKey(tenantId, propertyId)) ?? {
        negativeStockPolicy: "BLOCK",
        expiryAlertDays: 7,
        varianceThresholdBps: 500,
        varianceThresholdMinor: 50_000,
        defaultCurrency: "TRY"
      }
    );
  }

  createWarehouse(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly code: string;
      readonly name: string;
      readonly isMain?: boolean;
    }
  ): Warehouse {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_WRITE, { propertyId: input.propertyId });

    const now = new Date().toISOString();
    const warehouse: Warehouse = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      code: input.code,
      name: input.name,
      isMain: input.isMain ?? false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.warehouses.set(warehouse.id, warehouse);
    return warehouse;
  }

  createStockItem(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly sku: string;
      readonly name: string;
      readonly category: string;
      readonly baseUnit: BaseStockUnit;
      readonly displayUnit: StockUnit;
      readonly portionBaseQty?: number;
      readonly minStockBaseQty?: number;
      readonly currency?: CurrencyCode;
    }
  ): StockItem {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_WRITE, { propertyId: input.propertyId });

    const now = new Date().toISOString();
    const item: StockItem = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      sku: input.sku,
      name: input.name,
      category: input.category,
      baseUnit: input.baseUnit,
      displayUnit: input.displayUnit,
      portionBaseQty: input.portionBaseQty ?? 1,
      minStockBaseQty: input.minStockBaseQty ?? 0,
      currency: input.currency ?? "TRY",
      isActive: true,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.stockItems.set(item.id, item);
    return item;
  }

  getStockItem(tenantId: UUID, propertyId: UUID, stockItemId: UUID): StockItem | null {
    const item = this.stockItems.get(stockItemId);
    if (!item || item.tenantId !== tenantId || item.propertyId !== propertyId) {
      return null;
    }
    return item;
  }

  listStockItems(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly StockItem[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.stockItems.values()).filter(
      (i) => i.tenantId === tenantId && i.propertyId === propertyId
    );
  }

  listWarehouses(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly Warehouse[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.warehouses.values()).filter(
      (w) => w.tenantId === tenantId && w.propertyId === propertyId
    );
  }

  getBalance(
    tenantId: UUID,
    propertyId: UUID,
    warehouseId: UUID,
    stockItemId: UUID
  ): WarehouseStockBalance {
    const key = this.balanceKey(tenantId, propertyId, warehouseId, stockItemId);
    const existing = this.balances.get(key);
    if (existing) {
      return existing;
    }
    const item = this.stockItems.get(stockItemId);
    return {
      tenantId,
      propertyId,
      warehouseId,
      stockItemId,
      quantityBase: 0,
      totalValueMinor: 0,
      currency: item?.currency ?? "TRY",
      version: 1,
      updatedAt: new Date().toISOString()
    };
  }

  listBalances(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    warehouseId?: UUID
  ): readonly WarehouseStockBalance[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.balances.values()).filter(
      (b) =>
        b.tenantId === tenantId &&
        b.propertyId === propertyId &&
        (!warehouseId || b.warehouseId === warehouseId)
    );
  }

  listLots(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    warehouseId?: UUID,
    stockItemId?: UUID
  ): readonly StockLot[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.lots.values()).filter(
      (l) =>
        l.tenantId === tenantId &&
        l.propertyId === propertyId &&
        (!warehouseId || l.warehouseId === warehouseId) &&
        (!stockItemId || l.stockItemId === stockItemId)
    );
  }

  listMovements(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    stockItemId?: UUID
  ): readonly StockMovement[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return this.movements.filter(
      (m) =>
        m.tenantId === tenantId &&
        m.propertyId === propertyId &&
        (!stockItemId || m.stockItemId === stockItemId)
    );
  }

  getExpiringLotAlerts(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    businessDate: BusinessDate
  ): readonly ExpiringLotAlert[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    const config = this.getPropertyConfig(tenantId, propertyId);
    const propLots = Array.from(this.lots.values()).filter(
      (l) => l.tenantId === tenantId && l.propertyId === propertyId
    );
    return findExpiringLots(propLots, businessDate, config.expiryAlertDays);
  }

  /**
   * Depoya mal girişi (satın alma veya başlangıç stoğu): lot oluşturur, ağırlıklı ortalama maliyeti günceller ve hareket defterine yazar.
   */
  receiveStockInternal(params: {
    readonly actorUserId: UUID;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly warehouseId: UUID;
    readonly stockItemId: UUID;
    readonly quantityBase: number;
    readonly totalCostMinor: number;
    readonly lotCode: string;
    readonly expiryDate: BusinessDate;
    readonly movementType: StockMovementType;
    readonly referenceType: string;
    readonly referenceId: UUID;
    readonly businessDate: BusinessDate;
    readonly reason?: string | null;
    readonly reversedMovementId?: UUID | null;
  }): StockMovement {
    if (params.quantityBase <= 0) {
      throw new Error("Giriş miktarı pozitif olmalıdır");
    }

    const item = this.getStockItem(params.tenantId, params.propertyId, params.stockItemId);
    if (!item) {
      throw new Error(`Stok kartı bulunamadı: ${params.stockItemId}`);
    }

    const now = new Date().toISOString();
    const lot: StockLot = {
      id: randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      warehouseId: params.warehouseId,
      stockItemId: params.stockItemId,
      lotCode: params.lotCode,
      expiryDate: params.expiryDate,
      initialBaseQty: params.quantityBase,
      remainingBaseQty: params.quantityBase,
      unitCostTotalMinor: params.totalCostMinor,
      currency: item.currency,
      receivedAt: now,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.lots.set(lot.id, lot);

    const bal = this.getBalance(
      params.tenantId,
      params.propertyId,
      params.warehouseId,
      params.stockItemId
    );
    const updatedBal: WarehouseStockBalance = {
      ...bal,
      quantityBase: bal.quantityBase + params.quantityBase,
      totalValueMinor: bal.totalValueMinor + params.totalCostMinor,
      version: bal.version + 1,
      updatedAt: now
    };
    this.balances.set(
      this.balanceKey(params.tenantId, params.propertyId, params.warehouseId, params.stockItemId),
      updatedBal
    );

    const movement: StockMovement = {
      id: randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      warehouseId: params.warehouseId,
      stockItemId: params.stockItemId,
      lotId: lot.id,
      movementType: params.movementType,
      deltaBaseQty: params.quantityBase,
      totalCostMinor: params.totalCostMinor,
      currency: item.currency,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      reversedMovementId: params.reversedMovementId ?? null,
      reason: params.reason ?? null,
      businessDate: params.businessDate,
      createdByUserId: params.actorUserId,
      createdAt: now,
      updatedAt: now,
      version: 1
    };
    this.movements.push(movement);
    return movement;
  }

  /**
   * Depodan FEFO + Ağırlıklı Ortalama Maliyet ile stok çıkışı yapar.
   */
  consumeStockInternal(params: {
    readonly actorUserId: UUID;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly warehouseId: UUID;
    readonly stockItemId: UUID;
    readonly quantityBase: number;
    readonly movementType: StockMovementType;
    readonly referenceType: string;
    readonly referenceId: UUID;
    readonly businessDate: BusinessDate;
    readonly reason?: string | null;
    readonly managerApprovedNegative?: boolean;
  }): {
    readonly movements: readonly StockMovement[];
    readonly totalCostMinor: number;
    readonly warning: string | null;
  } {
    if (params.quantityBase <= 0) {
      throw new Error("Çıkış miktarı pozitif olmalıdır");
    }

    const config = this.getPropertyConfig(params.tenantId, params.propertyId);
    const bal = this.getBalance(
      params.tenantId,
      params.propertyId,
      params.warehouseId,
      params.stockItemId
    );

    const { warning } = assertNegativeStockAllowed({
      policy: config.negativeStockPolicy,
      currentBaseQty: bal.quantityBase,
      deltaBaseQty: -params.quantityBase,
      managerApproved: params.managerApprovedNegative
    });

    const totalCostMinor = computeWeightedAverageConsumeCostMinor({
      currentTotalValueMinor: bal.totalValueMinor,
      currentBaseQty: bal.quantityBase,
      consumeBaseQty: params.quantityBase
    });

    const warehouseLots = Array.from(this.lots.values()).filter(
      (l) =>
        l.tenantId === params.tenantId &&
        l.propertyId === params.propertyId &&
        l.warehouseId === params.warehouseId &&
        l.stockItemId === params.stockItemId
    );

    const allocations = allocateLotsFefo(warehouseLots, params.quantityBase);
    const now = new Date().toISOString();
    const createdMovements: StockMovement[] = [];

    let allocatedTotal = 0;
    let allocatedCostRemaining = totalCostMinor;

    for (let i = 0; i < allocations.length; i++) {
      const alloc = allocations[i]!;
      const lot = this.lots.get(alloc.lotId)!;
      this.lots.set(lot.id, {
        ...lot,
        remainingBaseQty: lot.remainingBaseQty - alloc.allocatedBaseQty,
        updatedAt: now,
        version: lot.version + 1
      });

      const isLast =
        i === allocations.length - 1 &&
        alloc.allocatedBaseQty + allocatedTotal === params.quantityBase;
      const sliceCost = isLast
        ? allocatedCostRemaining
        : Math.round((totalCostMinor * alloc.allocatedBaseQty) / params.quantityBase);
      allocatedCostRemaining -= sliceCost;
      allocatedTotal += alloc.allocatedBaseQty;

      const mv: StockMovement = {
        id: randomUUID(),
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        warehouseId: params.warehouseId,
        stockItemId: params.stockItemId,
        lotId: alloc.lotId,
        movementType: params.movementType,
        deltaBaseQty: -alloc.allocatedBaseQty,
        totalCostMinor: sliceCost,
        currency: bal.currency,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        reversedMovementId: null,
        reason: params.reason ?? null,
        businessDate: params.businessDate,
        createdByUserId: params.actorUserId,
        createdAt: now,
        updatedAt: now,
        version: 1
      };
      this.movements.push(mv);
      createdMovements.push(mv);
    }

    // Negatif stok izni varsa ve lot yetmediyse kalan miktarı lotsuz hareket olarak yaz
    const unallocated = params.quantityBase - allocatedTotal;
    if (unallocated > 0) {
      const mv: StockMovement = {
        id: randomUUID(),
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        warehouseId: params.warehouseId,
        stockItemId: params.stockItemId,
        lotId: null,
        movementType: params.movementType,
        deltaBaseQty: -unallocated,
        totalCostMinor: allocatedCostRemaining,
        currency: bal.currency,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        reversedMovementId: null,
        reason: params.reason ?? null,
        businessDate: params.businessDate,
        createdByUserId: params.actorUserId,
        createdAt: now,
        updatedAt: now,
        version: 1
      };
      this.movements.push(mv);
      createdMovements.push(mv);
    }

    this.balances.set(
      this.balanceKey(params.tenantId, params.propertyId, params.warehouseId, params.stockItemId),
      {
        ...bal,
        quantityBase: bal.quantityBase - params.quantityBase,
        totalValueMinor: Math.max(0, bal.totalValueMinor - totalCostMinor),
        version: bal.version + 1,
        updatedAt: now
      }
    );

    return { movements: createdMovements, totalCostMinor, warning };
  }

  /**
   * Çoklu depo arası transfer (idempotent + audit log).
   */
  async transferBetweenWarehouses(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly fromWarehouseId: UUID;
      readonly toWarehouseId: UUID;
      readonly stockItemId: UUID;
      readonly quantity: number;
      readonly unit: StockUnit;
      readonly businessDate: BusinessDate;
      readonly idempotencyKey: string;
      readonly expectedVersion?: number;
    }
  ): Promise<{
    readonly outMovements: readonly StockMovement[];
    readonly inMovement: StockMovement;
  }> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_WRITE, { propertyId: input.propertyId });

    if (input.fromWarehouseId === input.toWarehouseId) {
      throw new Error("Kaynak ve hedef depo aynı olamaz");
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        actorId: subject.userId,
        operation: "fb.stock.transfer",
        key: input.idempotencyKey
      },
      async () => {
        const item = this.getStockItem(input.tenantId, input.propertyId, input.stockItemId);
        if (!item) {
          throw new Error(`Stok kartı bulunamadı: ${input.stockItemId}`);
        }

        const bal = this.getBalance(
          input.tenantId,
          input.propertyId,
          input.fromWarehouseId,
          input.stockItemId
        );
        if (input.expectedVersion !== undefined) {
          assertExpectedVersion(bal.version, input.expectedVersion, "WarehouseStockBalance");
        }

        const qtyBase = convertToBaseUnit(input.quantity, input.unit, item);
        const transferRefId = randomUUID();

        const consumed = this.consumeStockInternal({
          actorUserId: subject.userId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          warehouseId: input.fromWarehouseId,
          stockItemId: input.stockItemId,
          quantityBase: qtyBase,
          movementType: "TRANSFER_OUT",
          referenceType: "warehouse_transfer",
          referenceId: transferRefId,
          businessDate: input.businessDate
        });

        const inMovement = this.receiveStockInternal({
          actorUserId: subject.userId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          warehouseId: input.toWarehouseId,
          stockItemId: input.stockItemId,
          quantityBase: qtyBase,
          totalCostMinor: consumed.totalCostMinor,
          lotCode: `TRF-${transferRefId.slice(0, 8)}`,
          expiryDate: "2099-12-31",
          movementType: "TRANSFER_IN",
          referenceType: "warehouse_transfer",
          referenceId: transferRefId,
          businessDate: input.businessDate
        });

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "fb.stock.transferred",
          entityType: "warehouse_transfer",
          entityId: transferRefId,
          afterState: {
            fromWarehouseId: input.fromWarehouseId,
            toWarehouseId: input.toWarehouseId,
            stockItemId: input.stockItemId,
            qtyBase,
            totalCostMinor: consumed.totalCostMinor
          }
        });

        return { outMovements: consumed.movements, inMovement };
      }
    );
  }

  /**
   * İade, ikram, personel yemeği ve zayi hareketleri (ayrı hareket tipleri + audit log).
   */
  async recordSpecialMovement(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly warehouseId: UUID;
      readonly stockItemId: UUID;
      readonly movementType: "RETURN_TO_SUPPLIER" | "COMPLIMENTARY" | "STAFF_MEAL" | "WASTE";
      readonly quantity: number;
      readonly unit: StockUnit;
      readonly reason: string;
      readonly businessDate: BusinessDate;
      readonly idempotencyKey: string;
      readonly managerApprovedNegative?: boolean;
    }
  ): Promise<{
    readonly movements: readonly StockMovement[];
    readonly totalCostMinor: number;
    readonly warning: string | null;
  }> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_WRITE, { propertyId: input.propertyId });

    if (input.managerApprovedNegative) {
      assertCan(subject, PERMISSIONS.FB_VARIANCE_APPROVE, { propertyId: input.propertyId });
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        actorId: subject.userId,
        operation: `fb.stock.${input.movementType.toLowerCase()}`,
        key: input.idempotencyKey
      },
      async () => {
        const item = this.getStockItem(input.tenantId, input.propertyId, input.stockItemId);
        if (!item) {
          throw new Error(`Stok kartı bulunamadı: ${input.stockItemId}`);
        }
        const qtyBase = convertToBaseUnit(input.quantity, input.unit, item);
        const refId = randomUUID();

        const res = this.consumeStockInternal({
          actorUserId: subject.userId,
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          warehouseId: input.warehouseId,
          stockItemId: input.stockItemId,
          quantityBase: qtyBase,
          movementType: input.movementType,
          referenceType: "special_movement",
          referenceId: refId,
          businessDate: input.businessDate,
          reason: input.reason,
          managerApprovedNegative: input.managerApprovedNegative
        });

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "fb.stock.special_movement",
          entityType: "fb_stock_movement",
          entityId: refId,
          afterState: {
            movementType: input.movementType,
            stockItemId: input.stockItemId,
            qtyBase,
            totalCostMinor: res.totalCostMinor,
            reason: input.reason
          }
        });

        return res;
      }
    );
  }
}
