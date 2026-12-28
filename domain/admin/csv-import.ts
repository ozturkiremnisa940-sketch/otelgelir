import type { CsvImportKind, CsvImportPreview, CsvImportRowResult } from "./types";

const REQUIRED_HEADERS: Record<CsvImportKind, readonly string[]> = {
  ROOM: ["roomNumber", "roomTypeCode", "floor"],
  PRODUCT: ["sku", "name", "category", "unitPriceMinor"],
  ACCOUNT: ["accountCode", "name", "taxNumber", "creditLimitMinor"]
};

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === "," || ch === ";") && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function previewCsvImport(kind: CsvImportKind, csvText: string): CsvImportPreview {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { kind, totalRows: 0, validCount: 0, errorCount: 0, rows: [] };
  }

  const headers = splitCsvLine(lines[0]!);
  const missingHeaders = REQUIRED_HEADERS[kind].filter((h) => !headers.includes(h));
  if (missingHeaders.length > 0) {
    return {
      kind,
      totalRows: 1,
      validCount: 0,
      errorCount: 1,
      rows: [
        {
          rowNumber: 1,
          raw: { header: lines[0]! },
          parsed: null,
          errors: [`Eksik zorunlu başlık(lar): ${missingHeaders.join(", ")}`],
          isValid: false
        }
      ]
    };
  }

  const seenKeys = new Set<string>();
  const rows: CsvImportRowResult[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = splitCsvLine(lines[i]!);
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = values[idx] ?? "";
    });

    const errors: string[] = [];
    let parsed: Record<string, unknown> | null = null;

    if (kind === "ROOM") {
      const roomNumber = raw.roomNumber ?? "";
      const roomTypeCode = raw.roomTypeCode ?? "";
      const floorNum = Number(raw.floor);

      if (!roomNumber) errors.push("Oda numarası zorunludur.");
      if (!roomTypeCode) errors.push("Oda tipi kodu zorunludur.");
      if (!Number.isInteger(floorNum) || floorNum < 0)
        errors.push("Kat bilgisi 0 veya pozitif tamsayı olmalıdır.");
      if (roomNumber && seenKeys.has(roomNumber))
        errors.push(`Tekrar eden oda numarası: ${roomNumber}`);
      if (roomNumber) seenKeys.add(roomNumber);

      if (errors.length === 0) {
        parsed = { roomNumber, roomTypeCode, floor: floorNum, status: raw.status || "CLEAN" };
      }
    } else if (kind === "PRODUCT") {
      const sku = raw.sku ?? "";
      const name = raw.name ?? "";
      const category = raw.category ?? "";
      const priceMinor = Number(raw.unitPriceMinor);

      if (!sku) errors.push("SKU zorunludur.");
      if (!name) errors.push("Ürün adı zorunludur.");
      if (!category) errors.push("Kategori zorunludur.");
      if (!Number.isInteger(priceMinor) || priceMinor < 0) {
        errors.push("Birim fiyat (kuruş) negatif olmayan tamsayı olmalıdır.");
      }
      if (sku && seenKeys.has(sku)) errors.push(`Tekrar eden SKU: ${sku}`);
      if (sku) seenKeys.add(sku);

      if (errors.length === 0) {
        parsed = { sku, name, category, unitPriceMinor: priceMinor };
      }
    } else if (kind === "ACCOUNT") {
      const accountCode = raw.accountCode ?? "";
      const name = raw.name ?? "";
      const taxNumber = raw.taxNumber ?? "";
      const creditLimitMinor = Number(raw.creditLimitMinor || "0");

      if (!accountCode) errors.push("Cari kodu zorunludur.");
      if (!name) errors.push("Cari ünvanı zorunludur.");
      if (!taxNumber || taxNumber.length < 10)
        errors.push("Vergi/TC kimlik numarası en az 10 hane olmalıdır.");
      if (!Number.isInteger(creditLimitMinor) || creditLimitMinor < 0) {
        errors.push("Kredi limiti (kuruş) negatif olmayan tamsayı olmalıdır.");
      }
      if (accountCode && seenKeys.has(accountCode))
        errors.push(`Tekrar eden cari kodu: ${accountCode}`);
      if (accountCode) seenKeys.add(accountCode);

      if (errors.length === 0) {
        parsed = { accountCode, name, taxNumber, creditLimitMinor };
      }
    }

    rows.push({
      rowNumber: i + 1,
      raw,
      parsed,
      errors,
      isValid: errors.length === 0
    });
  }

  const validCount = rows.filter((r) => r.isValid).length;
  return {
    kind,
    totalRows: rows.length,
    validCount,
    errorCount: rows.length - validCount,
    rows
  };
}
