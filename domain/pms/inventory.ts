import { addDaysToBusinessDate, compareBusinessDate, type BusinessDate } from "@/domain/shared/business-date";
import type {
  DailyInventoryRecord,
  PmsPhysicalRoom,
  PmsRoomType,
  Reservation
} from "@/domain/pms/types";
import type { UUID } from "@/domain/shared/types";

/**
 * Giriş ve çıkış tarihleri arasındaki konaklama gecelerini (check-in dahil, check-out hariç) döndürür.
 */
export function enumerateStayDates(
  checkInDate: BusinessDate,
  checkOutDate: BusinessDate
): readonly BusinessDate[] {
  if (compareBusinessDate(checkInDate, checkOutDate) >= 0) {
    throw new Error("Çıkış tarihi giriş tarihinden sonra olmalıdır.");
  }

  const dates: BusinessDate[] = [];
  let cursor = checkInDate;
  while (compareBusinessDate(cursor, checkOutDate) < 0) {
    dates.push(cursor);
    cursor = addDaysToBusinessDate(cursor, 1);
    if (dates.length > 366) {
      throw new Error("Tek rezervasyon en fazla 366 gece olabilir.");
    }
  }
  return dates;
}

/**
 * Verilen tarih ve oda tipi için günlük envanter özetini hesaplar.
 * Satılabilir = fiziksel - bakım/kapalı (OOO/OOS)
 * Kalan (availableToSell) = satılabilir + overbooking limiti - satılan
 */
export function computeDailyInventory(params: {
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly businessDate: BusinessDate;
  readonly roomType: PmsRoomType;
  readonly rooms: readonly PmsPhysicalRoom[];
  readonly activeReservations: readonly Reservation[];
  readonly overbookingLimitOverride?: number;
  readonly outOfOrderOverride?: number;
  readonly version?: number;
}): DailyInventoryRecord {
  const roomsOfType = params.rooms.filter(
    (r) =>
      r.tenantId === params.tenantId &&
      r.propertyId === params.propertyId &&
      r.roomTypeCode === params.roomType.code
  );

  const physicalCount = roomsOfType.length;
  const oooFromRooms = roomsOfType.filter((r) => r.status === "OOO" || r.status === "OOS").length;
  const outOfOrderCount = Math.min(
    physicalCount,
    Math.max(0, params.outOfOrderOverride ?? oooFromRooms)
  );
  const sellableCount = Math.max(0, physicalCount - outOfOrderCount);
  const overbookingLimit = Math.max(
    0,
    params.overbookingLimitOverride ?? params.roomType.defaultOverbookingLimit
  );

  const soldCount = params.activeReservations.filter(
    (res) =>
      res.tenantId === params.tenantId &&
      res.propertyId === params.propertyId &&
      res.roomTypeCode === params.roomType.code &&
      res.status !== "CANCELLED" &&
      res.status !== "NO_SHOW" &&
      compareBusinessDate(res.checkInDate, params.businessDate) <= 0 &&
      compareBusinessDate(params.businessDate, res.checkOutDate) < 0
  ).length;

  const availableToSell = sellableCount + overbookingLimit - soldCount;

  return {
    tenantId: params.tenantId,
    propertyId: params.propertyId,
    businessDate: params.businessDate,
    roomTypeCode: params.roomType.code,
    physicalCount,
    outOfOrderCount,
    sellableCount,
    soldCount,
    overbookingLimit,
    availableToSell,
    version: params.version ?? 1
  };
}

/**
 * İstenen oda adedi için envanter müsaitliğini kontrol eder.
 */
export function hasAvailableInventory(
  snapshot: DailyInventoryRecord,
  requestedRooms = 1
): boolean {
  if (requestedRooms <= 0 || !Number.isSafeInteger(requestedRooms)) {
    return false;
  }
  return snapshot.soldCount + requestedRooms <= snapshot.sellableCount + snapshot.overbookingLimit;
}

/**
 * İki rezervasyonun aynı fiziksel odaya çakışan tarihlerde atanıp atanmadığını denetler.
 * Check-out günü yeni giriş günüyle çakışmaz (yarı açık aralık [checkIn, checkOut)).
 */
export function hasRoomAssignmentOverlap(
  candidate: {
    readonly reservationId?: UUID;
    readonly assignedRoomId: UUID;
    readonly checkInDate: BusinessDate;
    readonly checkOutDate: BusinessDate;
  },
  existingReservations: readonly Reservation[]
): boolean {
  return existingReservations.some((res) => {
    if (candidate.reservationId && res.id === candidate.reservationId) return false;
    if (res.status === "CANCELLED" || res.status === "NO_SHOW") return false;
    if (res.assignedRoomId !== candidate.assignedRoomId) return false;
    return (
      compareBusinessDate(candidate.checkInDate, res.checkOutDate) < 0 &&
      compareBusinessDate(res.checkInDate, candidate.checkOutDate) < 0
    );
  });
}

/**
 * Fiziksel odanın istenen kat, bölge veya özellik filtrelerine uyup uymadığını kontrol eder.
 */
export function matchesRoomFilter(
  room: PmsPhysicalRoom,
  filter: {
    readonly roomTypeCode?: string;
    readonly floor?: number;
    readonly zone?: string;
    readonly requiredFeatures?: readonly string[];
  }
): boolean {
  if (filter.roomTypeCode && room.roomTypeCode !== filter.roomTypeCode) return false;
  if (filter.floor !== undefined && room.floor !== filter.floor) return false;
  if (filter.zone && room.zone !== filter.zone) return false;
  if (filter.requiredFeatures && filter.requiredFeatures.length > 0) {
    const featureSet = new Set(room.features);
    for (const req of filter.requiredFeatures) {
      if (!featureSet.has(req)) return false;
    }
  }
  return true;
}
