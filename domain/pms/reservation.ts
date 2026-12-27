import {
  addDaysToBusinessDate,
  compareBusinessDate,
  type BusinessDate
} from "@/domain/shared/business-date";
import {
  createMoney,
  multiplyMoneyBps,
  type CurrencyCode
} from "@/domain/shared/money";
import { enumerateStayDates } from "@/domain/pms/inventory";
import type {
  CancellationPolicy,
  NightlyRateBreakdown,
  RatePlan,
  Reservation,
  ReservationChangeHistoryEntry,
  ReservationChangeType,
  ReservationStatus
} from "@/domain/pms/types";
import type { UUID } from "@/domain/shared/types";

const ALLOWED_TRANSITIONS: Record<ReservationStatus, readonly ReservationStatus[]> = {
  OPTION: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["CHECKED_OUT"],
  CHECKED_OUT: [],
  CANCELLED: [],
  NO_SHOW: []
};

export function canTransitionReservationStatus(
  from: ReservationStatus,
  to: ReservationStatus
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Konaklama tarihleri ve fiyat planına göre gecelik fiyat dökümünü (kuruş bazlı tamsayı) üretir.
 * Float aritmetiği kullanılmaz; vergi oranı tesis/fiyat planından alınır.
 */
export function calculateNightlyRates(params: {
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly ratePlan: RatePlan;
  readonly nightlyBaseOverrides?: Readonly<Record<BusinessDate, number>>;
}): {
  readonly nights: number;
  readonly nightlyRates: readonly NightlyRateBreakdown[];
  readonly totalAmountMinor: number;
  readonly currency: CurrencyCode;
} {
  const dates = enumerateStayDates(params.checkInDate, params.checkOutDate);
  const nightlyRates: NightlyRateBreakdown[] = dates.map((businessDate) => {
    const baseRateMinor =
      params.nightlyBaseOverrides?.[businessDate] ?? params.ratePlan.baseRateMinor;
    if (!Number.isSafeInteger(baseRateMinor) || baseRateMinor < 0) {
      throw new Error(`Geçersiz gecelik fiyat (minor unit): ${baseRateMinor}`);
    }
    const baseMoney = createMoney(baseRateMinor, params.ratePlan.currency);
    const taxMoney = multiplyMoneyBps(baseMoney, params.ratePlan.taxRateBps, "HALF_UP");
    const totalMinor = baseMoney.amountMinor + taxMoney.amountMinor;
    return {
      businessDate,
      ratePlanCode: params.ratePlan.code,
      baseRateMinor: baseMoney.amountMinor,
      taxMinor: taxMoney.amountMinor,
      totalMinor,
      currency: params.ratePlan.currency
    };
  });

  const totalAmountMinor = nightlyRates.reduce((sum, n) => sum + n.totalMinor, 0);
  return {
    nights: dates.length,
    nightlyRates,
    totalAmountMinor,
    currency: params.ratePlan.currency
  };
}

/**
 * İptal veya No-Show cezasını politikaya göre kuruş bazlı hesaplar.
 */
export function calculatePenaltyMinor(params: {
  readonly policy: CancellationPolicy;
  readonly nightlyRates: readonly NightlyRateBreakdown[];
  readonly totalAmountMinor: number;
  readonly currency: CurrencyCode;
  readonly kind: "CANCEL" | "NO_SHOW";
  readonly hoursBeforeCheckIn: number;
}): number {
  if (params.kind === "NO_SHOW") {
    return multiplyMoneyBps(
      createMoney(params.totalAmountMinor, params.currency),
      params.policy.noShowPenaltyBps,
      "HALF_UP"
    ).amountMinor;
  }

  if (params.hoursBeforeCheckIn >= params.policy.freeCancelUntilHoursBeforeCheckIn) {
    return 0;
  }

  switch (params.policy.penaltyType) {
    case "FIRST_NIGHT":
      return params.nightlyRates[0]?.totalMinor ?? 0;
    case "PERCENTAGE":
      return multiplyMoneyBps(
        createMoney(params.totalAmountMinor, params.currency),
        params.policy.penaltyValue,
        "HALF_UP"
      ).amountMinor;
    case "FIXED":
      return Math.min(params.totalAmountMinor, Math.max(0, params.policy.penaltyValue));
  }
}

/**
 * Tape chart sürükle-bırak veya klavye ile tarih taşıma / uzatma hesaplayıcısı.
 */
export function computeMovedOrExtendedDates(params: {
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly shiftDays?: number;
  readonly extendNights?: number;
}): { readonly checkInDate: BusinessDate; readonly checkOutDate: BusinessDate } {
  const shift = params.shiftDays ?? 0;
  const extend = params.extendNights ?? 0;

  const nextCheckIn = addDaysToBusinessDate(params.checkInDate, shift);
  const nextCheckOut = addDaysToBusinessDate(params.checkOutDate, shift + extend);

  if (compareBusinessDate(nextCheckIn, nextCheckOut) >= 0) {
    throw new Error("Uzatma/taşıma sonrası çıkış tarihi giriş tarihinden önce olamaz.");
  }

  return { checkInDate: nextCheckIn, checkOutDate: nextCheckOut };
}

/**
 * Pickup hesabı için rezervasyon değişiklik geçmişi kaydı üretir.
 */
export function buildReservationChangeRecord(params: {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly reservationId: UUID;
  readonly changeType: ReservationChangeType;
  readonly businessDate: BusinessDate;
  readonly previousStatus: ReservationStatus | null;
  readonly newStatus: ReservationStatus;
  readonly previousNights: number;
  readonly newNights: number;
  readonly previousAmountMinor: number;
  readonly newAmountMinor: number;
  readonly actorUserId: UUID;
  readonly reason?: string | null;
  readonly changedAt?: Date;
}): ReservationChangeHistoryEntry {
  const effectiveNewNights =
    params.newStatus === "CANCELLED" || params.newStatus === "NO_SHOW" ? 0 : params.newNights;
  const effectivePrevNights =
    params.previousStatus === "CANCELLED" || params.previousStatus === "NO_SHOW"
      ? 0
      : params.previousNights;

  const effectiveNewAmount =
    params.newStatus === "CANCELLED" || params.newStatus === "NO_SHOW" ? 0 : params.newAmountMinor;
  const effectivePrevAmount =
    params.previousStatus === "CANCELLED" || params.previousStatus === "NO_SHOW"
      ? 0
      : params.previousAmountMinor;

  return {
    id: params.id,
    tenantId: params.tenantId,
    propertyId: params.propertyId,
    reservationId: params.reservationId,
    changeType: params.changeType,
    changedAt: params.changedAt ?? new Date(),
    businessDate: params.businessDate,
    previousStatus: params.previousStatus,
    newStatus: params.newStatus,
    previousNights: params.previousNights,
    newNights: params.newNights,
    previousAmountMinor: params.previousAmountMinor,
    newAmountMinor: params.newAmountMinor,
    nightsDelta: effectiveNewNights - effectivePrevNights,
    amountDeltaMinor: effectiveNewAmount - effectivePrevAmount,
    actorUserId: params.actorUserId,
    reason: params.reason ?? null
  };
}

/**
 * Değişiklik geçmişinden net pickup (oda-gece ve gelir) değerini hesaplar.
 */
export function calculateNetPickup(
  changes: readonly ReservationChangeHistoryEntry[],
  businessDate?: BusinessDate
): { readonly netRoomNights: number; readonly netRevenueMinor: number } {
  let netRoomNights = 0;
  let netRevenueMinor = 0;
  for (const ch of changes) {
    if (businessDate && ch.businessDate !== businessDate) continue;
    netRoomNights += ch.nightsDelta;
    netRevenueMinor += ch.amountDeltaMinor;
  }
  return { netRoomNights, netRevenueMinor };
}

/**
 * Geliş, gidiş ve içeride listeleri için saf filtreleme yardımcıları.
 */
export function filterArrivals(
  reservations: readonly Reservation[],
  businessDate: BusinessDate
): readonly Reservation[] {
  return reservations.filter(
    (r) =>
      r.checkInDate === businessDate &&
      (r.status === "OPTION" || r.status === "CONFIRMED")
  );
}

export function filterDepartures(
  reservations: readonly Reservation[],
  businessDate: BusinessDate
): readonly Reservation[] {
  return reservations.filter(
    (r) => r.checkOutDate === businessDate && r.status === "CHECKED_IN"
  );
}

export function filterInHouse(
  reservations: readonly Reservation[],
  businessDate: BusinessDate
): readonly Reservation[] {
  return reservations.filter(
    (r) =>
      r.status === "CHECKED_IN" &&
      compareBusinessDate(r.checkInDate, businessDate) <= 0 &&
      compareBusinessDate(businessDate, r.checkOutDate) <= 0
  );
}
