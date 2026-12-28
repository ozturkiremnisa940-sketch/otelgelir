import { createMoney, multiplyMoneyBps, type CurrencyCode } from "@/domain/shared/money";
import type {
  CheckInIdentityInfo,
  FolioBalanceSummary,
  GuestProfile,
  IdDocumentType,
  PmsPhysicalRoom,
  Reservation
} from "@/domain/pms/types";

/**
 * Kimlik / pasaport numarasını log ve ekran için maskeler (son 4 hane görünür).
 */
export function maskDocumentNumber(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (cleaned.length <= 4) {
    return "****";
  }
  return `${"*".repeat(cleaned.length - 4)}${cleaned.slice(-4)}`;
}

/**
 * Odanın check-in için fiziksel olarak hazır olup olmadığını doğrular.
 */
export function assertRoomReadyForCheckIn(room: PmsPhysicalRoom): void {
  if (room.status === "OOO" || room.status === "OOS") {
    throw new Error(
      `Oda ${room.roomNumber} bakımda veya kapalı (${room.status}); check-in yapılamaz.`
    );
  }
  if (room.status === "DIRTY") {
    throw new Error(`Oda ${room.roomNumber} kirli (DIRTY); önce housekeeping temizliği gerekir.`);
  }
}

/**
 * Erken giriş veya geç çıkış ücretini baz gecelik fiyat ve tesis bps oranına göre kuruş olarak hesaplar.
 */
export function computeEarlyOrLateFeeMinor(
  baseRateMinor: number,
  feeBps: number,
  currency: CurrencyCode
): number {
  if (!Number.isSafeInteger(feeBps) || feeBps < 0) {
    throw new Error(`Geçersiz bps ücreti: ${feeBps}`);
  }
  if (feeBps === 0) return 0;
  return multiplyMoneyBps(createMoney(baseRateMinor, currency), feeBps, "HALF_UP").amountMinor;
}

/**
 * Check-out öncesi folio bakiyesini kontrol eder.
 * Bakiye sıfır değilse ve yetkili override yoksa çıkış engellenir.
 */
export function assertCanCheckOutWithBalance(
  folio: FolioBalanceSummary,
  allowUnsettledBalance: boolean
): void {
  if (folio.balanceMinor > 0 && !allowUnsettledBalance) {
    throw new Error(
      `Check-out engellendi: Folioda ${folio.balanceMinor} ${folio.currency} (minor unit) açık bakiye var.`
    );
  }
}

/**
 * Kimlik Bildirme Sistemi (KBS) gönderim verisini hazırlar.
 * Hassas kimlik verisi maskeli tutulur; loglara ham TCKN/pasaport yazılmaz.
 */
export function buildKbsPayload(params: {
  readonly propertyCode: string;
  readonly reservation: Reservation;
  readonly guest: GuestProfile;
  readonly roomNumber: string;
  readonly submissionType: "CHECK_IN" | "CHECK_OUT" | "ROOM_MOVE";
  readonly identity: CheckInIdentityInfo;
}): {
  readonly propertyCode: string;
  readonly confirmationCode: string;
  readonly roomNumber: string;
  readonly submissionType: "CHECK_IN" | "CHECK_OUT" | "ROOM_MOVE";
  readonly guestFullName: string;
  readonly nationality: string;
  readonly idType: IdDocumentType;
  readonly idNumberMasked: string;
  readonly checkInDate: string;
  readonly checkOutDate: string;
} {
  if (!params.identity.idNumberMasked || params.identity.idNumberMasked.trim().length < 4) {
    throw new Error("KBS bildirimi için geçerli kimlik bilgisi zorunludur.");
  }
  return {
    propertyCode: params.propertyCode,
    confirmationCode: params.reservation.confirmationCode,
    roomNumber: params.roomNumber,
    submissionType: params.submissionType,
    guestFullName: params.guest.fullName,
    nationality: params.identity.nationality,
    idType: params.identity.idType,
    idNumberMasked: maskDocumentNumber(params.identity.idNumberMasked),
    checkInDate: params.reservation.checkInDate,
    checkOutDate: params.reservation.checkOutDate
  };
}
