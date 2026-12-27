import { formatMoney, type CurrencyCode, type Money } from "@/domain/shared/money";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { Locale } from "@/ui/i18n/messages";

const INTL_LOCALE_MAP: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-US"
};

/**
 * Minor unit (kuruş/cent) para tutarını seçili dil ve para birimine göre biçimlendirir.
 */
export function formatCurrencyForLocale(money: Money, locale: Locale = "tr"): string {
  return formatMoney(money, INTL_LOCALE_MAP[locale]);
}

/**
 * Kısa para birimi gösterimi (örn. KDV/KPI kartları).
 */
export function formatCompactCurrency(
  amountMinor: number,
  currency: CurrencyCode,
  locale: Locale = "tr"
): string {
  return new Intl.NumberFormat(INTL_LOCALE_MAP[locale], {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1
  }).format(amountMinor / 100);
}

/**
 * Otel iş gününü (YYYY-MM-DD) yerel tarih biçimine çevirir.
 */
export function formatBusinessDate(businessDate: BusinessDate, locale: Locale = "tr"): string {
  const [y, m, d] = businessDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  return new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale], {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(utc);
}

/**
 * UTC zaman damgasını tesisin saat diliminde gösterir.
 */
export function formatDateTimeInTimeZone(
  date: Date | string,
  timeZone: string,
  locale: Locale = "tr"
): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale], {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(parsed);
}

/**
 * Yüzde değerini (basis points: 1000 -> %10,0) biçimlendirir.
 */
export function formatBpsPercent(bps: number, locale: Locale = "tr"): string {
  return new Intl.NumberFormat(INTL_LOCALE_MAP[locale], {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(bps / 10_000);
}

export const formatBps = formatBpsPercent;

export function formatMoneyMinor(
  amountMinor: number,
  currency: CurrencyCode = "TRY",
  locale: Locale = "tr"
): string {
  return formatCurrencyForLocale({ amountMinor, currency }, locale);
}

export { formatMoney };
