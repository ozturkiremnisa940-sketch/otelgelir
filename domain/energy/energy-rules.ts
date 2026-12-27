import type { BusinessDate } from "@/domain/shared/business-date";
import type { UUID } from "@/domain/shared/types";
import type {
  BaselineEvaluation,
  BaselineModel,
  BaselineObservation,
  EnergyMeter,
  EnergyMeterTreeNode,
  EnergyUtilityType,
  MeterQualityFlag,
  MeterReading,
  SubmeterReconciliationResult
} from "@/domain/energy/types";

/**
 * Sayaç ve alt sayaç hiyerarşisini doğrular ve ağaç olarak döner.
 * Döngüsel ebeveyn veya farklı tesis/tür bağlantısını engeller.
 */
export function buildMeterTree(meters: readonly EnergyMeter[]): readonly EnergyMeterTreeNode[] {
  const byId = new Map<UUID, EnergyMeter>();
  for (const m of meters) {
    byId.set(m.id, m);
  }

  for (const m of meters) {
    if (!m.parentMeterId) continue;
    const parent = byId.get(m.parentMeterId);
    if (!parent) {
      throw new Error(`Üst sayaç bulunamadı: ${m.parentMeterId}`);
    }
    if (parent.tenantId !== m.tenantId || parent.propertyId !== m.propertyId) {
      throw new Error("Alt sayaç farklı kiracı veya tesisteki üst sayaca bağlanamaz");
    }
    if (parent.utilityType !== m.utilityType) {
      throw new Error("Alt sayaç farklı enerji türündeki üst sayaca bağlanamaz");
    }
    // Döngü kontrolü
    const visited = new Set<UUID>([m.id]);
    let cursor: EnergyMeter | undefined = parent;
    while (cursor) {
      if (visited.has(cursor.id)) {
        throw new Error(`Sayaç ağacında döngü tespit edildi: ${m.code}`);
      }
      visited.add(cursor.id);
      cursor = cursor.parentMeterId ? byId.get(cursor.parentMeterId) : undefined;
    }
  }

  const buildNode = (meter: EnergyMeter): EnergyMeterTreeNode => {
    const children = meters
      .filter((c) => c.parentMeterId === meter.id)
      .sort((a, b) => a.code.localeCompare(b.code))
      .map(buildNode);
    return { meter, children };
  };

  return meters
    .filter((m) => m.parentMeterId === null)
    .sort((a, b) => a.code.localeCompare(b.code))
    .map(buildNode);
}

/**
 * Sayaç tüketimini çarpan, sıfırlanma (reset) ve devir (rollover) kurallarıyla hesaplar.
 */
export function calculateMeterConsumption(input: {
  readonly rawIndex: number;
  readonly previousIndex: number | null;
  readonly multiplier: number;
  readonly rolloverMaxValue: number | null;
  readonly isReset?: boolean;
}): {
  readonly consumptionUnits: number;
  readonly qualityFlag: MeterQualityFlag;
} {
  if (input.rawIndex < 0) {
    throw new Error("Sayaç endeksi negatif olamaz");
  }
  if (input.multiplier <= 0 || !Number.isFinite(input.multiplier)) {
    throw new Error("Sayaç çarpanı pozitif olmalıdır");
  }

  if (input.previousIndex === null) {
    const consumption = Math.round(input.rawIndex * input.multiplier);
    return {
      consumptionUnits: consumption,
      qualityFlag: input.multiplier !== 1 ? "MULTIPLIER_APPLIED" : "OK"
    };
  }

  let delta: number;
  let qualityFlag: MeterQualityFlag = input.multiplier !== 1 ? "MULTIPLIER_APPLIED" : "OK";

  if (input.rawIndex < input.previousIndex || input.isReset) {
    qualityFlag = "METER_RESET";
    if (input.rolloverMaxValue !== null && input.rolloverMaxValue >= input.previousIndex) {
      delta = input.rolloverMaxValue - input.previousIndex + input.rawIndex;
    } else {
      delta = input.rawIndex;
    }
  } else {
    delta = input.rawIndex - input.previousIndex;
  }

  return {
    consumptionUnits: Math.max(0, Math.round(delta * input.multiplier)),
    qualityFlag
  };
}

/**
 * Eksik günler için komşu okumaların ortalamasını kullanarak boşluk doldurur.
 */
export function interpolateMissingReadings(
  readings: readonly MeterReading[],
  targetDates: readonly BusinessDate[]
): readonly MeterReading[] {
  const byDate = new Map<BusinessDate, MeterReading>();
  for (const r of readings) {
    byDate.set(r.businessDate, r);
  }

  const sortedExisting = [...readings].sort((a, b) =>
    a.businessDate.localeCompare(b.businessDate)
  );
  if (sortedExisting.length === 0) return [];

  const result: MeterReading[] = [];
  for (const date of targetDates) {
    const existing = byDate.get(date);
    if (existing) {
      result.push(existing);
      continue;
    }

    let prev: MeterReading | undefined;
    let next: MeterReading | undefined;
    for (const r of sortedExisting) {
      if (r.businessDate < date) prev = r;
      if (r.businessDate > date && !next) next = r;
    }

    const avgConsumption =
      prev && next
        ? Math.round((prev.consumptionUnits + next.consumptionUnits) / 2)
        : (prev?.consumptionUnits ?? next?.consumptionUnits ?? 0);

    const template = prev ?? next!;
    result.push({
      id: `interpolated-${template.meterId}-${date}`,
      tenantId: template.tenantId,
      propertyId: template.propertyId,
      meterId: template.meterId,
      businessDate: date,
      readingTimestampUtc: new Date(`${date}T23:59:00Z`),
      rawIndex: prev ? prev.rawIndex + avgConsumption : 0,
      previousIndex: prev ? prev.rawIndex : null,
      consumptionUnits: avgConsumption,
      source: template.source,
      qualityFlag: "ESTIMATED_GAP",
      isInterpolated: true,
      note: "Eksik veri doğrusal enterpolasyonla tahmin edildi",
      createdByUserId: null
    });
  }

  return result;
}

export interface ParsedEnergyCsvRow {
  readonly rowNumber: number;
  readonly meterCode: string;
  readonly businessDate: BusinessDate;
  readonly rawIndex: number;
  readonly note: string | null;
}

export interface EnergyCsvParseResult {
  readonly validRows: readonly ParsedEnergyCsvRow[];
  readonly errors: readonly { readonly rowNumber: number; readonly message: string }[];
}

/**
 * Sayaç okumaları CSV içeriğini ayrıştırır (meterCode,businessDate,rawIndex,note).
 */
export function parseEnergyCsv(csvText: string): EnergyCsvParseResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { validRows: [], errors: [{ rowNumber: 1, message: "CSV içeriği boş" }] };
  }

  const validRows: ParsedEnergyCsvRow[] = [];
  const errors: { rowNumber: number; message: string }[] = [];

  const startIdx = lines[0]!.toLowerCase().startsWith("metercode") ? 1 : 0;

  for (let i = startIdx; i < lines.length; i++) {
    const rowNumber = i + 1;
    const cols = lines[i]!.split(",").map((c) => c.trim());
    if (cols.length < 3) {
      errors.push({ rowNumber, message: "En az 3 sütun gerekli: meterCode,businessDate,rawIndex" });
      continue;
    }
    const meterCode = cols[0] ?? "";
    const businessDate = cols[1] ?? "";
    const rawIndex = Number(cols[2]);
    const note = cols[3] && cols[3].length > 0 ? cols[3] : null;

    if (!meterCode) {
      errors.push({ rowNumber, message: "Sayaç kodu boş olamaz" });
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate)) {
      errors.push({ rowNumber, message: `Geçersiz tarih formatı: ${businessDate}` });
      continue;
    }
    if (!Number.isFinite(rawIndex) || rawIndex < 0) {
      errors.push({ rowNumber, message: `Geçersiz endeks değeri: ${cols[2]}` });
      continue;
    }

    validRows.push({
      rowNumber,
      meterCode,
      businessDate: businessDate as BusinessDate,
      rawIndex,
      note
    });
  }

  return { validRows, errors };
}

function solveLinearSystem4x4(A: number[][], b: number[]): number[] {
  const n = 4;
  const M = A.map((row, idx) => [...row, b[idx]!]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r]![col]!) > Math.abs(M[pivotRow]![col]!)) {
        pivotRow = r;
      }
    }
    [M[col], M[pivotRow]] = [M[pivotRow]!, M[col]!];

    const pivot = M[col]![col]!;
    if (Math.abs(pivot) < 1e-9) continue;

    for (let j = col; j <= n; j++) {
      M[col]![j] = M[col]![j]! / pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r]![col]!;
      for (let j = col; j <= n; j++) {
        M[r]![j] = M[r]![j]! - factor * M[col]![j]!;
      }
    }
  }

  return M.map((row) => row[n]!);
}

/**
 * Açıklanabilir çoklu doğrusal regresyon baz çizgisi modeli kurar:
 * expected = intercept + slopeOccupancy * occupiedRooms + slopeDegreeDays * degreeDays + slopeOperatingHours * operatingHours
 */
export function fitExplainableBaseline(input: {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly meterId: UUID;
  readonly utilityType: EnergyUtilityType;
  readonly observations: readonly BaselineObservation[];
  readonly zThreshold?: number;
  readonly trainedAt?: Date;
}): BaselineModel {
  const { observations } = input;
  if (observations.length < 3) {
    throw new Error("Baz çizgi regresyonu için en az 3 günlük gözlem gereklidir");
  }

  const X: number[][] = [];
  const y: number[] = [];
  for (const obs of observations) {
    X.push([1, obs.occupiedRooms, obs.degreeDays, obs.operatingHours]);
    y.push(obs.actualUnits);
  }

  const XtX: number[][] = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const Xty: number[] = [0, 0, 0, 0];

  for (let i = 0; i < X.length; i++) {
    const xi = X[i]!;
    const yi = y[i]!;
    for (let r = 0; r < 4; r++) {
      Xty[r] = Xty[r]! + xi[r]! * yi;
      for (let c = 0; c < 4; c++) {
        XtX[r]![c] = XtX[r]![c]! + xi[r]! * xi[c]!;
      }
    }
  }

  // Sayısal kararlılık için küçük ridge düzenlileştirmesi
  for (let d = 1; d < 4; d++) {
    XtX[d]![d] = XtX[d]![d]! + 1e-4;
  }

  const beta = solveLinearSystem4x4(XtX, Xty);
  const intercept = beta[0] ?? 0;
  const slopeOccupancy = Math.max(0, beta[1] ?? 0);
  const slopeDegreeDays = Math.max(0, beta[2] ?? 0);
  const slopeOperatingHours = Math.max(0, beta[3] ?? 0);

  const meanY = y.reduce((s, v) => s + v, 0) / y.length;
  let ssRes = 0;
  let ssTot = 0;
  for (const obs of observations) {
    const pred =
      intercept +
      slopeOccupancy * obs.occupiedRooms +
      slopeDegreeDays * obs.degreeDays +
      slopeOperatingHours * obs.operatingHours;
    const err = obs.actualUnits - pred;
    ssRes += err * err;
    ssTot += (obs.actualUnits - meanY) * (obs.actualUnits - meanY);
  }

  const dof = Math.max(1, observations.length - 4);
  const rawStdDev = Math.sqrt(ssRes / dof);
  // Sıfır varyanslı sentetik veride ufak sapmalara yanlış alarm üretmemek için taban bant (%8 veya en az 2 birim)
  const residualStdDev = Math.max(rawStdDev, meanY * 0.08, 2);
  const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 1;

  return {
    id: input.id,
    tenantId: input.tenantId,
    propertyId: input.propertyId,
    meterId: input.meterId,
    utilityType: input.utilityType,
    intercept: Number(intercept.toFixed(4)),
    slopeOccupancy: Number(slopeOccupancy.toFixed(4)),
    slopeDegreeDays: Number(slopeDegreeDays.toFixed(4)),
    slopeOperatingHours: Number(slopeOperatingHours.toFixed(4)),
    residualStdDev: Number(residualStdDev.toFixed(4)),
    rSquared: Number(rSquared.toFixed(4)),
    sampleCount: observations.length,
    zThreshold: input.zThreshold ?? 2.0,
    trainedAt: input.trainedAt ?? new Date()
  };
}

/**
 * Tek bir günü baz çizgi ve güven aralığına göre değerlendirir.
 * Doluluk, hava (derece-gün) ve işletme saati yüksekse beklenen tüketim de artar; yanlış alarm üretmez.
 */
export function evaluateBaselineAnomaly(
  model: BaselineModel,
  observation: BaselineObservation
): BaselineEvaluation {
  const baseLoad = model.intercept;
  const occContribution = model.slopeOccupancy * observation.occupiedRooms;
  const weatherContribution = model.slopeDegreeDays * observation.degreeDays;
  const hoursContribution = model.slopeOperatingHours * observation.operatingHours;

  const expectedUnits = Math.max(
    0,
    Math.round(baseLoad + occContribution + weatherContribution + hoursContribution)
  );
  const margin = Math.round(model.zThreshold * model.residualStdDev);
  const lowerBoundUnits = Math.max(0, expectedUnits - margin);
  const upperBoundUnits = expectedUnits + margin;

  const residualUnits = observation.actualUnits - expectedUnits;
  const zScore = Number((residualUnits / Math.max(1, model.residualStdDev)).toFixed(2));
  const isAnomaly = observation.actualUnits > upperBoundUnits;

  const explanation =
    `Baz yük: ${Math.round(baseLoad)}, ` +
    `Doluluk (${observation.occupiedRooms} oda): +${Math.round(occContribution)}, ` +
    `Hava (${observation.degreeDays} DD): +${Math.round(weatherContribution)}, ` +
    `Çalışma (${observation.operatingHours} sa): +${Math.round(hoursContribution)} → ` +
    `Beklenen: ${expectedUnits} (Üst sınır: ${upperBoundUnits})`;

  return {
    businessDate: observation.businessDate,
    actualUnits: observation.actualUnits,
    expectedUnits,
    lowerBoundUnits,
    upperBoundUnits,
    residualUnits,
    zScore,
    isAnomaly,
    explanation
  };
}

/**
 * Ana sayaç ile alt sayaçların toplamı arasındaki farkı (kayıp/kaçak) hesaplar.
 */
export function reconcileMainAndSubmeters(input: {
  readonly mainMeterId: UUID;
  readonly businessDate: BusinessDate;
  readonly mainConsumptionUnits: number;
  readonly submeterConsumptionsUnits: readonly number[];
  readonly thresholdBps?: number;
}): SubmeterReconciliationResult {
  const submeterTotalUnits = input.submeterConsumptionsUnits.reduce((s, v) => s + v, 0);
  const differenceUnits = input.mainConsumptionUnits - submeterTotalUnits;
  const differenceBps =
    input.mainConsumptionUnits > 0
      ? Math.round((differenceUnits / input.mainConsumptionUnits) * 10_000)
      : 0;
  const thresholdBps = input.thresholdBps ?? 500; // %5

  return {
    mainMeterId: input.mainMeterId,
    businessDate: input.businessDate,
    mainConsumptionUnits: input.mainConsumptionUnits,
    submeterTotalUnits,
    differenceUnits,
    differenceBps,
    isSignificantLoss: differenceBps > thresholdBps
  };
}

/**
 * Gece tarifesine yük kaydırma planı için aylık tahmini tasarrufu minor unit (kuruş) cinsinden hesaplar.
 */
export function calculateLoadShiftSavingsMinor(input: {
  readonly shiftableUnitsPerDay: number;
  readonly daysPerMonth: number;
  readonly fromRateMinorPerUnit: number;
  readonly toRateMinorPerUnit: number;
}): number {
  if (input.shiftableUnitsPerDay < 0 || input.daysPerMonth < 0) {
    throw new Error("Kaydırılabilir yük ve gün sayısı negatif olamaz");
  }
  const diffPerUnit = Math.max(0, input.fromRateMinorPerUnit - input.toRateMinorPerUnit);
  return Math.round(input.shiftableUnitsPerDay * input.daysPerMonth * diffPerUnit);
}

/**
 * Düşük dolulukta boş kat kapatma önerisi üretir.
 * Mevcut rezervasyonu veya dolu odası bulunan kat hiçbir zaman kapatma için uygun görülmez.
 */
export function evaluateFloorClosureEligibility(input: {
  readonly occupancyRateBps: number;
  readonly maxOccupancyBpsThreshold: number;
  readonly existingReservationsOnFloor: number;
  readonly estimatedDailySavingsMinor: number;
  readonly daysCount: number;
}): {
  readonly canCloseSafely: boolean;
  readonly estimatedTotalSavingsMinor: number;
  readonly reason: string;
} {
  if (input.existingReservationsOnFloor > 0) {
    return {
      canCloseSafely: false,
      estimatedTotalSavingsMinor: 0,
      reason: `Katta ${input.existingReservationsOnFloor} aktif/gelecek rezervasyon bulunduğu için kapatılamaz`
    };
  }
  if (input.occupancyRateBps > input.maxOccupancyBpsThreshold) {
    return {
      canCloseSafely: false,
      estimatedTotalSavingsMinor: 0,
      reason: "Tesis doluluğu kat kapatma eşiğinin üzerinde"
    };
  }
  return {
    canCloseSafely: true,
    estimatedTotalSavingsMinor: Math.max(0, input.estimatedDailySavingsMinor * input.daysCount),
    reason: "Düşük doluluk ve katta sıfır rezervasyon; onay ile kapatılabilir"
  };
}

/**
 * Doğrulanan tasarrufun TL (minor unit / kuruş) karşılığını hesaplar.
 */
export function calculateVerifiedSavingsMinor(
  savedUnits: number,
  unitRateMinorPerUnit: number
): number {
  if (savedUnits < 0 || unitRateMinorPerUnit < 0) {
    throw new Error("Tasarruf miktarı ve birim fiyat negatif olamaz");
  }
  return Math.round(savedUnits * unitRateMinorPerUnit);
}
