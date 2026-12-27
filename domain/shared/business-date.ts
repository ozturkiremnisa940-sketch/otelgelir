/**
 * Otel iş günü (Business Date) YYYY-MM-DD formatında ISO takvim tarihidir.
 * Gerçek UTC zaman damgasından bağımsızdır; gece denetimi (night audit) ile ilerler.
 */
export type BusinessDate = `${number}-${number}-${number}`;

const BUSINESS_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parseBusinessDate(value: string): BusinessDate {
  if (!BUSINESS_DATE_REGEX.test(value)) {
    throw new Error(`Geçersiz iş günü formatı (YYYY-MM-DD beklenir): ${value}`);
  }
  const [yStr, mStr, dStr] = value.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new Error(`Geçersiz takvim tarihi: ${value}`);
  }
  return value as BusinessDate;
}

export function addDaysToBusinessDate(date: BusinessDate, days: number): BusinessDate {
  if (!Number.isSafeInteger(days)) {
    throw new Error(`Gün farkı tamsayı olmalıdır: ${days}`);
  }
  const [yStr, mStr, dStr] = date.split("-");
  const utc = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + days));
  const y = String(utc.getUTCFullYear()).padStart(4, "0");
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}` as BusinessDate;
}

export function compareBusinessDate(a: BusinessDate, b: BusinessDate): -1 | 0 | 1 {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function diffBusinessDays(from: BusinessDate, to: BusinessDate): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const fromUtc = Date.UTC(fy!, fm! - 1, fd!);
  const toUtc = Date.UTC(ty!, tm! - 1, td!);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

/**
 * Verilen UTC anını tesisin saat dilimine ve iş günü kapanış saatine göre iş gününe çevirir.
 * Örn: kapanış saati 04:00 ise 02:30'daki işlem bir önceki günün iş gününe yazılır.
 */
export function resolveBusinessDateFromUtc(
  utcDate: Date,
  timeZone: string,
  businessDayCutoffHour = 4
): BusinessDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false
  }).formatToParts(utcDate);

  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = Number(get("hour")) % 24;

  const calendarDate = parseBusinessDate(`${year}-${month}-${day}`);
  if (hour < businessDayCutoffHour) {
    return addDaysToBusinessDate(calendarDate, -1);
  }
  return calendarDate;
}
