import { compareBusinessDate, type BusinessDate } from "@/domain/shared/business-date";
import type { FolioBalanceSummary, NightAuditStep, Reservation } from "@/domain/pms/types";
import type { UUID } from "@/domain/shared/types";

export const NIGHT_AUDIT_STEPS: readonly NightAuditStep[] = [
  "CHECK_OPEN_ITEMS",
  "POST_ROOM_CHARGES",
  "PROCESS_NO_SHOWS",
  "CLOSE_BUSINESS_DATE"
];

export interface NightAuditBlocker {
  readonly code: "UNRESOLVED_DEPARTURE" | "OPEN_FOLIO_ITEM";
  readonly reservationId: UUID;
  readonly confirmationCode: string;
  readonly message: string;
}

/**
 * Gece denetimi için deterministik idempotency anahtarı üretir.
 * Aynı iş günü için iki kez çalışsa da çift tahakkuk veya çift no-show oluşmaz.
 */
export function buildNightAuditPostingKey(params: {
  readonly propertyId: UUID;
  readonly businessDate: BusinessDate;
  readonly type: "ROOM_CHARGE" | "NO_SHOW_PENALTY";
  readonly reservationId: UUID;
}): string {
  return `night-audit:${params.propertyId}:${params.businessDate}:${params.type}:${params.reservationId}`;
}

/**
 * İş günü kapatılmadan önce açık işlemleri kontrol eder:
 * - Çıkış tarihi bugüne eşit veya geçmiş olup hâlâ CHECKED_IN olan odalar
 * - Açık/onaylanmamış folio kalemleri
 */
export function findNightAuditBlockers(params: {
  readonly businessDate: BusinessDate;
  readonly reservations: readonly Reservation[];
  readonly foliosByReservationId: ReadonlyMap<UUID, FolioBalanceSummary>;
}): readonly NightAuditBlocker[] {
  const blockers: NightAuditBlocker[] = [];

  for (const res of params.reservations) {
    if (
      res.status === "CHECKED_IN" &&
      compareBusinessDate(res.checkOutDate, params.businessDate) <= 0
    ) {
      blockers.push({
        code: "UNRESOLVED_DEPARTURE",
        reservationId: res.id,
        confirmationCode: res.confirmationCode,
        message: `${res.confirmationCode} çıkış tarihi (${res.checkOutDate}) gelmiş ancak hâlâ içeride.`
      });
    }

    const folio = params.foliosByReservationId.get(res.id);
    if (folio?.hasOpenItems) {
      blockers.push({
        code: "OPEN_FOLIO_ITEM",
        reservationId: res.id,
        confirmationCode: res.confirmationCode,
        message: `${res.confirmationCode} foliosunda açık/tamamlanmamış işlem bulunuyor.`
      });
    }
  }

  return blockers;
}
