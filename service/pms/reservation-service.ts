import {
  enumerateStayDates,
  hasAvailableInventory,
  hasRoomAssignmentOverlap
} from "@/domain/pms/inventory";
import {
  buildReservationChangeRecord,
  calculateNightlyRates,
  calculateNetPickup,
  calculatePenaltyMinor,
  canTransitionReservationStatus,
  computeMovedOrExtendedDates
} from "@/domain/pms/reservation";
import type {
  GroupBlock,
  MarketSegment,
  RatePlan,
  Reservation,
  ReservationChangeHistoryEntry,
  ReservationStatus,
  SalesChannel
} from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import { createMoney, multiplyMoneyBps } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryGuestService } from "@/service/pms/guest-service";
import type { InMemoryInventoryService } from "@/service/pms/inventory-service";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export interface CreateReservationInput {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly confirmationCode?: string;
  readonly status?: "OPTION" | "CONFIRMED";
  readonly channel: SalesChannel;
  readonly segment: MarketSegment;
  readonly roomTypeCode: string;
  readonly assignedRoomId?: UUID | null;
  readonly guestId: UUID;
  readonly groupBlockId?: UUID | null;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly adults: number;
  readonly children?: number;
  readonly ratePlanCode: string;
  readonly depositPaidMinor?: number;
  readonly notes?: string | null;
  readonly businessDate: BusinessDate;
}

export class InMemoryReservationService {
  private readonly reservationsByTenant = new Map<UUID, Reservation[]>();
  private readonly ratePlansByTenant = new Map<UUID, RatePlan[]>();
  private readonly groupBlocksByTenant = new Map<UUID, GroupBlock[]>();
  private readonly changeHistoryByTenant = new Map<UUID, ReservationChangeHistoryEntry[]>();

  constructor(
    private readonly inventoryService: InMemoryInventoryService,
    private readonly guestService: InMemoryGuestService,
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  seed(params: {
    readonly reservations?: readonly Reservation[];
    readonly ratePlans?: readonly RatePlan[];
    readonly groupBlocks?: readonly GroupBlock[];
    readonly changeHistory?: readonly ReservationChangeHistoryEntry[];
  }): void {
    for (const r of params.reservations ?? []) {
      const list = this.reservationsByTenant.get(r.tenantId) ?? [];
      list.push(r);
      this.reservationsByTenant.set(r.tenantId, list);
    }
    for (const rp of params.ratePlans ?? []) {
      const list = this.ratePlansByTenant.get(rp.tenantId) ?? [];
      list.push(rp);
      this.ratePlansByTenant.set(rp.tenantId, list);
    }
    for (const gb of params.groupBlocks ?? []) {
      const list = this.groupBlocksByTenant.get(gb.tenantId) ?? [];
      list.push(gb);
      this.groupBlocksByTenant.set(gb.tenantId, list);
    }
    for (const ch of params.changeHistory ?? []) {
      const list = this.changeHistoryByTenant.get(ch.tenantId) ?? [];
      list.push(ch);
      this.changeHistoryByTenant.set(ch.tenantId, list);
    }
  }

  listReservations(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly Reservation[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.reservationsByTenant.get(tenantId) ?? []).filter(
      (r) => r.propertyId === propertyId
    );
  }

  getReservation(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    reservationId: UUID
  ): Reservation | null {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    const found = (this.reservationsByTenant.get(tenantId) ?? []).find(
      (r) => r.propertyId === propertyId && r.id === reservationId
    );
    return found ?? null;
  }

  async modifyReservation(
    subject: AuthSubject,
    tenantId: UUID,
    reservationId: UUID,
    params: {
      readonly extendNights?: number;
      readonly businessDate: BusinessDate;
      readonly expectedVersion: number;
    },
    meta: { ipAddress: string; userAgent: string }
  ): Promise<Reservation> {
    return this.moveOrExtendReservation(subject, tenantId, reservationId, params, meta);
  }

  listRatePlans(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly RatePlan[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.ratePlansByTenant.get(tenantId) ?? []).filter(
      (rp) => rp.propertyId === propertyId && rp.isActive
    );
  }

  listGroupBlocks(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly GroupBlock[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.groupBlocksByTenant.get(tenantId) ?? []).filter(
      (gb) => gb.propertyId === propertyId
    );
  }

  listChangeHistory(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly ReservationChangeHistoryEntry[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.changeHistoryByTenant.get(tenantId) ?? []).filter(
      (ch) => ch.propertyId === propertyId
    );
  }

  getPickupSummary(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    businessDate?: BusinessDate
  ): { readonly netRoomNights: number; readonly netRevenueMinor: number } {
    const changes = this.listChangeHistory(subject, tenantId, propertyId);
    return calculateNetPickup(changes, businessDate);
  }

  async createReservation(
    subject: AuthSubject,
    input: CreateReservationInput,
    idempotencyKey: string,
    meta: { ipAddress: string; userAgent: string }
  ): Promise<{ readonly reservation: Reservation; readonly replayed: boolean }> {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_WRITE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId
    });

    const result = await executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        idempotencyKey,
        requestBody: input
      },
      async () => {
        const lockKey = `${input.tenantId}:${input.propertyId}:${input.roomTypeCode}`;
        const created = await this.inventoryService.getMutex().runExclusive(lockKey, async () => {
          const roomType = this.inventoryService.findRoomTypeInternal(
            input.tenantId,
            input.propertyId,
            input.roomTypeCode
          );
          if (!roomType) {
            throw new Error(`Oda tipi bulunamadı: ${input.roomTypeCode}`);
          }

          const guest = this.guestService.findGuestInternal(input.tenantId, input.guestId);
          if (!guest || guest.propertyId !== input.propertyId) {
            throw new Error("Misafir profili bulunamadı.");
          }

          const ratePlan = (this.ratePlansByTenant.get(input.tenantId) ?? []).find(
            (rp) =>
              rp.propertyId === input.propertyId &&
              rp.code === input.ratePlanCode &&
              rp.isActive
          );
          if (!ratePlan) {
            throw new Error(`Fiyat planı bulunamadı: ${input.ratePlanCode}`);
          }

          const stayDates = enumerateStayDates(input.checkInDate, input.checkOutDate);
          const existingReservations = (this.reservationsByTenant.get(input.tenantId) ?? []).filter(
            (r) => r.propertyId === input.propertyId
          );

          // Tüm konaklama geceleri için envanter kontrolü
          for (const date of stayDates) {
            const snapshots = this.inventoryService.computePropertyInventoryInternal(
              input.tenantId,
              input.propertyId,
              date,
              existingReservations
            );
            const snap = snapshots.find((s) => s.roomTypeCode === input.roomTypeCode);
            if (!snap || !hasAvailableInventory(snap, 1)) {
              const err = new Error(
                `${date} tarihinde ${input.roomTypeCode} oda tipi için satış limiti dolu.`
              );
              Object.assign(err, { statusCode: 409, code: "INVENTORY_EXHAUSTED" });
              throw err;
            }
          }

          let assignedRoomNumber: string | null = null;
          if (input.assignedRoomId) {
            const room = this.inventoryService.findRoomInternal(
              input.tenantId,
              input.propertyId,
              input.assignedRoomId
            );
            if (!room || room.roomTypeCode !== input.roomTypeCode) {
              throw new Error("Atanan fiziksel oda geçersiz veya oda tipiyle uyuşmuyor.");
            }
            if (
              hasRoomAssignmentOverlap(
                {
                  assignedRoomId: input.assignedRoomId,
                  checkInDate: input.checkInDate,
                  checkOutDate: input.checkOutDate
                },
                existingReservations
              )
            ) {
              const err = new Error("Seçilen fiziksel oda belirtilen tarihlerde dolu.");
              Object.assign(err, { statusCode: 409, code: "ROOM_OVERLAP_CONFLICT" });
              throw err;
            }
            assignedRoomNumber = room.roomNumber;
          }

          const pricing = calculateNightlyRates({
            checkInDate: input.checkInDate,
            checkOutDate: input.checkOutDate,
            ratePlan
          });

          const depositRequiredMinor = multiplyMoneyBps(
            createMoney(pricing.totalAmountMinor, pricing.currency),
            ratePlan.depositRequiredBps,
            "HALF_UP"
          ).amountMinor;
          const depositPaidMinor = input.depositPaidMinor ?? 0;
          const depositStatus =
            depositRequiredMinor === 0
              ? "NOT_REQUIRED"
              : depositPaidMinor >= depositRequiredMinor
                ? "PAID"
                : "PENDING";

          const now = new Date();
          const status = input.status ?? "CONFIRMED";
          const reservation: Reservation = {
            id: crypto.randomUUID(),
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            confirmationCode:
              input.confirmationCode ?? `RES-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
            status,
            channel: input.channel,
            segment: input.segment,
            roomTypeCode: input.roomTypeCode,
            assignedRoomId: input.assignedRoomId ?? null,
            assignedRoomNumber,
            guestId: guest.id,
            guestName: guest.fullName,
            groupBlockId: input.groupBlockId ?? null,
            checkInDate: input.checkInDate,
            checkOutDate: input.checkOutDate,
            nights: pricing.nights,
            adults: input.adults,
            children: input.children ?? 0,
            ratePlanCode: ratePlan.code,
            nightlyRates: pricing.nightlyRates,
            totalAmountMinor: pricing.totalAmountMinor,
            currency: pricing.currency,
            deposit: {
              requiredMinor: depositRequiredMinor,
              paidMinor: depositPaidMinor,
              currency: pricing.currency,
              status: depositStatus,
              paidAt: depositPaidMinor > 0 ? now : null
            },
            cancellationPolicy: ratePlan.cancellationPolicy,
            penaltyAppliedMinor: 0,
            optionExpiresAt:
              status === "OPTION" ? new Date(now.getTime() + 48 * 60 * 60 * 1000) : null,
            notes: input.notes ?? null,
            version: 1,
            createdAt: now,
            updatedAt: now
          };

          const list = this.reservationsByTenant.get(input.tenantId) ?? [];
          list.push(reservation);
          this.reservationsByTenant.set(input.tenantId, list);

          this.guestService.appendStayHistoryInternal(input.tenantId, guest.id, {
            reservationId: reservation.id,
            confirmationCode: reservation.confirmationCode,
            propertyId: reservation.propertyId,
            checkInDate: reservation.checkInDate,
            checkOutDate: reservation.checkOutDate,
            roomTypeCode: reservation.roomTypeCode,
            totalAmountMinor: reservation.totalAmountMinor,
            currency: reservation.currency,
            status: reservation.status
          });

          const change = buildReservationChangeRecord({
            id: crypto.randomUUID(),
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            reservationId: reservation.id,
            changeType: "CREATED",
            businessDate: input.businessDate,
            previousStatus: null,
            newStatus: reservation.status,
            previousNights: 0,
            newNights: reservation.nights,
            previousAmountMinor: 0,
            newAmountMinor: reservation.totalAmountMinor,
            actorUserId: subject.userId,
            changedAt: now
          });
          const historyList = this.changeHistoryByTenant.get(input.tenantId) ?? [];
          historyList.push(change);
          this.changeHistoryByTenant.set(input.tenantId, historyList);

          this.auditStore.append(crypto.randomUUID(), {
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            actorUserId: subject.userId,
            actorType: "USER",
            action: "pms.reservation.created",
            resourceType: "reservation",
            resourceId: reservation.id,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            afterState: {
              confirmationCode: reservation.confirmationCode,
              status: reservation.status,
              roomTypeCode: reservation.roomTypeCode,
              totalAmountMinor: reservation.totalAmountMinor
            },
            createdAt: now
          });

          return reservation;
        });

        return { status: 201, body: created };
      }
    );

    return { reservation: result.body, replayed: result.replayed };
  }

  transitionStatus(
    subject: AuthSubject,
    tenantId: UUID,
    reservationId: UUID,
    nextStatus: ReservationStatus,
    expectedVersion: number,
    businessDate: BusinessDate,
    meta: { ipAddress: string; userAgent: string },
    options?: { readonly reason?: string; readonly hoursBeforeCheckIn?: number }
  ): Reservation {
    const list = this.reservationsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((r) => r.id === reservationId);
    if (idx === -1) {
      throw new Error("Rezervasyon bulunamadı.");
    }

    const current = list[idx]!;
    const requiredPermission =
      nextStatus === "CHECKED_IN"
        ? PERMISSIONS.PMS_FRONT_DESK_CHECKIN
        : nextStatus === "CHECKED_OUT"
          ? PERMISSIONS.PMS_FRONT_DESK_CHECKOUT
          : PERMISSIONS.PMS_RESERVATION_WRITE;

    assertCan(subject, requiredPermission, {
      tenantId,
      propertyId: current.propertyId
    });
    assertExpectedVersion("Reservation", current, expectedVersion);

    if (!canTransitionReservationStatus(current.status, nextStatus)) {
      throw new Error(`Geçersiz rezervasyon durum geçişi: ${current.status} -> ${nextStatus}`);
    }

    let penaltyAppliedMinor = current.penaltyAppliedMinor;
    if (nextStatus === "CANCELLED") {
      penaltyAppliedMinor = calculatePenaltyMinor({
        policy: current.cancellationPolicy,
        nightlyRates: current.nightlyRates,
        totalAmountMinor: current.totalAmountMinor,
        currency: current.currency,
        kind: "CANCEL",
        hoursBeforeCheckIn: options?.hoursBeforeCheckIn ?? 0
      });
    } else if (nextStatus === "NO_SHOW") {
      penaltyAppliedMinor = calculatePenaltyMinor({
        policy: current.cancellationPolicy,
        nightlyRates: current.nightlyRates,
        totalAmountMinor: current.totalAmountMinor,
        currency: current.currency,
        kind: "NO_SHOW",
        hoursBeforeCheckIn: 0
      });
    }

    const now = new Date();
    const updated: Reservation = {
      ...current,
      status: nextStatus,
      penaltyAppliedMinor,
      version: current.version + 1,
      updatedAt: now
    };
    list[idx] = updated;

    const changeType =
      nextStatus === "CANCELLED"
        ? "CANCELLED"
        : nextStatus === "NO_SHOW"
          ? "NO_SHOW"
          : "STATUS_CHANGED";

    const change = buildReservationChangeRecord({
      id: crypto.randomUUID(),
      tenantId,
      propertyId: current.propertyId,
      reservationId: current.id,
      changeType,
      businessDate,
      previousStatus: current.status,
      newStatus: nextStatus,
      previousNights: current.nights,
      newNights: current.nights,
      previousAmountMinor: current.totalAmountMinor,
      newAmountMinor: current.totalAmountMinor,
      actorUserId: subject.userId,
      reason: options?.reason ?? null,
      changedAt: now
    });
    const historyList = this.changeHistoryByTenant.get(tenantId) ?? [];
    historyList.push(change);
    this.changeHistoryByTenant.set(tenantId, historyList);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: current.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: `pms.reservation.status_${nextStatus.toLowerCase()}`,
      resourceType: "reservation",
      resourceId: reservationId,
      reason: options?.reason ?? null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: {
        status: updated.status,
        penaltyAppliedMinor: updated.penaltyAppliedMinor,
        version: updated.version
      },
      createdAt: now
    });

    return updated;
  }

  async moveOrExtendReservation(
    subject: AuthSubject,
    tenantId: UUID,
    reservationId: UUID,
    params: {
      readonly shiftDays?: number;
      readonly extendNights?: number;
      readonly targetRoomId?: UUID | null;
      readonly expectedVersion: number;
      readonly businessDate: BusinessDate;
    },
    meta: { ipAddress: string; userAgent: string }
  ): Promise<Reservation> {
    const list = this.reservationsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((r) => r.id === reservationId);
    if (idx === -1) {
      throw new Error("Rezervasyon bulunamadı.");
    }
    const current = list[idx]!;
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_WRITE, {
      tenantId,
      propertyId: current.propertyId
    });
    assertExpectedVersion("Reservation", current, params.expectedVersion);

    const lockKey = `${tenantId}:${current.propertyId}:${current.roomTypeCode}`;
    return this.inventoryService.getMutex().runExclusive(lockKey, async () => {
      const nextDates = computeMovedOrExtendedDates({
        checkInDate: current.checkInDate,
        checkOutDate: current.checkOutDate,
        shiftDays: params.shiftDays,
        extendNights: params.extendNights
      });

      const targetRoomId =
        params.targetRoomId !== undefined ? params.targetRoomId : current.assignedRoomId;
      let assignedRoomNumber = current.assignedRoomNumber;

      if (targetRoomId) {
        const room = this.inventoryService.findRoomInternal(
          tenantId,
          current.propertyId,
          targetRoomId
        );
        if (!room || room.roomTypeCode !== current.roomTypeCode) {
          throw new Error("Hedef oda geçersiz veya oda tipiyle uyuşmuyor.");
        }
        const propReservations = list.filter((r) => r.propertyId === current.propertyId);
        if (
          hasRoomAssignmentOverlap(
            {
              reservationId: current.id,
              assignedRoomId: targetRoomId,
              checkInDate: nextDates.checkInDate,
              checkOutDate: nextDates.checkOutDate
            },
            propReservations
          )
        ) {
          throw new Error("Hedef odada seçili tarihler için çakışan rezervasyon var.");
        }
        assignedRoomNumber = room.roomNumber;
      } else {
        assignedRoomNumber = null;
      }

      const ratePlan = (this.ratePlansByTenant.get(tenantId) ?? []).find(
        (rp) => rp.propertyId === current.propertyId && rp.code === current.ratePlanCode
      );
      if (!ratePlan) {
        throw new Error("Fiyat planı bulunamadı.");
      }

      const pricing = calculateNightlyRates({
        checkInDate: nextDates.checkInDate,
        checkOutDate: nextDates.checkOutDate,
        ratePlan
      });

      const now = new Date();
      const updated: Reservation = {
        ...current,
        checkInDate: nextDates.checkInDate,
        checkOutDate: nextDates.checkOutDate,
        nights: pricing.nights,
        nightlyRates: pricing.nightlyRates,
        totalAmountMinor: pricing.totalAmountMinor,
        assignedRoomId: targetRoomId,
        assignedRoomNumber,
        version: current.version + 1,
        updatedAt: now
      };
      list[idx] = updated;

      const change = buildReservationChangeRecord({
        id: crypto.randomUUID(),
        tenantId,
        propertyId: current.propertyId,
        reservationId: current.id,
        changeType: "MODIFIED",
        businessDate: params.businessDate,
        previousStatus: current.status,
        newStatus: updated.status,
        previousNights: current.nights,
        newNights: updated.nights,
        previousAmountMinor: current.totalAmountMinor,
        newAmountMinor: updated.totalAmountMinor,
        actorUserId: subject.userId,
        changedAt: now
      });
      const historyList = this.changeHistoryByTenant.get(tenantId) ?? [];
      historyList.push(change);
      this.changeHistoryByTenant.set(tenantId, historyList);

      this.auditStore.append(crypto.randomUUID(), {
        tenantId,
        propertyId: current.propertyId,
        actorUserId: subject.userId,
        actorType: "USER",
        action: "pms.reservation.modified",
        resourceType: "reservation",
        resourceId: current.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        beforeState: {
          checkInDate: current.checkInDate,
          checkOutDate: current.checkOutDate,
          assignedRoomNumber: current.assignedRoomNumber,
          version: current.version
        },
        afterState: {
          checkInDate: updated.checkInDate,
          checkOutDate: updated.checkOutDate,
          assignedRoomNumber: updated.assignedRoomNumber,
          version: updated.version
        },
        createdAt: now
      });

      return updated;
    });
  }

  createGroupBlock(
    subject: AuthSubject,
    input: Omit<GroupBlock, "id" | "version" | "createdAt">,
    meta: { ipAddress: string; userAgent: string }
  ): GroupBlock {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_WRITE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId
    });

    const block: GroupBlock = {
      ...input,
      id: crypto.randomUUID(),
      version: 1,
      createdAt: new Date()
    };
    const list = this.groupBlocksByTenant.get(input.tenantId) ?? [];
    list.push(block);
    this.groupBlocksByTenant.set(input.tenantId, list);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.group_block.created",
      resourceType: "group_block",
      resourceId: block.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: { groupName: block.groupName, allocations: block.allocations },
      createdAt: block.createdAt
    });

    return block;
  }

  listReservationsInternal(tenantId: UUID, propertyId: UUID): readonly Reservation[] {
    return (this.reservationsByTenant.get(tenantId) ?? []).filter((r) => r.propertyId === propertyId);
  }

  findReservationInternal(tenantId: UUID, propertyId: UUID, reservationId: UUID): Reservation | null {
    return (
      (this.reservationsByTenant.get(tenantId) ?? []).find(
        (r) => r.id === reservationId && r.propertyId === propertyId
      ) ?? null
    );
  }

  findRatePlanInternal(tenantId: UUID, propertyId: UUID, code: string): RatePlan | null {
    return (
      (this.ratePlansByTenant.get(tenantId) ?? []).find(
        (rp) => rp.propertyId === propertyId && rp.code === code
      ) ?? null
    );
  }

  applyReservationUpdateInternal(
    tenantId: UUID,
    propertyId: UUID,
    updated: Reservation,
    changeEntry?: ReservationChangeHistoryEntry
  ): Reservation {
    const list = this.reservationsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((r) => r.id === updated.id && r.propertyId === propertyId);
    if (idx === -1) {
      throw new Error("Rezervasyon bulunamadı.");
    }
    list[idx] = updated;
    if (changeEntry) {
      const historyList = this.changeHistoryByTenant.get(tenantId) ?? [];
      historyList.push(changeEntry);
      this.changeHistoryByTenant.set(tenantId, historyList);
    }
    return updated;
  }
}
