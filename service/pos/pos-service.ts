import { randomUUID } from "node:crypto";
import {
  assertRoomChargeAllowed,
  assertValidDiscountOrOverride,
  canTransitionKitchenStatus,
  computePosLineAmounts,
  computePosOrderTotals,
  computeShiftCashVariance,
  resolveTaxRateBps
} from "@/domain/pos/pos-rules";
import type {
  KitchenTicket,
  KitchenTicketStatus,
  OfflinePosQueueItem,
  PaymentMethod,
  PosCategory,
  PosMenuItem,
  PosOrder,
  PosOrderItem,
  PosOutlet,
  PosShift,
  PosTable,
  PropertyPosTaxConfig
} from "@/domain/pos/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryReservationService } from "@/service/pms/reservation-service";
import type { InMemoryFolioService } from "@/service/pos/folio-service";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export interface OutboxDomainEvent {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly eventType: "sale.posted" | "sale.reversed";
  readonly aggregateType: "pos_order";
  readonly aggregateId: UUID;
  readonly payload: Record<string, unknown>;
  readonly createdAt: string;
}

export class InMemoryOutboxStore {
  private readonly events: OutboxDomainEvent[] = [];

  publish(event: Omit<OutboxDomainEvent, "id" | "createdAt">): OutboxDomainEvent {
    const full: OutboxDomainEvent = {
      id: randomUUID(),
      ...event,
      createdAt: new Date().toISOString()
    };
    this.events.push(full);
    return full;
  }

  listByTenant(tenantId: UUID, propertyId?: UUID): readonly OutboxDomainEvent[] {
    return this.events.filter(
      (e) => e.tenantId === tenantId && (!propertyId || e.propertyId === propertyId)
    );
  }
}

export class InMemoryPosService {
  private readonly outlets = new Map<string, PosOutlet>();
  private readonly categories = new Map<string, PosCategory>();
  private readonly menuItems = new Map<string, PosMenuItem>();
  private readonly tables = new Map<string, PosTable>();
  private readonly shifts = new Map<string, PosShift>();
  private readonly orders = new Map<string, PosOrder>();
  private readonly kitchenTickets = new Map<string, KitchenTicket>();
  private readonly offlineQueue = new Map<string, OfflinePosQueueItem>();
  private readonly taxConfigs = new Map<string, PropertyPosTaxConfig>();

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore,
    private readonly outboxStore: InMemoryOutboxStore,
    private readonly folioService: InMemoryFolioService,
    private readonly reservationService?: InMemoryReservationService
  ) {}

  private scopeKey(tenantId: UUID, propertyId: UUID): string {
    return `${tenantId}:${propertyId}`;
  }

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  setPropertyTaxConfig(tenantId: UUID, propertyId: UUID, config: PropertyPosTaxConfig): void {
    this.taxConfigs.set(this.scopeKey(tenantId, propertyId), config);
  }

  getPropertyTaxConfig(tenantId: UUID, propertyId: UUID): PropertyPosTaxConfig {
    return (
      this.taxConfigs.get(this.scopeKey(tenantId, propertyId)) ?? {
        taxGroups: [
          { code: "KDV_10", name: "Yiyecek %10", rateBps: 1000, effectiveFrom: "2026-01-01" },
          {
            code: "KDV_20",
            name: "İçecek / Hizmet %20",
            rateBps: 2000,
            effectiveFrom: "2026-01-01"
          }
        ],
        roundingMode: "HALF_UP",
        discountApprovalLimitMinor: 25_000,
        defaultRoomChargeLimitMinor: 500_000
      }
    );
  }

  seedCatalog(params: {
    readonly outlets?: readonly PosOutlet[];
    readonly categories?: readonly PosCategory[];
    readonly menuItems?: readonly PosMenuItem[];
    readonly tables?: readonly PosTable[];
  }): void {
    for (const o of params.outlets ?? []) this.outlets.set(o.id, o);
    for (const c of params.categories ?? []) this.categories.set(c.id, c);
    for (const m of params.menuItems ?? []) this.menuItems.set(m.id, m);
    for (const t of params.tables ?? []) this.tables.set(t.id, t);
  }

  listOutlets(tenantId: UUID, propertyId: UUID): readonly PosOutlet[] {
    return Array.from(this.outlets.values()).filter(
      (o) => o.tenantId === tenantId && o.propertyId === propertyId
    );
  }

  listMenuItems(tenantId: UUID, propertyId: UUID, outletId?: UUID): readonly PosMenuItem[] {
    return Array.from(this.menuItems.values()).filter(
      (m) =>
        m.tenantId === tenantId &&
        m.propertyId === propertyId &&
        (!outletId || m.outletId === outletId)
    );
  }

  listTables(tenantId: UUID, propertyId: UUID, outletId?: UUID): readonly PosTable[] {
    return Array.from(this.tables.values()).filter(
      (t) =>
        t.tenantId === tenantId &&
        t.propertyId === propertyId &&
        (!outletId || t.outletId === outletId)
    );
  }

  listOrders(tenantId: UUID, propertyId: UUID): readonly PosOrder[] {
    return Array.from(this.orders.values()).filter(
      (o) => o.tenantId === tenantId && o.propertyId === propertyId
    );
  }

  listKitchenTickets(tenantId: UUID, propertyId: UUID): readonly KitchenTicket[] {
    return Array.from(this.kitchenTickets.values()).filter(
      (k) => k.tenantId === tenantId && k.propertyId === propertyId
    );
  }

  // ---- Vardiya & Kasa Sayımı ----

  openShift(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly outletId: UUID;
    readonly businessDate: BusinessDate;
    readonly openingFloatMinor: number;
    readonly currency: CurrencyCode;
  }): PosShift {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_SHIFT_MANAGE, {
      propertyId: params.propertyId
    });

    const shift: PosShift = {
      id: randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      outletId: params.outletId,
      cashierUserId: params.subject.userId,
      businessDate: params.businessDate,
      openingFloatMinor: params.openingFloatMinor,
      expectedCashMinor: params.openingFloatMinor,
      countedCashMinor: null,
      varianceMinor: null,
      currency: params.currency,
      status: "OPEN",
      openedAt: new Date().toISOString(),
      closedAt: null,
      version: 1
    };
    this.shifts.set(shift.id, shift);

    this.auditStore.append({
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId: params.subject.userId,
      action: "pos.shift.opened",
      entityType: "pos_shift",
      entityId: shift.id,
      after: { outletId: shift.outletId, openingFloatMinor: shift.openingFloatMinor }
    });

    return shift;
  }

  closeShift(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly shiftId: UUID;
    readonly countedCashMinor: number;
    readonly expectedVersion: number;
    readonly closingNotes?: string;
  }): PosShift {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_SHIFT_MANAGE, {
      propertyId: params.propertyId
    });

    const shift = this.shifts.get(params.shiftId);
    if (!shift || shift.tenantId !== params.tenantId || shift.propertyId !== params.propertyId) {
      throw new Error(`Vardiya bulunamadı: ${params.shiftId}`);
    }
    if (shift.status === "CLOSED") {
      throw new Error("Vardiya zaten kapalı");
    }
    assertExpectedVersion(shift.version, params.expectedVersion, "pos_shift");

    const { expectedCashMinor, varianceMinor } = computeShiftCashVariance({
      openingFloatMinor: shift.openingFloatMinor,
      cashPaymentsInMinor: shift.expectedCashMinor - shift.openingFloatMinor,
      cashRefundsOutMinor: 0,
      countedCashMinor: params.countedCashMinor
    });

    const closed: PosShift = {
      ...shift,
      expectedCashMinor,
      countedCashMinor: params.countedCashMinor,
      varianceMinor,
      status: "CLOSED",
      closedAt: new Date().toISOString(),
      closingNotes: params.closingNotes,
      version: shift.version + 1
    };
    this.shifts.set(closed.id, closed);

    this.auditStore.append({
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId: params.subject.userId,
      action: "pos.shift.closed",
      entityType: "pos_shift",
      entityId: closed.id,
      after: {
        expectedCashMinor: closed.expectedCashMinor,
        countedCashMinor: closed.countedCashMinor,
        varianceMinor: closed.varianceMinor
      }
    });

    return closed;
  }

  // ---- Sipariş & Masa & Mutfak ----

  createOrder(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly outletId: UUID;
    readonly shiftId: UUID;
    readonly businessDate: BusinessDate;
    readonly tableId?: UUID | null;
    readonly items: readonly {
      readonly menuItemId: UUID;
      readonly quantity: number;
      readonly selectedOptionIds?: readonly string[];
      readonly discountMinor?: number;
      readonly notes?: string;
    }[];
    readonly orderDiscountReason?: string;
    readonly orderDiscountApprovedBy?: UUID;
    readonly idempotencyKey: string;
  }): { readonly order: PosOrder; readonly kitchenTicket?: KitchenTicket } {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_ORDER_CREATE, {
      propertyId: params.propertyId
    });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "pos.order.create",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const outlet = this.outlets.get(params.outletId);
        if (
          !outlet ||
          outlet.tenantId !== params.tenantId ||
          outlet.propertyId !== params.propertyId
        ) {
          throw new Error(`Satış noktası bulunamadı: ${params.outletId}`);
        }

        const shift = this.shifts.get(params.shiftId);
        if (!shift || shift.status !== "OPEN") {
          throw new Error("Sipariş için açık bir vardiya gereklidir");
        }

        const taxConfig = this.getPropertyTaxConfig(params.tenantId, params.propertyId);
        const orderItems: PosOrderItem[] = [];
        let currency: CurrencyCode = "TRY";

        for (const reqItem of params.items) {
          const menu = this.menuItems.get(reqItem.menuItemId);
          if (!menu || menu.tenantId !== params.tenantId || menu.propertyId !== params.propertyId) {
            throw new Error(`Menü ürünü bulunamadı: ${reqItem.menuItemId}`);
          }
          currency = menu.currency;
          const selectedIds = reqItem.selectedOptionIds ?? [];
          const optionsTotalMinor = menu.options
            .filter((opt) => selectedIds.includes(opt.id))
            .reduce((sum, opt) => sum + opt.priceDeltaMinor, 0);

          const taxRateBps = resolveTaxRateBps(
            taxConfig.taxGroups,
            menu.taxGroupCode,
            params.businessDate
          );
          const discountMinor = reqItem.discountMinor ?? 0;
          const amounts = computePosLineAmounts({
            unitPriceMinor: menu.priceMinor,
            optionsTotalMinor,
            quantity: reqItem.quantity,
            discountMinor,
            taxRateBps,
            currency: menu.currency,
            rounding: taxConfig.roundingMode
          });

          orderItems.push({
            id: randomUUID(),
            menuItemId: menu.id,
            name: menu.name,
            quantity: reqItem.quantity,
            unitPriceMinor: menu.priceMinor,
            optionsTotalMinor,
            lineSubtotalMinor: amounts.lineSubtotalMinor,
            discountMinor,
            taxRateBps,
            taxMinor: amounts.taxMinor,
            lineTotalMinor: amounts.lineTotalMinor,
            currency: menu.currency,
            selectedOptionIds: selectedIds,
            sendToKitchen: menu.sendToKitchen,
            notes: reqItem.notes
          });
        }

        const totals = computePosOrderTotals(orderItems);
        if (totals.discountMinor > 0) {
          assertCan(params.subject, PERMISSIONS.POS_DISCOUNT_APPLY, {
            propertyId: params.propertyId,
            amountMinor: totals.discountMinor
          });
          assertValidDiscountOrOverride({
            amountMinor: totals.discountMinor,
            reason: params.orderDiscountReason,
            approvalLimitMinor: taxConfig.discountApprovalLimitMinor,
            approvedBy: params.orderDiscountApprovedBy,
            requestedBy: params.subject.userId
          });
        }

        const table = params.tableId ? this.tables.get(params.tableId) : undefined;
        const orderId = randomUUID();
        const order: PosOrder = {
          id: orderId,
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          outletId: params.outletId,
          tableId: table?.id ?? null,
          tableNumber: table?.tableNumber ?? null,
          shiftId: params.shiftId,
          businessDate: params.businessDate,
          status: "OPEN",
          items: orderItems,
          subtotalMinor: totals.subtotalMinor,
          discountMinor: totals.discountMinor,
          taxMinor: totals.taxMinor,
          totalMinor: totals.totalMinor,
          currency,
          discountReason: params.orderDiscountReason,
          discountApprovedBy: params.orderDiscountApprovedBy,
          createdBy: params.subject.userId,
          createdAt: new Date().toISOString(),
          version: 1
        };
        this.orders.set(order.id, order);

        if (table) {
          this.tables.set(table.id, {
            ...table,
            status: "OCCUPIED",
            currentOrderId: order.id,
            version: (table.version ?? 1) + 1
          });
        }

        let kitchenTicket: KitchenTicket | undefined;
        const kitchenItems = orderItems.filter((i) => i.sendToKitchen);
        if (kitchenItems.length > 0) {
          kitchenTicket = {
            id: randomUUID(),
            tenantId: params.tenantId,
            propertyId: params.propertyId,
            outletId: params.outletId,
            orderId: order.id,
            tableNumber: table?.tableNumber ?? "TEZGAH",
            items: kitchenItems.map((i) => ({
              orderItemId: i.id,
              name: i.name,
              quantity: i.quantity,
              notes: i.notes
            })),
            status: "NEW",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          this.kitchenTickets.set(kitchenTicket.id, kitchenTicket);
        }

        this.auditStore.append({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          actorUserId: params.subject.userId,
          action: "pos.order.created",
          entityType: "pos_order",
          entityId: order.id,
          after: {
            outletId: order.outletId,
            totalMinor: order.totalMinor,
            discountMinor: order.discountMinor
          }
        });

        return { order, kitchenTicket };
      }
    );
  }

  /**
   * Adisyon bölme: belirtilen satır ID'lerini yeni bir açık adisyona taşır.
   */
  splitOrder(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly sourceOrderId: UUID;
    readonly itemIdsToMove: readonly UUID[];
  }): { readonly sourceOrder: PosOrder; readonly newOrder: PosOrder } {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_ORDER_CREATE, {
      propertyId: params.propertyId
    });

    const source = this.orders.get(params.sourceOrderId);
    if (!source || source.tenantId !== params.tenantId || source.propertyId !== params.propertyId) {
      throw new Error(`Adisyon bulunamadı: ${params.sourceOrderId}`);
    }
    if (source.status !== "OPEN") {
      throw new Error("Yalnızca açık adisyonlar bölünebilir");
    }

    const moveSet = new Set(params.itemIdsToMove);
    const movedItems = source.items.filter((i) => moveSet.has(i.id));
    const remainingItems = source.items.filter((i) => !moveSet.has(i.id));

    if (movedItems.length === 0 || remainingItems.length === 0) {
      throw new Error("Bölme için her iki tarafta en az bir ürün kalmalıdır");
    }

    const remTotals = computePosOrderTotals(remainingItems);
    const movTotals = computePosOrderTotals(movedItems);

    const updatedSource: PosOrder = {
      ...source,
      items: remainingItems,
      ...remTotals,
      version: source.version + 1
    };
    const newOrder: PosOrder = {
      ...source,
      id: randomUUID(),
      items: movedItems,
      ...movTotals,
      createdAt: new Date().toISOString(),
      version: 1
    };

    this.orders.set(updatedSource.id, updatedSource);
    this.orders.set(newOrder.id, newOrder);

    return { sourceOrder: updatedSource, newOrder };
  }

  /**
   * Adisyon birleştirme: kaynak adisyonun satırlarını hedef adisyona ekler.
   */
  mergeOrders(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly targetOrderId: UUID;
    readonly sourceOrderId: UUID;
  }): PosOrder {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_ORDER_CREATE, {
      propertyId: params.propertyId
    });

    const target = this.orders.get(params.targetOrderId);
    const source = this.orders.get(params.sourceOrderId);
    if (
      !target ||
      !source ||
      target.tenantId !== params.tenantId ||
      source.tenantId !== params.tenantId
    ) {
      throw new Error("Birleştirilecek adisyonlar bulunamadı");
    }
    if (target.status !== "OPEN" || source.status !== "OPEN") {
      throw new Error("Yalnızca açık adisyonlar birleştirilebilir");
    }

    const combinedItems = [...target.items, ...source.items];
    const totals = computePosOrderTotals(combinedItems);
    const updatedTarget: PosOrder = {
      ...target,
      items: combinedItems,
      ...totals,
      version: target.version + 1
    };
    const closedSource: PosOrder = {
      ...source,
      items: [],
      subtotalMinor: 0,
      discountMinor: 0,
      taxMinor: 0,
      totalMinor: 0,
      status: "REVERSED",
      version: source.version + 1
    };

    this.orders.set(updatedTarget.id, updatedTarget);
    this.orders.set(closedSource.id, closedSource);
    return updatedTarget;
  }

  advanceKitchenTicket(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly ticketId: UUID;
    readonly nextStatus: KitchenTicketStatus;
  }): KitchenTicket {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_KITCHEN_UPDATE, {
      propertyId: params.propertyId
    });

    const ticket = this.kitchenTickets.get(params.ticketId);
    if (!ticket || ticket.tenantId !== params.tenantId || ticket.propertyId !== params.propertyId) {
      throw new Error(`Mutfak fişi bulunamadı: ${params.ticketId}`);
    }
    if (!canTransitionKitchenStatus(ticket.status, params.nextStatus)) {
      throw new Error(`Geçersiz mutfak durumu geçişi: ${ticket.status} -> ${params.nextStatus}`);
    }

    const updated: KitchenTicket = {
      ...ticket,
      status: params.nextStatus,
      updatedAt: new Date().toISOString()
    };
    this.kitchenTickets.set(updated.id, updated);
    return updated;
  }

  // ---- Satış Kesinleştirme (Direkt Tahsilat veya Odaya Yazma) + Outbox `sale.posted` ----

  postOrderToRoom(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly orderId: UUID;
    readonly reservationId: UUID;
    readonly roomChargeLimitMinor?: number;
    readonly idempotencyKey: string;
  }): PosOrder {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_ORDER_CREATE, {
      propertyId: params.propertyId
    });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "pos.order.post_room",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const order = this.orders.get(params.orderId);
        if (
          !order ||
          order.tenantId !== params.tenantId ||
          order.propertyId !== params.propertyId
        ) {
          throw new Error(`Adisyon bulunamadı: ${params.orderId}`);
        }
        if (order.status !== "OPEN") {
          throw new Error("Yalnızca açık adisyon odaya yazılabilir");
        }

        const reservation = this.reservationService?.getReservation(
          params.subject,
          params.tenantId,
          params.propertyId,
          params.reservationId
        );
        const reservationStatus = reservation?.status ?? "CHECKED_IN";
        const currentBalance = this.folioService.getFolioBalance(
          params.tenantId,
          params.propertyId,
          params.reservationId
        ).balanceMinor;
        const taxConfig = this.getPropertyTaxConfig(params.tenantId, params.propertyId);

        assertRoomChargeAllowed({
          reservationStatus,
          currentFolioBalanceMinor: currentBalance,
          chargeAmountMinor: order.totalMinor,
          roomChargeLimitMinor: params.roomChargeLimitMinor ?? taxConfig.defaultRoomChargeLimitMinor
        });

        const folio = this.folioService.getOrCreateReservationFolio({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          reservationId: params.reservationId,
          guestId: reservation?.guestId ?? null,
          currency: order.currency
        });

        this.folioService.appendChargeEntry({
          subject: params.subject,
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          sourceModule: "POS",
          sourceRefId: order.id,
          description: `POS Odaya Yazma (${order.tableNumber ?? "Adisyon"})`,
          amountMinor: order.totalMinor,
          currency: order.currency,
          businessDate: order.businessDate,
          idempotencyKey: `${params.idempotencyKey}:folio`
        });

        const posted: PosOrder = {
          ...order,
          status: "POSTED",
          roomChargeReservationId: params.reservationId,
          folioId: folio.id,
          postedAt: new Date().toISOString(),
          version: order.version + 1
        };
        this.orders.set(posted.id, posted);

        if (order.tableId) {
          const table = this.tables.get(order.tableId);
          if (table) {
            this.tables.set(table.id, {
              ...table,
              status: "AVAILABLE",
              currentOrderId: null,
              version: (table.version ?? 1) + 1
            });
          }
        }

        this.outboxStore.publish({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          eventType: "sale.posted",
          aggregateType: "pos_order",
          aggregateId: posted.id,
          payload: {
            orderId: posted.id,
            outletId: posted.outletId,
            folioId: folio.id,
            reservationId: params.reservationId,
            subtotalMinor: posted.subtotalMinor,
            discountMinor: posted.discountMinor,
            taxMinor: posted.taxMinor,
            totalMinor: posted.totalMinor,
            currency: posted.currency,
            businessDate: posted.businessDate
          }
        });

        return posted;
      }
    );
  }

  postDirectSale(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly orderId: UUID;
    readonly paymentMethod: Exclude<PaymentMethod, "ROOM_CHARGE">;
    readonly providerTokenInput?: string;
    readonly idempotencyKey: string;
  }): { readonly order: PosOrder; readonly folioId: UUID } {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    assertCan(params.subject, PERMISSIONS.POS_ORDER_CREATE, {
      propertyId: params.propertyId
    });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "pos.order.post_direct",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const order = this.orders.get(params.orderId);
        if (
          !order ||
          order.tenantId !== params.tenantId ||
          order.propertyId !== params.propertyId
        ) {
          throw new Error(`Adisyon bulunamadı: ${params.orderId}`);
        }
        if (order.status !== "OPEN") {
          throw new Error("Yalnızca açık adisyon kapatılabilir");
        }

        const folio = this.folioService.createWalkInFolio({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          currency: order.currency,
          label: `POS Satış (${order.tableNumber ?? "Tezgah"})`
        });

        this.folioService.appendChargeEntry({
          subject: params.subject,
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          sourceModule: "POS",
          sourceRefId: order.id,
          description: `POS Satış (${order.items.length} kalem)`,
          amountMinor: order.totalMinor,
          currency: order.currency,
          businessDate: order.businessDate,
          idempotencyKey: `${params.idempotencyKey}:charge`
        });

        this.folioService.recordFolioPayment({
          subject: params.subject,
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          folioId: folio.id,
          method: params.paymentMethod,
          originalAmountMinor: order.totalMinor,
          originalCurrency: order.currency,
          providerTokenInput: params.providerTokenInput,
          businessDate: order.businessDate,
          idempotencyKey: `${params.idempotencyKey}:pay`
        });

        if (params.paymentMethod === "CASH") {
          const shift = this.shifts.get(order.shiftId);
          if (shift && shift.status === "OPEN") {
            this.shifts.set(shift.id, {
              ...shift,
              expectedCashMinor: shift.expectedCashMinor + order.totalMinor,
              version: shift.version + 1
            });
          }
        }

        const posted: PosOrder = {
          ...order,
          status: "POSTED",
          folioId: folio.id,
          postedAt: new Date().toISOString(),
          version: order.version + 1
        };
        this.orders.set(posted.id, posted);

        if (order.tableId) {
          const table = this.tables.get(order.tableId);
          if (table) {
            this.tables.set(table.id, {
              ...table,
              status: "AVAILABLE",
              currentOrderId: null,
              version: (table.version ?? 1) + 1
            });
          }
        }

        this.outboxStore.publish({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          eventType: "sale.posted",
          aggregateType: "pos_order",
          aggregateId: posted.id,
          payload: {
            orderId: posted.id,
            outletId: posted.outletId,
            folioId: folio.id,
            paymentMethod: params.paymentMethod,
            totalMinor: posted.totalMinor,
            currency: posted.currency,
            businessDate: posted.businessDate
          }
        });

        return { order: posted, folioId: folio.id };
      }
    );
  }

  /**
   * Satış iptali / iadesi yalnızca ters kayıtla yapılır; `sale.reversed` olayı yayınlanır.
   */
  reversePostedOrder(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly orderId: UUID;
    readonly reason: string;
    readonly idempotencyKey: string;
  }): PosOrder {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    const order = this.orders.get(params.orderId);
    if (!order || order.tenantId !== params.tenantId || order.propertyId !== params.propertyId) {
      throw new Error(`Adisyon bulunamadı: ${params.orderId}`);
    }
    if (order.status !== "POSTED" || !order.folioId) {
      throw new Error("Yalnızca kesinleşmiş satışlar ters kayıtla iptal edilebilir");
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        operation: "pos.order.reverse",
        idempotencyKey: params.idempotencyKey
      },
      () => {
        const folio = this.folioService.getFolio(
          params.tenantId,
          params.propertyId,
          order.folioId!
        );
        const chargeEntry = folio.entries.find(
          (e) => e.entryType === "CHARGE" && e.sourceRefId === order.id
        );
        if (chargeEntry) {
          this.folioService.reverseFolioEntry({
            subject: params.subject,
            tenantId: params.tenantId,
            propertyId: params.propertyId,
            folioId: folio.id,
            entryId: chargeEntry.id,
            reason: params.reason,
            businessDate: order.businessDate
          });
        }

        const reversed: PosOrder = {
          ...order,
          status: "REVERSED",
          version: order.version + 1
        };
        this.orders.set(reversed.id, reversed);

        this.outboxStore.publish({
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          eventType: "sale.reversed",
          aggregateType: "pos_order",
          aggregateId: reversed.id,
          payload: {
            orderId: reversed.id,
            outletId: reversed.outletId,
            folioId: folio.id,
            totalMinor: reversed.totalMinor,
            currency: reversed.currency,
            reason: params.reason
          }
        });

        return reversed;
      }
    );
  }

  // ---- Çevrimdışı Bekleyen Satış Kuyruğu + İdempotent Senkron ----

  enqueueOfflineSale(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly idempotencyKey: string;
    readonly outletId: UUID;
    readonly shiftId: UUID;
    readonly items: OfflinePosQueueItem["items"];
    readonly tableId?: UUID | null;
    readonly paymentMethod?: PaymentMethod;
  }): OfflinePosQueueItem {
    const existing = Array.from(this.offlineQueue.values()).find(
      (q) =>
        q.tenantId === params.tenantId &&
        q.propertyId === params.propertyId &&
        q.idempotencyKey === params.idempotencyKey
    );
    if (existing) return existing;

    const item: OfflinePosQueueItem = {
      id: randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      idempotencyKey: params.idempotencyKey,
      outletId: params.outletId,
      shiftId: params.shiftId,
      items: params.items,
      tableId: params.tableId,
      paymentMethod: params.paymentMethod,
      status: "PENDING",
      createdAt: new Date().toISOString()
    };
    this.offlineQueue.set(item.id, item);
    return item;
  }

  syncOfflineQueue(params: {
    readonly subject: AuthSubject;
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly businessDate: BusinessDate;
  }): readonly OfflinePosQueueItem[] {
    this.assertScope(params.subject, params.tenantId, params.propertyId);
    const pending = Array.from(this.offlineQueue.values()).filter(
      (q) =>
        q.tenantId === params.tenantId &&
        q.propertyId === params.propertyId &&
        q.status === "PENDING"
    );

    const results: OfflinePosQueueItem[] = [];
    for (const q of pending) {
      try {
        const { order } = this.createOrder({
          subject: params.subject,
          tenantId: q.tenantId,
          propertyId: q.propertyId,
          outletId: q.outletId,
          shiftId: q.shiftId,
          businessDate: params.businessDate,
          tableId: q.tableId,
          items: q.items,
          idempotencyKey: `${q.idempotencyKey}:create`
        });

        if (q.paymentMethod && q.paymentMethod !== "ROOM_CHARGE") {
          this.postDirectSale({
            subject: params.subject,
            tenantId: q.tenantId,
            propertyId: q.propertyId,
            orderId: order.id,
            paymentMethod: q.paymentMethod,
            idempotencyKey: `${q.idempotencyKey}:post`
          });
        }

        const synced: OfflinePosQueueItem = {
          ...q,
          status: "SYNCED",
          syncedAt: new Date().toISOString()
        };
        this.offlineQueue.set(q.id, synced);
        results.push(synced);
      } catch (err) {
        const failed: OfflinePosQueueItem = {
          ...q,
          status: "FAILED",
          errorMessage: err instanceof Error ? err.message : "Senkronizasyon hatası"
        };
        this.offlineQueue.set(q.id, failed);
        results.push(failed);
      }
    }
    return results;
  }
}
