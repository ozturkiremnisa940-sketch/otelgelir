import type { UUID } from "@/domain/shared/types";
import type { PropertyWizardConfig } from "./types";

export function validatePropertyWizardConfig(config: PropertyWizardConfig): string[] {
  const errors: string[] = [];

  if (!config.propertyCode.trim()) errors.push("Tesis kodu zorunludur.");
  if (!config.propertyName.trim()) errors.push("Tesis adı zorunludur.");
  if (config.roomTypes.length === 0) errors.push("En az 1 oda tipi tanımlanmalıdır.");
  if (config.rooms.length === 0) errors.push("En az 1 oda tanımlanmalıdır.");
  if (config.departments.length === 0) errors.push("En az 1 departman tanımlanmalıdır.");
  if (config.taxes.length === 0) errors.push("En az 1 vergi oranı tanımlanmalıdır.");

  const roomTypeCodes = new Set(config.roomTypes.map((rt) => rt.code));
  for (const room of config.rooms) {
    if (!roomTypeCodes.has(room.roomTypeCode)) {
      errors.push(`Oda ${room.roomNumber} için tanımsız oda tipi: ${room.roomTypeCode}`);
    }
  }

  for (const tax of config.taxes) {
    if (!Number.isInteger(tax.rateBps) || tax.rateBps < 0 || tax.rateBps > 10_000) {
      errors.push(`Vergi oranı (${tax.code}) 0 ile 10000 baz puan arasında olmalıdır.`);
    }
  }

  return errors;
}

/**
 * Mevcut bir tesisin oda tipleri, departmanları, vergileri ve politikalarını
 * yeni bir tesise kopyalar (oda numaraları çakışmaması için opsiyonel olarak kopyalanır).
 */
export function clonePropertyTemplate(
  source: PropertyWizardConfig,
  target: {
    readonly propertyId: UUID;
    readonly propertyCode: string;
    readonly propertyName: string;
    readonly includeRooms?: boolean;
  }
): PropertyWizardConfig {
  return {
    tenantId: source.tenantId,
    propertyId: target.propertyId,
    propertyCode: target.propertyCode.trim().toUpperCase(),
    propertyName: target.propertyName.trim(),
    roomTypes: source.roomTypes.map((rt) => ({ ...rt })),
    rooms: target.includeRooms ? source.rooms.map((r) => ({ ...r })) : [],
    departments: source.departments.map((d) => ({ ...d })),
    taxes: source.taxes.map((t) => ({ ...t })),
    policies: { ...source.policies }
  };
}
