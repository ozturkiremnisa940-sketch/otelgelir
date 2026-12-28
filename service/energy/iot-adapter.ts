import type { EnergyMeter, MeterReadingSource } from "@/domain/energy/types";
import type { BusinessDate } from "@/domain/shared/business-date";

export type PilotSimulationScenario = "NORMAL" | "HIGH_OCCUPANCY" | "WATER_LEAK";

export interface IoTReadingPayload {
  readonly meterCode: string;
  readonly businessDate: BusinessDate;
  readonly rawIndex: number;
  readonly source: MeterReadingSource;
  readonly note: string;
}

export interface EnergyIoTAdapter {
  readonly adapterName: string;
  readMeter(input: {
    readonly meter: EnergyMeter;
    readonly businessDate: BusinessDate;
    readonly previousIndex: number;
    readonly occupiedRooms: number;
    readonly degreeDays: number;
    readonly operatingHours: number;
    readonly scenario?: PilotSimulationScenario;
  }): Promise<IoTReadingPayload>;
}

/**
 * Pilot için deterministik IoT/Sayaç simülatörü.
 * - NORMAL / HIGH_OCCUPANCY: doluluk ve derece-gün ile orantılı tüketim üretir.
 * - WATER_LEAK: su sayacında ani kaçak artışı simüle eder.
 */
export class SimulatedEnergyIoTAdapter implements EnergyIoTAdapter {
  readonly adapterName = "SimulatedEnergyIoTAdapter";

  async readMeter(input: {
    readonly meter: EnergyMeter;
    readonly businessDate: BusinessDate;
    readonly previousIndex: number;
    readonly occupiedRooms: number;
    readonly degreeDays: number;
    readonly operatingHours: number;
    readonly scenario?: PilotSimulationScenario;
  }): Promise<IoTReadingPayload> {
    const scenario = input.scenario ?? "NORMAL";
    let expectedDelta = 0;

    if (input.meter.utilityType === "WATER") {
      // Baz 8 m3 + oda başı 0.35 m3 + işletme saati katkısı
      expectedDelta = Math.round(8 + 0.35 * input.occupiedRooms + 0.1 * input.operatingHours);
      if (scenario === "WATER_LEAK") {
        expectedDelta += 42; // Simüle boru/tesisat kaçağı
      }
    } else if (input.meter.utilityType === "ELECTRICITY") {
      expectedDelta = Math.round(
        180 + 8 * input.occupiedRooms + 4 * input.degreeDays + 5 * input.operatingHours
      );
    } else {
      expectedDelta = Math.round(
        40 + 1.5 * input.occupiedRooms + 3 * input.degreeDays + 1.5 * input.operatingHours
      );
    }

    const indexIncrement = Math.max(
      1,
      Math.round(expectedDelta / Math.max(1, input.meter.multiplier))
    );
    const rawIndex = input.previousIndex + indexIncrement;

    return {
      meterCode: input.meter.code,
      businessDate: input.businessDate,
      rawIndex,
      source: "SIMULATOR",
      note:
        scenario === "WATER_LEAK" && input.meter.utilityType === "WATER"
          ? "Simülatör: su kaçağı senaryosu"
          : scenario === "HIGH_OCCUPANCY"
            ? "Simülatör: yüksek doluluk senaryosu"
            : "Simülatör: normal okuma"
    };
  }
}
