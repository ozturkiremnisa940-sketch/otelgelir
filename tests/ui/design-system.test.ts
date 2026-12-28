import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PHASE3_DEMO_DATA } from "@/data/seed";
import { createMoney } from "@/domain/shared/money";
import { parseBusinessDate } from "@/domain/shared/business-date";
import {
  formatBpsPercent,
  formatBusinessDate,
  formatCurrencyForLocale,
  formatDateTimeInTimeZone
} from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";

describe("Faz 3 — Tasarım Sistemi, i18n ve Biçimlendirme", () => {
  it("TR ve EN sözlükleri kabuk, komut paleti ve rol yerleşimlerini eksiksiz içerir", () => {
    const tr = getMessages("tr");
    const en = getMessages("en");

    expect(tr.shell.nav.uiKit).toBeTruthy();
    expect(en.shell.nav.uiKit).toBeTruthy();
    expect(tr.commandPalette.groups.reservation).toBeTruthy();
    expect(en.commandPalette.groups.reservation).toBeTruthy();
    expect(Object.keys(tr.roles)).toEqual([
      "FRONT_DESK",
      "POS_CASHIER",
      "ACCOUNTANT",
      "PROPERTY_MANAGER"
    ]);
    expect(Object.keys(en.roles)).toEqual([
      "FRONT_DESK",
      "POS_CASHIER",
      "ACCOUNTANT",
      "PROPERTY_MANAGER"
    ]);
  });

  it("minor unit para, iş günü ve saat dilimi biçimlendiricileri doğru çalışır", () => {
    const money = createMoney(425000, "TRY");
    const trFormatted = formatCurrencyForLocale(money, "tr");
    const enFormatted = formatCurrencyForLocale(money, "en");

    expect(trFormatted).toContain("4.250");
    expect(enFormatted).toContain("4,250");

    const bDate = parseBusinessDate(PHASE3_DEMO_DATA.activeBusinessDate);
    expect(formatBusinessDate(bDate, "tr")).toContain("2026");
    expect(formatDateTimeInTimeZone("2026-12-27T12:00:00Z", "Europe/Istanbul", "tr")).toContain(
      "15:00"
    );
    expect(formatBpsPercent(1000, "tr")).toContain("10");
  });

  it("PHASE3_DEMO_DATA kiracı/tesis izolasyonu ve tamsayı para kuralına uyar", () => {
    for (const res of PHASE3_DEMO_DATA.reservations) {
      expect(res.tenantId).toBeTruthy();
      expect(res.propertyId).toBeTruthy();
      expect(Number.isSafeInteger(res.balanceMinor)).toBe(true);
      expect(() => parseBusinessDate(res.checkInDate)).not.toThrow();
    }
    for (const item of PHASE3_DEMO_DATA.searchRecords) {
      expect(item.tenantId).toBeTruthy();
      expect(item.propertyId).toBeTruthy();
    }
  });

  it("tokens.css ve shell.css docs/TASARIM.md renklerini, koyu temayı ve WCAG 2.2 AA kurallarını içerir", () => {
    const tokensCss = readFileSync(path.resolve(process.cwd(), "ui/styles/tokens.css"), "utf8");
    const shellCss = readFileSync(path.resolve(process.cwd(), "ui/styles/shell.css"), "utf8");

    expect(tokensCss).toContain("#2563eb");
    expect(tokensCss).toContain("#f97316");
    expect(tokensCss).toContain("#ec4899");
    expect(tokensCss).toContain("#0b1026");
    expect(tokensCss).toContain("#f7f8fc");
    expect(tokensCss).toContain('[data-theme="dark"]');
    expect(tokensCss).toContain("prefers-reduced-motion: reduce");
    expect(tokensCss).toContain("44px");

    expect(shellCss).toContain("max-width: 1024px");
    expect(shellCss).toContain("max-width: 640px");
    expect(shellCss).toContain("overflow-x: hidden");
  });
});
