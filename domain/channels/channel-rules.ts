import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type {
  ChannelNetRevenueSummary,
  ChannelReservationRecord,
  ChannelRoomRateMapping,
  InboundReservationPayload,
  ReconciliationDiscrepancyType,
  ReconciliationSnapshotState,
  WebBookingNightlyRate,
  WebBookingQuote
} from "@/domain/channels/types";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export const KVKK_BOOKING_CONSENT_TR =
  "6698 sayılı KVKK kapsamında kimlik, iletişim ve konaklama bilgilerimin rezervasyon işlemlerinin yürütülmesi ve yasal bildirim yükümlülüklerinin yerine getirilmesi amacıyla işlenmesini kabul ediyorum.";

export const KVKK_BOOKING_CONSENT_EN =
  "Under Law No. 6698 (KVKK), I consent to the processing of my identity, contact, and stay details for reservation fulfillment and statutory reporting obligations.";

/**
 * İmza doğrulama için deterministik kanonik metin üretir.
 */
export function buildInboundCanonicalString(
  payload: Omit<InboundReservationPayload, "signature">
): string {
  return [
    payload.messageId,
    payload.channelCode,
    payload.externalReservationId,
    String(payload.sequenceNumber),
    payload.action,
    payload.eventTimestampUtc,
    payload.roomTypeCode,
    payload.ratePlanCode,
    payload.checkInDate,
    payload.checkOutDate,
    String(payload.totalAmountMinor),
    payload.currency
  ].join("|");
}

export function computeHmacSignature(
  payload: Omit<InboundReservationPayload, "signature">,
  secret: string
): string {
  const canonical = buildInboundCanonicalString(payload);
  return createHmac("sha256", secret).update(canonical, "utf8").digest("hex");
}

export function verifyHmacSignature(
  payload: InboundReservationPayload,
  secret: string
): boolean {
  if (!payload.signature || payload.signature.length === 0) {
    return false;
  }
  const { signature, ...rest } = payload;
  const expected = computeHmacSignature(rest, secret);
  const actualBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

export function computePayloadHash(
  payload: Omit<InboundReservationPayload, "signature">
): string {
  return createHash("sha256")
    .update(buildInboundCanonicalString(payload), "utf8")
    .digest("hex");
}

/**
 * Artan beklemeli tekrar (exponential backoff): baseDelayMs * 2^(attempt - 1)
 */
export function calculateExponentialBackoffMs(
  attemptCount: number,
  baseDelayMs = 1000,
  maxDelayMs = 60_000
): number {
  const safeAttempt = Math.max(1, Math.floor(attemptCount));
  const raw = baseDelayMs * Math.pow(2, safeAttempt - 1);
  return Math.min(raw, maxDelayMs);
}

export function computeNextRetryAt(
  nowUtc: Date,
  attemptCount: number,
  baseDelayMs = 1000,
  maxDelayMs = 60_000
): Date {
  const delayMs = calculateExponentialBackoffMs(attemptCount, baseDelayMs, maxDelayMs);
  return new Date(nowUtc.getTime() + delayMs);
}

export function validateMappingCompleteness(
  mappings: readonly ChannelRoomRateMapping[],
  requiredPairs: readonly { roomTypeCode: string; ratePlanCode: string }[]
): { readonly valid: boolean; readonly missingPairs: readonly string[] } {
  const activeSet = new Set(
    mappings
      .filter((m) => m.isActive)
      .map((m) => `${m.pmsRoomTypeCode}::${m.pmsRatePlanCode}`)
  );
  const missingPairs: string[] = [];
  for (const pair of requiredPairs) {
    const key = `${pair.roomTypeCode}::${pair.ratePlanCode}`;
    if (!activeSet.has(key)) {
      missingPairs.push(key);
    }
  }
  return {
    valid: missingPairs.length === 0,
    missingPairs
  };
}

export interface InboundOrderDecision {
  readonly decision: "APPLY" | "DUPLICATE_IGNORED" | "STALE_IGNORED";
  readonly reason: string;
}

/**
 * Mükerrer ve sıra dışı (out-of-order) mesaj değerlendirmesi.
 */
export function evaluateInboundMessageOrder(
  existing: ChannelReservationRecord | undefined,
  incoming: InboundReservationPayload
): InboundOrderDecision {
  if (!existing) {
    return {
      decision: "APPLY",
      reason: "Yeni dış rezervasyon kaydı"
    };
  }

  if (incoming.sequenceNumber < existing.lastSequenceNumber) {
    return {
      decision: "STALE_IGNORED",
      reason: `Sıra dışı mesaj yoksayıldı (gelen=${incoming.sequenceNumber}, mevcut=${existing.lastSequenceNumber})`
    };
  }

  if (incoming.sequenceNumber === existing.lastSequenceNumber) {
    return {
      decision: "DUPLICATE_IGNORED",
      reason: `Aynı sıra numaralı mükerrer mesaj yoksayıldı (seq=${incoming.sequenceNumber})`
    };
  }

  const incomingTs = Date.parse(incoming.eventTimestampUtc);
  const existingTs = Date.parse(existing.lastEventTimestampUtc);
  if (!Number.isNaN(incomingTs) && !Number.isNaN(existingTs) && incomingTs < existingTs) {
    return {
      decision: "STALE_IGNORED",
      reason: "Eski zaman damgalı sıra dışı mesaj yoksayıldı"
    };
  }

  return {
    decision: "APPLY",
    reason: "Güncel sıra numaralı mesaj uygulanacak"
  };
}

/**
 * Kanal bazında komisyon sonrası net gelir hesabı (kuruş tamsayı).
 */
export function calculateChannelNetRevenue(
  reservations: readonly ChannelReservationRecord[],
  channelConfigs: readonly { channelCode: ChannelNetRevenueSummary["channelCode"]; channelName: string; commissionBps: number }[],
  currency: CurrencyCode = "TRY"
): ChannelNetRevenueSummary[] {
  const activeReservations = reservations.filter((r) => r.status !== "CANCELLED");
  return channelConfigs.map((cfg) => {
    const channelRows = activeReservations.filter((r) => r.channelCode === cfg.channelCode);
    const grossRevenueMinor = channelRows.reduce((acc, r) => acc + r.totalAmountMinor, 0);
    const commissionMinor = channelRows.reduce((acc, r) => {
      if (r.commissionMinor > 0) return acc + r.commissionMinor;
      return acc + Math.round((r.totalAmountMinor * cfg.commissionBps) / 10_000);
    }, 0);
    return {
      channelCode: cfg.channelCode,
      channelName: cfg.channelName,
      reservationCount: channelRows.length,
      grossRevenueMinor,
      commissionMinor,
      netRevenueMinor: grossRevenueMinor - commissionMinor,
      commissionBps: cfg.commissionBps,
      currency
    };
  });
}

function addDaysToBusinessDate(dateStr: BusinessDate, days: number): BusinessDate {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
  return dt.toISOString().slice(0, 10) as BusinessDate;
}

/**
 * Web rezervasyon motoru gecelik fiyat ve vergi dökümü (float yasak).
 */
export function calculateWebBookingQuote(params: {
  readonly propertyId: UUID;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly checkInDate: BusinessDate;
  readonly checkOutDate: BusinessDate;
  readonly adults: number;
  readonly nightlyBaseRatesMinor: readonly number[];
  readonly taxRateBps: number;
  readonly currency: CurrencyCode;
}): WebBookingQuote {
  if (params.nightlyBaseRatesMinor.length === 0) {
    throw new Error("En az 1 gecelik fiyat gereklidir");
  }
  if (params.adults < 1 || !Number.isSafeInteger(params.adults)) {
    throw new Error("Yetişkin sayısı en az 1 olmalıdır");
  }

  const nightlyRates: WebBookingNightlyRate[] = params.nightlyBaseRatesMinor.map((base, idx) => {
    if (!Number.isSafeInteger(base) || base <= 0) {
      throw new Error("Gecelik baz fiyat pozitif tam sayı olmalıdır");
    }
    const taxMinor = Math.round((base * params.taxRateBps) / 10_000);
    return {
      businessDate: addDaysToBusinessDate(params.checkInDate, idx),
      baseRateMinor: base,
      taxMinor,
      totalMinor: base + taxMinor
    };
  });

  const subtotalMinor = nightlyRates.reduce((acc, n) => acc + n.baseRateMinor, 0);
  const taxMinor = nightlyRates.reduce((acc, n) => acc + n.taxMinor, 0);
  const totalMinor = subtotalMinor + taxMinor;

  return {
    propertyId: params.propertyId,
    roomTypeCode: params.roomTypeCode,
    ratePlanCode: params.ratePlanCode,
    checkInDate: params.checkInDate,
    checkOutDate: params.checkOutDate,
    nights: nightlyRates.length,
    adults: params.adults,
    nightlyRates,
    subtotalMinor,
    taxMinor,
    totalMinor,
    currency: params.currency,
    kvkkTextTr: KVKK_BOOKING_CONSENT_TR,
    kvkkTextEn: KVKK_BOOKING_CONSENT_EN
  };
}

/**
 * PMS ile kanal anlık görüntüsü arasındaki farkları tespit eder.
 */
export function comparePmsAndChannelSnapshot(
  pms: ReconciliationSnapshotState,
  channel: ReconciliationSnapshotState
): ReconciliationDiscrepancyType[] {
  const discrepancies: ReconciliationDiscrepancyType[] = [];
  if (pms.availableRooms !== channel.availableRooms) {
    discrepancies.push("INVENTORY_MISMATCH");
  }
  if (pms.rateMinor !== channel.rateMinor) {
    discrepancies.push("RATE_MISMATCH");
  }
  if (pms.stopSell !== channel.stopSell || pms.minLos !== channel.minLos) {
    discrepancies.push("RESTRICTION_MISMATCH");
  }
  return discrepancies;
}
