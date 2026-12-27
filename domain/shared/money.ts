/**
 * Para birimi kodları (ISO 4217).
 */
export type CurrencyCode = "TRY" | "EUR" | "USD" | "GBP";

/**
 * Kuruluş kuralı gereği para her zaman minor unit (kuruş/cent) tamsayı + para birimi olarak tutulur.
 * Float aritmetiği yasaktır.
 */
export interface Money {
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
}

export type RoundingMode = "HALF_UP" | "HALF_EVEN" | "FLOOR" | "CEIL";

export function createMoney(amountMinor: number, currency: CurrencyCode): Money {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error(`Para tutarı güvenli tamsayı (minor unit) olmalıdır: ${amountMinor}`);
  }
  return { amountMinor, currency };
}

export function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new Error(`Para birimi uyuşmazlığı: ${a.currency} != ${b.currency}`);
  }
}

export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return createMoney(a.amountMinor + b.amountMinor, a.currency);
}

export function subtractMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return createMoney(a.amountMinor - b.amountMinor, a.currency);
}

/**
 * Tamsayı bazlı oran/yüzde çarpımı (ör. vergi veya indirim hesaplama).
 * basisPoints: 10000 = %100, 1000 = %10, 800 = %8.
 */
export function multiplyMoneyBps(
  money: Money,
  basisPoints: number,
  rounding: RoundingMode = "HALF_UP"
): Money {
  if (!Number.isSafeInteger(basisPoints)) {
    throw new Error(`Baz puan güvenli tamsayı olmalıdır: ${basisPoints}`);
  }
  const numerator = money.amountMinor * basisPoints;
  const divisor = 10_000;
  const quotient = Math.trunc(numerator / divisor);
  const remainder = Math.abs(numerator % divisor);
  const sign = numerator < 0 ? -1 : 1;

  if (remainder === 0) {
    return createMoney(quotient, money.currency);
  }

  switch (rounding) {
    case "FLOOR":
      return createMoney(Math.floor(numerator / divisor), money.currency);
    case "CEIL":
      return createMoney(Math.ceil(numerator / divisor), money.currency);
    case "HALF_EVEN": {
      const half = divisor / 2;
      if (remainder > half) return createMoney(quotient + sign, money.currency);
      if (remainder < half) return createMoney(quotient, money.currency);
      return createMoney(quotient % 2 === 0 ? quotient : quotient + sign, money.currency);
    }
    case "HALF_UP":
    default: {
      const half = divisor / 2;
      return createMoney(remainder >= half ? quotient + sign : quotient, money.currency);
    }
  }
}

export function formatMoney(money: Money, locale = "tr-TR"): string {
  const major = money.amountMinor / 100;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: money.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(major);
}
