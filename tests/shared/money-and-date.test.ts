import { describe, expect, it } from "vitest";
import {
  addMoney,
  createMoney,
  multiplyMoneyBps,
  subtractMoney
} from "@/domain/shared/money";
import {
  addDaysToBusinessDate,
  parseBusinessDate,
  resolveBusinessDateFromUtc
} from "@/domain/shared/business-date";

describe("Money (minor unit)", () => {
  it("toplama ve çıkarma işlemlerini float kullanmadan yapar", () => {
    const a = createMoney(12550, "TRY");
    const b = createMoney(2450, "TRY");
    expect(addMoney(a, b)).toEqual({ amountMinor: 15000, currency: "TRY" });
    expect(subtractMoney(a, b)).toEqual({ amountMinor: 10100, currency: "TRY" });
  });

  it("farklı para birimlerinde hata fırlatır", () => {
    expect(() => addMoney(createMoney(100, "TRY"), createMoney(100, "EUR"))).toThrow();
  });

  it("baz puan çarpımında yuvarlama modlarını uygular", () => {
    const base = createMoney(105, "TRY"); // 1.05 TRY -> %10 = 10.5 kuruş
    expect(multiplyMoneyBps(base, 1000, "HALF_UP").amountMinor).toBe(11);
    expect(multiplyMoneyBps(base, 1000, "HALF_EVEN").amountMinor).toBe(10);
    expect(multiplyMoneyBps(base, 1000, "FLOOR").amountMinor).toBe(10);
    expect(multiplyMoneyBps(base, 1000, "CEIL").amountMinor).toBe(11);
  });
});

describe("BusinessDate", () => {
  it("geçerli iş gününü doğrular ve gün ekler", () => {
    const d = parseBusinessDate("2026-02-28");
    expect(addDaysToBusinessDate(d, 1)).toBe("2026-03-01");
  });

  it("kapanış saatinden önceki UTC zamanını bir önceki iş gününe yazar", () => {
    // 2026-05-10 00:30 UTC -> Europe/Istanbul (UTC+3) 03:30 -> kapanış 04:00 olduğu için 2026-05-09
    const utc = new Date("2026-05-10T00:30:00Z");
    expect(resolveBusinessDateFromUtc(utc, "Europe/Istanbul", 4)).toBe("2026-05-09");
  });
});
