import type { OutboundSyncPayload, ReconciliationSnapshotState } from "@/domain/channels/types";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";

export interface ChannelPushCommand {
  readonly externalRoomTypeId: string;
  readonly externalRatePlanId: string;
  readonly businessDate: BusinessDate;
  readonly roomTypeCode: string;
  readonly ratePlanCode: string;
  readonly payload: OutboundSyncPayload;
}

export interface ChannelAdapter {
  readonly adapterCode: string;
  pushInventory(cmd: ChannelPushCommand): Promise<void>;
  pushRate(cmd: ChannelPushCommand): Promise<void>;
  pushRestriction(cmd: ChannelPushCommand): Promise<void>;
  fetchRemoteSnapshot(
    externalRoomTypeId: string,
    externalRatePlanId: string,
    roomTypeCode: string,
    ratePlanCode: string,
    businessDate: BusinessDate
  ): Promise<ReconciliationSnapshotState | null>;
  healthCheck(): Promise<{
    readonly ok: boolean;
    readonly latencyMs: number;
    readonly message: string;
  }>;
}

/**
 * Gerçekçi kanal yöneticisi simülatörü (Anatolia CM).
 * Kesinti (503), geçici hata enjeksiyonu ve mutabakat farkı simülasyonunu destekler.
 */
export class SimulatedChannelAdapter implements ChannelAdapter {
  readonly adapterCode = "ANATOLIA_CM_SIM";

  private outageEnabled = false;
  private outageReason = "HTTP 503: Kanal yöneticisi geçici olarak erişilemiyor";
  private remainingTransientFailures = 0;
  private transientFailureReason = "HTTP 429: Hız sınırı aşıldı";
  private readonly remoteState = new Map<string, ReconciliationSnapshotState>();

  private key(
    externalRoomTypeId: string,
    externalRatePlanId: string,
    businessDate: BusinessDate
  ): string {
    return `${externalRoomTypeId}::${externalRatePlanId}::${businessDate}`;
  }

  setOutage(enabled: boolean, reason?: string): void {
    this.outageEnabled = enabled;
    if (reason) {
      this.outageReason = reason;
    }
  }

  injectTransientFailures(count: number, reason?: string): void {
    this.remainingTransientFailures = Math.max(0, Math.floor(count));
    if (reason) {
      this.transientFailureReason = reason;
    }
  }

  seedRemoteState(
    externalRoomTypeId: string,
    externalRatePlanId: string,
    state: ReconciliationSnapshotState
  ): void {
    this.remoteState.set(
      this.key(externalRoomTypeId, externalRatePlanId, state.businessDate),
      state
    );
  }

  private assertAvailable(): void {
    if (this.outageEnabled) {
      throw new Error(this.outageReason);
    }
    if (this.remainingTransientFailures > 0) {
      this.remainingTransientFailures -= 1;
      throw new Error(this.transientFailureReason);
    }
  }

  private getOrInitState(cmd: ChannelPushCommand): ReconciliationSnapshotState {
    const k = this.key(cmd.externalRoomTypeId, cmd.externalRatePlanId, cmd.businessDate);
    return (
      this.remoteState.get(k) ?? {
        businessDate: cmd.businessDate,
        roomTypeCode: cmd.roomTypeCode,
        ratePlanCode: cmd.ratePlanCode,
        availableRooms: 10,
        rateMinor: 400_000,
        stopSell: false,
        minLos: 1
      }
    );
  }

  async pushInventory(cmd: ChannelPushCommand): Promise<void> {
    this.assertAvailable();
    const current = this.getOrInitState(cmd);
    this.remoteState.set(
      this.key(cmd.externalRoomTypeId, cmd.externalRatePlanId, cmd.businessDate),
      {
        ...current,
        availableRooms: cmd.payload.availableRooms ?? current.availableRooms
      }
    );
  }

  async pushRate(cmd: ChannelPushCommand): Promise<void> {
    this.assertAvailable();
    const current = this.getOrInitState(cmd);
    this.remoteState.set(
      this.key(cmd.externalRoomTypeId, cmd.externalRatePlanId, cmd.businessDate),
      {
        ...current,
        rateMinor: cmd.payload.rateMinor ?? current.rateMinor
      }
    );
  }

  async pushRestriction(cmd: ChannelPushCommand): Promise<void> {
    this.assertAvailable();
    const current = this.getOrInitState(cmd);
    this.remoteState.set(
      this.key(cmd.externalRoomTypeId, cmd.externalRatePlanId, cmd.businessDate),
      {
        ...current,
        stopSell: cmd.payload.stopSell ?? current.stopSell,
        minLos: cmd.payload.minLos ?? current.minLos
      }
    );
  }

  async fetchRemoteSnapshot(
    externalRoomTypeId: string,
    externalRatePlanId: string,
    roomTypeCode: string,
    ratePlanCode: string,
    businessDate: BusinessDate
  ): Promise<ReconciliationSnapshotState | null> {
    this.assertAvailable();
    const existing = this.remoteState.get(
      this.key(externalRoomTypeId, externalRatePlanId, businessDate)
    );
    if (!existing) {
      return null;
    }
    return {
      ...existing,
      roomTypeCode,
      ratePlanCode
    };
  }

  async healthCheck(): Promise<{
    readonly ok: boolean;
    readonly latencyMs: number;
    readonly message: string;
  }> {
    if (this.outageEnabled) {
      return { ok: false, latencyMs: 5000, message: this.outageReason };
    }
    return { ok: true, latencyMs: 42, message: "OK" };
  }
}

export function defaultCurrency(): CurrencyCode {
  return "TRY";
}
