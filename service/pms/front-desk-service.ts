import {
  assertCanCheckOutWithBalance,
  assertRoomReadyForCheckIn,
  computeEarlyOrLateFeeMinor,
  maskDocumentNumber
} from "@/domain/pms/front-desk";
import { hasRoomAssignmentOverlap } from "@/domain/pms/inventory";
import {
  buildReservationChangeRecord,
  canTransitionReservationStatus
} from "@/domain/pms/reservation";
import type {
  CheckInIdentityInfo,
  FolioBalanceSummary,
  KbsSubmission,
  MarketSegment,
  Reservation,
  SalesChannel
} from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryGuestService } from "@/service/pms/guest-service";
import type { InMemoryHousekeepingService } from "@/service/pms/housekeeping-service";
import type { InMemoryInventoryService } from "@/service/pms/inventory-service";
import type { InMemoryKbsService } from "@/service/pms/kbs-service";
import type { InMemoryReservationService } from "@/service/pms/reservation-service";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

/**
 * Faz 7 (POS & Dijital Folio) ile entegrasyon arayüzü.
 */
export interface FolioGateway {
  getFolioBalance(tenantId: UUID, propertyId: UUID, reservationId: UUID): FolioBalanceSummary;
  postCharge(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly reservationId: UUID;
    readonly amountMinor: number;
    readonly currency: CurrencyCode;
    readonly description: string;
    readonly idempotencyKey: string;
  }): void;
  recordPayment(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly reservationId: UUID;
    readonly amountMinor: number;
    readonly currency: CurrencyCode;
    readonly description: string;
    readonly idempotencyKey: string;
  }): void;
}

export class InMemoryFolioGateway implements FolioGateway {
  private readonly chargesByRes = new Map<string, number>();
  private readonly paymentsByRes = new Map<string, number>();
  private readonly currencyByRes = new Map<string, CurrencyCode>();
  private readonly openItemsByRes = new Map<string, boolean>();
  private readonly seenKeys = new Set<string>();

  seedFolio(params: {
    readonly tenantId: UUID;
    readonly propertyId: UUID;
    readonly reservationId: UUID;
    readonly chargesMinor: number;
    readonly paymentsMinor: number;
    readonly currency: CurrencyCode;
    readonly hasOpenItems?: boolean;
  }): void {
    const key = `${params.tenantId}:${params.propertyId}:${params.reservationId}`;
    this.chargesByRes.set(key, params.chargesMinor);
    this.paymentsByRes.set(key, params.paymentsMinor);
    this.currencyByRes.set(key, params.currency);
    this.openItemsByRes.set(key, params.hasOpenItems ?? false);
  }

  getFolioBalance(tenantId: UUID, propertyId: UUID, reservationId: UUID): FolioBalanceSummary {
    const key = `${tenantId}:${propertyId}:${reservationId}`;
    const chargesMinor = this.chargesByRes.get(key) ?? 0;
    const paymentsMinor = this.paymentsByRes.get(key) ?? 0;
    const currency = this.currencyByRes.get(key) ?? "TRY";
    const hasOpenItems = this.openItemsByRes.get(key) ?? false;
    return {
      reservationId,
      chargesMinor,
      paymentsMinor,
      balanceMinor: chargesMinor - paymentsMinor,
      currency,
      hasOpenItems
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
    const idem = `${params.tenantId}:${params.propertyId}:${params.idempotencyKey}`;
    if (this.seenKeys.has(idem)) return;
    this.seenKeys.add(idem);

    const key = `${params.tenantId}:${params.propertyId}:${params.reservationId}`;
    const prev = this.chargesByRes.get(key) ?? 0;
    this.chargesByRes.set(key, prev + params.amountMinor);
    this.currencyByRes.set(key, params.currency);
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
    const idem = `${params.tenantId}:${params.propertyId}:${params.idempotencyKey}`;
    if (this.seenKeys.has(idem)) return;
    this.seenKeys.add(idem);

    const key = `${params.tenantId}:${params.propertyId}:${params.reservationId}`;
    const prev = this.paymentsByRes.get(key) ?? 0;
    this.paymentsByRes.set(key, prev + params.amountMinor);
    this.currencyByRes.set(key, params.currency);
  }
}

export class InMemoryFrontDeskService {
  constructor(
    private readonly reservationService: InMemoryReservationService,
    private readonly inventoryService: InMemoryInventoryService,
    private readonly guestService: InMemoryGuestService,
    private readonly housekeepingService: InMemoryHousekeepingService,
    private readonly kbsService: InMemoryKbsService,
    private readonly folioGateway: FolioGateway,
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  async checkIn(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly propertyCode: string;
      readonly reservationId: UUID;
      readonly roomId: UUID;
      readonly identity: CheckInIdentityInfo;
      readonly depositCollectedMinor?: number;
      readonly earlyCheckIn?: boolean;
      readonly earlyCheckInFeeBps?: number;
      readonly businessDate: BusinessDate;
      readonly expectedVersion: number;
    },
    idempotencyKey: string,
    meta: { ipAddress: string; userAgent: string }
  ): Promise<{ readonly reservation: Reservation; readonly kbsSubmission: KbsSubmission }> {
    assertCan(subject, PERMISSIONS.PMS_FRONT_DESK_CHECKIN, {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      requireActiveShift: true
    } as never);

    return executeIdempotent(
      this.idempotencyStore,
      params.tenantId,
      "pms.frontdesk.checkin",
      idempotencyKey,
      params,
      () =>
        this.inventoryService
          .getMutex()
          .runExclusive(
            `${params.tenantId}:${params.propertyId}:room:${params.roomId}`,
            async () => {
              const current = this.reservationService.findReservationInternal(
                params.tenantId,
                params.propertyId,
                params.reservationId
              );
              if (!current) {
                throw new Error("Rezervasyon bulunamadı.");
              }
              assertExpectedVersion("Reservation", current, params.expectedVersion);

              if (!canTransitionReservationStatus(current.status, "CHECKED_IN")) {
                throw new Error(`Check-in için geçersiz durum: ${current.status}`);
              }

              const room = this.inventoryService.findRoomInternal(
                params.tenantId,
                params.propertyId,
                params.roomId
              );
              if (!room) {
                throw new Error("Atanacak fiziksel oda bulunamadı.");
              }
              assertRoomReadyForCheckIn(room);

              const allReservations = this.reservationService.listReservationsInternal(
                params.tenantId,
                params.propertyId
              );
              if (
                hasRoomAssignmentOverlap(
                  {
                    reservationId: current.id,
                    assignedRoomId: room.id,
                    checkInDate: current.checkInDate,
                    checkOutDate: current.checkOutDate
                  },
                  allReservations
                )
              ) {
                throw new Error(
                  `Oda ${room.roomNumber} seçili tarihlerde başka bir rezervasyona atanmış.`
                );
              }

              const guest = this.guestService.getGuest(
                subject,
                params.tenantId,
                params.propertyId,
                current.guestId
              );
              if (!guest) {
                throw new Error("Misafir profili bulunamadı.");
              }

              const maskedId = maskDocumentNumber(params.identity.idNumberMasked);
              const depositCollected = params.depositCollectedMinor ?? 0;
              const totalDepositPaid = current.deposit.paidMinor + depositCollected;
              if (depositCollected > 0) {
                this.folioGateway.recordPayment({
                  tenantId: params.tenantId,
                  propertyId: params.propertyId,
                  reservationId: current.id,
                  amountMinor: depositCollected,
                  currency: current.currency,
                  description: "Check-in depozito tahsilatı",
                  idempotencyKey: `checkin-deposit:${current.id}:${idempotencyKey}`
                });
              }

              let earlyFeeMinor = 0;
              if (params.earlyCheckIn && (params.earlyCheckInFeeBps ?? 0) > 0) {
                const firstNightBase = current.nightlyRates[0]?.baseRateMinor ?? 0;
                earlyFeeMinor = computeEarlyOrLateFeeMinor(
                  firstNightBase,
                  params.earlyCheckInFeeBps ?? 0,
                  current.currency
                );
                if (earlyFeeMinor > 0) {
                  this.folioGateway.postCharge({
                    tenantId: params.tenantId,
                    propertyId: params.propertyId,
                    reservationId: current.id,
                    amountMinor: earlyFeeMinor,
                    currency: current.currency,
                    description: "Erken giriş (Early Check-in) ücreti",
                    idempotencyKey: `early-checkin:${current.id}`
                  });
                }
              }

              const now = new Date();
              const updated: Reservation = {
                ...current,
                status: "CHECKED_IN",
                assignedRoomId: room.id,
                assignedRoomNumber: room.roomNumber,
                deposit: {
                  ...current.deposit,
                  paidMinor: totalDepositPaid,
                  status:
                    totalDepositPaid >= current.deposit.requiredMinor
                      ? "PAID"
                      : current.deposit.status,
                  paidAt: depositCollected > 0 ? now : current.deposit.paidAt
                },
                version: current.version + 1,
                updatedAt: now
              };

              const change = buildReservationChangeRecord({
                id: crypto.randomUUID(),
                tenantId: params.tenantId,
                propertyId: params.propertyId,
                reservationId: current.id,
                changeType: "STATUS_CHANGED",
                businessDate: params.businessDate,
                previousStatus: current.status,
                newStatus: "CHECKED_IN",
                previousNights: current.nights,
                newNights: current.nights,
                previousAmountMinor: current.totalAmountMinor,
                newAmountMinor: current.totalAmountMinor,
                actorUserId: subject.userId,
                reason: params.earlyCheckIn ? "Erken check-in" : "Standart check-in",
                changedAt: now
              });
              this.reservationService.applyReservationUpdateInternal(
                params.tenantId,
                params.propertyId,
                updated,
                change
              );

              const kbsSubmission = this.kbsService.submitInternal(
                subject.userId,
                {
                  tenantId: params.tenantId,
                  propertyId: params.propertyId,
                  propertyCode: params.propertyCode,
                  reservation: updated,
                  guest,
                  roomNumber: room.roomNumber,
                  submissionType: "CHECK_IN",
                  identity: { ...params.identity, idNumberMasked: maskedId }
                },
                meta
              );

              this.auditStore.append(crypto.randomUUID(), {
                tenantId: params.tenantId,
                propertyId: params.propertyId,
                actorUserId: subject.userId,
                actorType: "USER",
                action: "pms.frontdesk.checked_in",
                resourceType: "reservation",
                resourceId: updated.id,
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
                beforeState: {
                  status: current.status,
                  assignedRoomNumber: current.assignedRoomNumber
                },
                afterState: {
                  status: updated.status,
                  assignedRoomNumber: updated.assignedRoomNumber,
                  earlyCheckIn: Boolean(params.earlyCheckIn),
                  earlyFeeMinor,
                  idNumberMasked: maskedId
                },
                createdAt: now
              });

              return { reservation: updated, kbsSubmission };
            }
          )
    );
  }

  async checkOut(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly propertyCode: string;
      readonly reservationId: UUID;
      readonly lateCheckOut?: boolean;
      readonly lateCheckOutFeeBps?: number;
      readonly allowUnsettledBalance?: boolean;
      readonly businessDate: BusinessDate;
      readonly expectedVersion: number;
    },
    idempotencyKey: string,
    meta: { ipAddress: string; userAgent: string }
  ): Promise<Reservation> {
    assertCan(subject, PERMISSIONS.PMS_FRONT_DESK_CHECKOUT, {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      requireActiveShift: true
    } as never);

    if (params.allowUnsettledBalance) {
      assertCan(subject, PERMISSIONS.FOLIO_CHARGE_OVERRIDE, {
        tenantId: params.tenantId,
        propertyId: params.propertyId
      });
    }

    return executeIdempotent(
      this.idempotencyStore,
      params.tenantId,
      "pms.frontdesk.checkout",
      idempotencyKey,
      params,
      async () => {
        const current = this.reservationService.findReservationInternal(
          params.tenantId,
          params.propertyId,
          params.reservationId
        );
        if (!current) {
          throw new Error("Rezervasyon bulunamadı.");
        }
        assertExpectedVersion("Reservation", current, params.expectedVersion);

        if (!canTransitionReservationStatus(current.status, "CHECKED_OUT")) {
          throw new Error(`Check-out için geçersiz durum: ${current.status}`);
        }

        if (params.lateCheckOut && (params.lateCheckOutFeeBps ?? 0) > 0) {
          const lastNightBase =
            current.nightlyRates[current.nightlyRates.length - 1]?.baseRateMinor ?? 0;
          const lateFeeMinor = computeEarlyOrLateFeeMinor(
            lastNightBase,
            params.lateCheckOutFeeBps ?? 0,
            current.currency
          );
          if (lateFeeMinor > 0) {
            this.folioGateway.postCharge({
              tenantId: params.tenantId,
              propertyId: params.propertyId,
              reservationId: current.id,
              amountMinor: lateFeeMinor,
              currency: current.currency,
              description: "Geç çıkış (Late Check-out) ücreti",
              idempotencyKey: `late-checkout:${current.id}`
            });
          }
        }

        const folio = this.folioGateway.getFolioBalance(
          params.tenantId,
          params.propertyId,
          current.id
        );
        assertCanCheckOutWithBalance(folio, Boolean(params.allowUnsettledBalance));

        const now = new Date();
        const updated: Reservation = {
          ...current,
          status: "CHECKED_OUT",
          version: current.version + 1,
          updatedAt: now
        };

        const change = buildReservationChangeRecord({
          id: crypto.randomUUID(),
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          reservationId: current.id,
          changeType: "STATUS_CHANGED",
          businessDate: params.businessDate,
          previousStatus: current.status,
          newStatus: "CHECKED_OUT",
          previousNights: current.nights,
          newNights: current.nights,
          previousAmountMinor: current.totalAmountMinor,
          newAmountMinor: current.totalAmountMinor,
          actorUserId: subject.userId,
          reason: params.lateCheckOut ? "Geç check-out" : "Standart check-out",
          changedAt: now
        });
        this.reservationService.applyReservationUpdateInternal(
          params.tenantId,
          params.propertyId,
          updated,
          change
        );

        if (current.assignedRoomId) {
          this.inventoryService.updateRoomStatusInternal(
            params.tenantId,
            params.propertyId,
            current.assignedRoomId,
            "DIRTY",
            subject.userId,
            `Check-out (${current.confirmationCode})`,
            meta
          );
          this.housekeepingService.createTaskInternal(
            subject.userId,
            {
              tenantId: params.tenantId,
              propertyId: params.propertyId,
              roomId: current.assignedRoomId,
              taskType: "CHECKOUT_CLEAN",
              priority: "HIGH",
              notes: `Check-out sonrası temizlik (${current.confirmationCode})`
            },
            meta
          );
        }

        const guest = this.guestService.getGuest(
          subject,
          params.tenantId,
          params.propertyId,
          current.guestId
        );
        if (guest && current.assignedRoomNumber) {
          this.kbsService.submitInternal(
            subject.userId,
            {
              tenantId: params.tenantId,
              propertyId: params.propertyId,
              propertyCode: params.propertyCode,
              reservation: updated,
              guest,
              roomNumber: current.assignedRoomNumber,
              submissionType: "CHECK_OUT",
              identity: {
                idType: "TCKN",
                idNumberMasked: guest.idNumberMasked || "*******0000",
                nationality: guest.nationality
              }
            },
            meta
          );
        }

        this.auditStore.append(crypto.randomUUID(), {
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          actorUserId: subject.userId,
          actorType: "USER",
          action: "pms.frontdesk.checked_out",
          resourceType: "reservation",
          resourceId: updated.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          beforeState: { status: current.status },
          afterState: {
            status: updated.status,
            folioBalanceMinor: folio.balanceMinor,
            lateCheckOut: Boolean(params.lateCheckOut)
          },
          createdAt: now
        });

        return updated;
      }
    );
  }

  async walkIn(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly propertyCode: string;
      readonly guestId: UUID;
      readonly roomTypeCode: string;
      readonly roomId: UUID;
      readonly checkInDate: BusinessDate;
      readonly checkOutDate: BusinessDate;
      readonly adults: number;
      readonly children?: number;
      readonly ratePlanCode: string;
      readonly channel?: SalesChannel;
      readonly segment?: MarketSegment;
      readonly identity: CheckInIdentityInfo;
      readonly depositCollectedMinor?: number;
    },
    idempotencyKey: string,
    meta: { ipAddress: string; userAgent: string }
  ): Promise<{ readonly reservation: Reservation; readonly kbsSubmission: KbsSubmission }> {
    const created = await this.reservationService.createReservation(
      subject,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        status: "CONFIRMED",
        channel: params.channel ?? "DIRECT",
        segment: params.segment ?? "LEISURE",
        roomTypeCode: params.roomTypeCode,
        assignedRoomId: params.roomId,
        guestId: params.guestId,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        adults: params.adults,
        children: params.children,
        ratePlanCode: params.ratePlanCode,
        businessDate: params.checkInDate,
        notes: "Walk-in"
      },
      `${idempotencyKey}:create`,
      meta
    );

    return this.checkIn(
      subject,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        propertyCode: params.propertyCode,
        reservationId: created.reservation.id,
        roomId: params.roomId,
        identity: params.identity,
        depositCollectedMinor: params.depositCollectedMinor,
        businessDate: params.checkInDate,
        expectedVersion: created.reservation.version
      },
      `${idempotencyKey}:checkin`,
      meta
    );
  }

  async moveRoom(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly propertyCode: string;
      readonly reservationId: UUID;
      readonly targetRoomId: UUID;
      readonly reason: string;
      readonly businessDate: BusinessDate;
      readonly expectedVersion: number;
    },
    meta: { ipAddress: string; userAgent: string }
  ): Promise<Reservation> {
    assertCan(subject, PERMISSIONS.PMS_FRONT_DESK_CHECKIN, {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      requireActiveShift: true
    } as never);

    const current = this.reservationService.findReservationInternal(
      params.tenantId,
      params.propertyId,
      params.reservationId
    );
    if (!current) {
      throw new Error("Rezervasyon bulunamadı.");
    }
    assertExpectedVersion("Reservation", current, params.expectedVersion);

    if (current.status !== "CHECKED_IN") {
      throw new Error(
        "Oda değiştirme yalnızca içerideki (CHECKED_IN) misafirler için yapılabilir."
      );
    }

    const targetRoom = this.inventoryService.findRoomInternal(
      params.tenantId,
      params.propertyId,
      params.targetRoomId
    );
    if (!targetRoom) {
      throw new Error("Hedef oda bulunamadı.");
    }
    assertRoomReadyForCheckIn(targetRoom);

    const allReservations = this.reservationService.listReservationsInternal(
      params.tenantId,
      params.propertyId
    );
    if (
      hasRoomAssignmentOverlap(
        {
          reservationId: current.id,
          assignedRoomId: targetRoom.id,
          checkInDate: current.checkInDate,
          checkOutDate: current.checkOutDate
        },
        allReservations
      )
    ) {
      throw new Error(`Hedef oda ${targetRoom.roomNumber} seçili tarihlerde dolu.`);
    }

    const previousRoomId = current.assignedRoomId;
    const previousRoomNumber = current.assignedRoomNumber;
    const now = new Date();
    const updated: Reservation = {
      ...current,
      assignedRoomId: targetRoom.id,
      assignedRoomNumber: targetRoom.roomNumber,
      version: current.version + 1,
      updatedAt: now
    };

    const change = buildReservationChangeRecord({
      id: crypto.randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      reservationId: current.id,
      changeType: "ROOM_ASSIGNED",
      businessDate: params.businessDate,
      previousStatus: current.status,
      newStatus: updated.status,
      previousNights: current.nights,
      newNights: current.nights,
      previousAmountMinor: current.totalAmountMinor,
      newAmountMinor: current.totalAmountMinor,
      actorUserId: subject.userId,
      reason: params.reason,
      changedAt: now
    });
    this.reservationService.applyReservationUpdateInternal(
      params.tenantId,
      params.propertyId,
      updated,
      change
    );

    if (previousRoomId) {
      this.inventoryService.updateRoomStatusInternal(
        params.tenantId,
        params.propertyId,
        previousRoomId,
        "DIRTY",
        subject.userId,
        `Oda değiştirme (${previousRoomNumber} -> ${targetRoom.roomNumber})`,
        meta
      );
      this.housekeepingService.createTaskInternal(
        subject.userId,
        {
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          roomId: previousRoomId,
          taskType: "CHECKOUT_CLEAN",
          priority: "HIGH",
          notes: `Oda değiştirme sonrası temizlik (${params.reason})`
        },
        meta
      );
    }

    const guest = this.guestService.getGuest(
      subject,
      params.tenantId,
      params.propertyId,
      current.guestId
    );
    if (guest) {
      this.kbsService.submitInternal(
        subject.userId,
        {
          tenantId: params.tenantId,
          propertyId: params.propertyId,
          propertyCode: params.propertyCode,
          reservation: updated,
          guest,
          roomNumber: targetRoom.roomNumber,
          submissionType: "ROOM_MOVE",
          identity: {
            idType: "TCKN",
            idNumberMasked: guest.idNumberMasked || "*******0000",
            nationality: guest.nationality
          }
        },
        meta
      );
    }

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.frontdesk.room_moved",
      resourceType: "reservation",
      resourceId: updated.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { assignedRoomNumber: previousRoomNumber },
      afterState: { assignedRoomNumber: targetRoom.roomNumber, reason: params.reason },
      createdAt: now
    });

    return updated;
  }

  async extendStay(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly reservationId: UUID;
      readonly additionalNights: number;
      readonly businessDate: BusinessDate;
      readonly expectedVersion: number;
    },
    meta: { ipAddress: string; userAgent: string }
  ): Promise<Reservation> {
    if (!Number.isSafeInteger(params.additionalNights) || params.additionalNights <= 0) {
      throw new Error("Uzatma gece sayısı pozitif tamsayı olmalıdır.");
    }
    return this.reservationService.modifyReservation(
      subject,
      params.tenantId,
      params.reservationId,
      {
        extendNights: params.additionalNights,
        businessDate: params.businessDate,
        expectedVersion: params.expectedVersion
      },
      meta
    );
  }
}
