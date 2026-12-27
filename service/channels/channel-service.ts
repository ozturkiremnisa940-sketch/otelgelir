import { randomUUID } from "node:crypto";
import {
  calculateChannelNetRevenue,
  calculateWebBookingQuote,
  comparePmsAndChannelSnapshot,
  computeNextRetryAt,
  computePayloadHash,
  evaluateInboundMessageOrder,
  verifyHmacSignature
} from "@/domain/channels/channel-rules";
import type {
  ChannelCode,
  ChannelConnection,
  ChannelHealthSummary,
  ChannelNetRevenueSummary,
  ChannelProviderType,
  ChannelReservationRecord,
  ChannelRoomRateMapping,
  InboundMessageLog,
  InboundReservationPayload,
  OutboundSyncJob,
  OutboundSyncPayload,
  OutboundSyncType,
  ReconciliationItem,
  ReconciliationSnapshotState,
  WebBookingQuote
} from "@/domain/channels/types";
import type { WebBookingSubmitRequest } from "@/domain/channels/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { ChannelAdapter } from "@/service/channels/channel-adapter";
import type { PaymentProviderAdapter } from "@/service/pos/payment-adapter";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export interface WebBookingResult {
  readonly reservation: ChannelReservationRecord;
  readonly quote: WebBookingQuote;
  readonly paymentAuthCode: string;
  readonly paymentTokenId: string;
}

export class InMemoryChannelService {
  private readonly connections = new Map<UUID, ChannelConnection>();
  private readonly mappings = new Map<UUID, ChannelRoomRateMapping>();
  private readonly outboundJobs = new Map<UUID, OutboundSyncJob>();
  private readonly inboundLogs = new Map<UUID, InboundMessageLog>();
  private readonly inboundMessageIds = new Set<string>();
  private readonly reservations = new Map<string, ChannelReservationRecord>();
  private readonly reconciliationItems = new Map<UUID, ReconciliationItem>();

  constructor(
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore,
    private readonly adapter: ChannelAdapter,
    private readonly paymentAdapter: PaymentProviderAdapter
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  private resKey(
    tenantId: UUID,
    propertyId: UUID,
    channelCode: ChannelCode,
    externalReservationId: string
  ): string {
    return `${tenantId}:${propertyId}:${channelCode}:${externalReservationId}`;
  }

  private inboundDedupKey(
    tenantId: UUID,
    propertyId: UUID,
    channelCode: ChannelCode,
    messageId: string
  ): string {
    return `${tenantId}:${propertyId}:${channelCode}:${messageId}`;
  }

  async registerConnection(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly channelCode: ChannelCode;
      readonly channelName: string;
      readonly providerType: ChannelProviderType;
      readonly parentConnectionId?: UUID | null;
      readonly directCertificationDeferred?: boolean;
      readonly commissionBps: number;
      readonly webhookSecret: string;
    },
    idempotencyKey: string
  ): Promise<ChannelConnection> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_MANAGE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        operation: "channels.connection.register",
        idempotencyKey,
        payload: input
      },
      async () => {
        const conn: ChannelConnection = {
          id: randomUUID(),
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          channelCode: input.channelCode,
          channelName: input.channelName,
          providerType: input.providerType,
          parentConnectionId: input.parentConnectionId ?? null,
          directCertificationDeferred: input.directCertificationDeferred ?? true,
          status: "HEALTHY",
          commissionBps: input.commissionBps,
          webhookSecret: input.webhookSecret,
          lastSyncAtUtc: null,
          consecutiveFailures: 0,
          version: 1
        };
        this.connections.set(conn.id, conn);

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "channels.connection.registered",
          entityType: "channel_connection",
          entityId: conn.id,
          afterState: { channelCode: conn.channelCode, providerType: conn.providerType }
        });
        return conn;
      }
    );
  }

  async upsertRoomRateMapping(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly connectionId: UUID;
      readonly pmsRoomTypeCode: string;
      readonly pmsRatePlanCode: string;
      readonly externalRoomTypeId: string;
      readonly externalRatePlanId: string;
      readonly externalLabel: string;
      readonly commissionBps: number;
      readonly isActive?: boolean;
    },
    idempotencyKey: string
  ): Promise<ChannelRoomRateMapping> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_MANAGE, { propertyId: input.propertyId });

    const conn = this.connections.get(input.connectionId);
    if (!conn || conn.tenantId !== input.tenantId || conn.propertyId !== input.propertyId) {
      throw new Error("Kanal bağlantısı bulunamadı");
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        operation: "channels.mapping.upsert",
        idempotencyKey,
        payload: input
      },
      async () => {
        const existing = Array.from(this.mappings.values()).find(
          (m) =>
            m.tenantId === input.tenantId &&
            m.propertyId === input.propertyId &&
            m.connectionId === input.connectionId &&
            m.pmsRoomTypeCode === input.pmsRoomTypeCode &&
            m.pmsRatePlanCode === input.pmsRatePlanCode
        );

        const next: ChannelRoomRateMapping = existing
          ? {
              ...existing,
              externalRoomTypeId: input.externalRoomTypeId,
              externalRatePlanId: input.externalRatePlanId,
              externalLabel: input.externalLabel,
              commissionBps: input.commissionBps,
              isActive: input.isActive ?? existing.isActive,
              version: existing.version + 1
            }
          : {
              id: randomUUID(),
              tenantId: input.tenantId,
              propertyId: input.propertyId,
              connectionId: input.connectionId,
              pmsRoomTypeCode: input.pmsRoomTypeCode,
              pmsRatePlanCode: input.pmsRatePlanCode,
              externalRoomTypeId: input.externalRoomTypeId,
              externalRatePlanId: input.externalRatePlanId,
              externalLabel: input.externalLabel,
              commissionBps: input.commissionBps,
              isActive: input.isActive ?? true,
              version: 1
            };

        this.mappings.set(next.id, next);
        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "channels.mapping.upserted",
          entityType: "channel_room_rate_mapping",
          entityId: next.id,
          afterState: {
            pmsRoomTypeCode: next.pmsRoomTypeCode,
            pmsRatePlanCode: next.pmsRatePlanCode,
            externalRoomTypeId: next.externalRoomTypeId
          }
        });
        return next;
      }
    );
  }

  listMappings(subject: AuthSubject, tenantId: UUID, propertyId: UUID): ChannelRoomRateMapping[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_READ, { propertyId });
    return Array.from(this.mappings.values()).filter(
      (m) => m.tenantId === tenantId && m.propertyId === propertyId
    );
  }

  async enqueueOutboundSync(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly connectionId: UUID;
      readonly syncType: OutboundSyncType;
      readonly businessDate: BusinessDate;
      readonly roomTypeCode: string;
      readonly ratePlanCode: string;
      readonly payload: OutboundSyncPayload;
      readonly maxAttempts?: number;
      readonly nowUtc?: Date;
    },
    idempotencyKey: string
  ): Promise<OutboundSyncJob> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_SYNC_TRIGGER, { propertyId: input.propertyId });

    const mapping = Array.from(this.mappings.values()).find(
      (m) =>
        m.tenantId === input.tenantId &&
        m.propertyId === input.propertyId &&
        m.connectionId === input.connectionId &&
        m.pmsRoomTypeCode === input.roomTypeCode &&
        m.pmsRatePlanCode === input.ratePlanCode &&
        m.isActive
    );
    if (!mapping) {
      throw new Error(
        `Aktif oda/fiyat planı eşlemesi bulunamadı: ${input.roomTypeCode}/${input.ratePlanCode}`
      );
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        operation: "channels.outbound.enqueue",
        idempotencyKey,
        payload: input
      },
      async () => {
        const now = input.nowUtc ?? new Date();
        const job: OutboundSyncJob = {
          id: randomUUID(),
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          connectionId: input.connectionId,
          syncType: input.syncType,
          businessDate: input.businessDate,
          roomTypeCode: input.roomTypeCode,
          ratePlanCode: input.ratePlanCode,
          payload: input.payload,
          status: "PENDING",
          attemptCount: 0,
          maxAttempts: input.maxAttempts ?? 3,
          nextRetryAtUtc: now,
          lastError: null,
          createdAtUtc: now,
          updatedAtUtc: now,
          version: 1
        };
        this.outboundJobs.set(job.id, job);
        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "channels.outbound.enqueued",
          entityType: "channel_outbound_sync_job",
          entityId: job.id,
          afterState: {
            syncType: job.syncType,
            businessDate: job.businessDate,
            roomTypeCode: job.roomTypeCode
          }
        });
        return job;
      }
    );
  }

  /**
   * Bekleyen ve yeniden deneme zamanı gelmiş dışa aktarım işlerini çalıştırır.
   * Kesinti sırasında artan beklemeli tekrar (exponential backoff) ve DLQ uygular.
   */
  async processDueOutboundJobs(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    nowUtc: Date = new Date()
  ): Promise<{
    readonly processed: number;
    readonly succeeded: number;
    readonly retried: number;
    readonly deadLettered: number;
  }> {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_SYNC_TRIGGER, { propertyId });

    const dueJobs = Array.from(this.outboundJobs.values()).filter(
      (j) =>
        j.tenantId === tenantId &&
        j.propertyId === propertyId &&
        (j.status === "PENDING" || j.status === "RETRY_WAIT") &&
        j.nextRetryAtUtc.getTime() <= nowUtc.getTime()
    );

    let succeeded = 0;
    let retried = 0;
    let deadLettered = 0;

    for (const job of dueJobs) {
      const conn = this.connections.get(job.connectionId);
      const mapping = Array.from(this.mappings.values()).find(
        (m) =>
          m.tenantId === tenantId &&
          m.propertyId === propertyId &&
          m.connectionId === job.connectionId &&
          m.pmsRoomTypeCode === job.roomTypeCode &&
          m.pmsRatePlanCode === job.ratePlanCode
      );
      if (!conn || !mapping) {
        continue;
      }

      try {
        const cmd = {
          externalRoomTypeId: mapping.externalRoomTypeId,
          externalRatePlanId: mapping.externalRatePlanId,
          businessDate: job.businessDate,
          roomTypeCode: job.roomTypeCode,
          ratePlanCode: job.ratePlanCode,
          payload: job.payload
        };

        if (job.syncType === "INVENTORY") {
          await this.adapter.pushInventory(cmd);
        } else if (job.syncType === "RATE") {
          await this.adapter.pushRate(cmd);
        } else {
          await this.adapter.pushRestriction(cmd);
        }

        const updatedJob: OutboundSyncJob = {
          ...job,
          status: "SUCCEEDED",
          attemptCount: job.attemptCount + 1,
          lastError: null,
          updatedAtUtc: nowUtc,
          version: job.version + 1
        };
        this.outboundJobs.set(job.id, updatedJob);

        this.connections.set(conn.id, {
          ...conn,
          status: "HEALTHY",
          lastSyncAtUtc: nowUtc,
          consecutiveFailures: 0,
          version: conn.version + 1
        });
        succeeded += 1;
      } catch (err) {
        const nextAttempt = job.attemptCount + 1;
        const message = err instanceof Error ? err.message : "Bilinmeyen kanal hatası";
        const exhausted = nextAttempt >= job.maxAttempts;

        const updatedJob: OutboundSyncJob = {
          ...job,
          status: exhausted ? "DEAD_LETTER" : "RETRY_WAIT",
          attemptCount: nextAttempt,
          nextRetryAtUtc: exhausted ? nowUtc : computeNextRetryAt(nowUtc, nextAttempt, 1000, 60_000),
          lastError: message,
          updatedAtUtc: nowUtc,
          version: job.version + 1
        };
        this.outboundJobs.set(job.id, updatedJob);

        const nextFailures = conn.consecutiveFailures + 1;
        this.connections.set(conn.id, {
          ...conn,
          status: nextFailures >= 2 ? "OUTAGE" : "DEGRADED",
          consecutiveFailures: nextFailures,
          version: conn.version + 1
        });

        if (exhausted) {
          deadLettered += 1;
          this.auditStore.append({
            tenantId,
            propertyId,
            actorUserId: subject.userId,
            action: "channels.outbound.dead_lettered",
            entityType: "channel_outbound_sync_job",
            entityId: job.id,
            afterState: { attemptCount: nextAttempt, lastError: message }
          });
        } else {
          retried += 1;
        }
      }
    }

    return {
      processed: dueJobs.length,
      succeeded,
      retried,
      deadLettered
    };
  }

  async retryDeadLetterJob(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    jobId: UUID,
    expectedVersion: number,
    idempotencyKey: string
  ): Promise<OutboundSyncJob> {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_SYNC_TRIGGER, { propertyId });

    const job = this.outboundJobs.get(jobId);
    if (!job || job.tenantId !== tenantId || job.propertyId !== propertyId) {
      throw new Error("Senkronizasyon işi bulunamadı");
    }
    if (job.status !== "DEAD_LETTER") {
      throw new Error("Yalnızca hata kuyruğundaki (DEAD_LETTER) işler elle yeniden gönderilebilir");
    }
    assertExpectedVersion(expectedVersion, job.version);

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId,
        operation: "channels.outbound.retry_dlq",
        idempotencyKey,
        payload: { jobId, expectedVersion }
      },
      async () => {
        const now = new Date();
        const resetJob: OutboundSyncJob = {
          ...job,
          status: "PENDING",
          attemptCount: 0,
          nextRetryAtUtc: new Date(0),
          lastError: null,
          updatedAtUtc: now,
          version: job.version + 1
        };
        this.outboundJobs.set(job.id, resetJob);
        this.auditStore.append({
          tenantId,
          propertyId,
          actorUserId: subject.userId,
          action: "channels.outbound.manual_retry",
          entityType: "channel_outbound_sync_job",
          entityId: job.id,
          beforeState: { status: job.status, attemptCount: job.attemptCount },
          afterState: { status: resetJob.status, attemptCount: 0 }
        });
        return resetJob;
      }
    );
  }

  /**
   * İçe gelen rezervasyon mesajlarını işler:
   * - HMAC imza doğrulama
   * - Mükerrer mesaj tekilleştirme (aynı mesaj 5 kez gelse tek rezervasyon)
   * - Sıra dışı (out-of-order) mesaj koruması
   */
  async receiveInboundWebhook(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    payload: InboundReservationPayload
  ): Promise<InboundMessageLog> {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_WEBHOOK_MANAGE, { propertyId });

    const conn = Array.from(this.connections.values()).find(
      (c) =>
        c.tenantId === tenantId &&
        c.propertyId === propertyId &&
        c.channelCode === payload.channelCode
    );
    if (!conn) {
      throw new Error(`Kanal bağlantısı bulunamadı: ${payload.channelCode}`);
    }

    const { signature: _sig, ...withoutSig } = payload;
    const payloadHash = computePayloadHash(withoutSig);
    const now = new Date();

    if (!verifyHmacSignature(payload, conn.webhookSecret)) {
      const rejectedLog: InboundMessageLog = {
        id: randomUUID(),
        tenantId,
        propertyId,
        connectionId: conn.id,
        messageId: payload.messageId,
        channelCode: payload.channelCode,
        externalReservationId: payload.externalReservationId,
        sequenceNumber: payload.sequenceNumber,
        action: payload.action,
        payloadHash,
        status: "REJECTED_SIGNATURE",
        pmsReservationId: null,
        reason: "Geçersiz HMAC webhook imzası",
        receivedAtUtc: now
      };
      this.inboundLogs.set(rejectedLog.id, rejectedLog);
      this.auditStore.append({
        tenantId,
        propertyId,
        actorUserId: subject.userId,
        action: "channels.inbound.signature_rejected",
        entityType: "channel_inbound_message",
        entityId: rejectedLog.id,
        afterState: {
          channelCode: payload.channelCode,
          externalReservationId: payload.externalReservationId
        }
      });
      return rejectedLog;
    }

    const dedupKey = this.inboundDedupKey(
      tenantId,
      propertyId,
      payload.channelCode,
      payload.messageId
    );
    const resMapKey = this.resKey(
      tenantId,
      propertyId,
      payload.channelCode,
      payload.externalReservationId
    );
    const existingRes = this.reservations.get(resMapKey);

    if (this.inboundMessageIds.has(dedupKey)) {
      const dupLog: InboundMessageLog = {
        id: randomUUID(),
        tenantId,
        propertyId,
        connectionId: conn.id,
        messageId: payload.messageId,
        channelCode: payload.channelCode,
        externalReservationId: payload.externalReservationId,
        sequenceNumber: payload.sequenceNumber,
        action: payload.action,
        payloadHash,
        status: "DUPLICATE_IGNORED",
        pmsReservationId: existingRes?.id ?? null,
        reason: `Mükerrer mesaj ID yoksayıldı (${payload.messageId})`,
        receivedAtUtc: now
      };
      this.inboundLogs.set(dupLog.id, dupLog);
      return dupLog;
    }

    const orderDecision = evaluateInboundMessageOrder(existingRes, payload);
    if (orderDecision.decision !== "APPLY") {
      this.inboundMessageIds.add(dedupKey);
      const staleLog: InboundMessageLog = {
        id: randomUUID(),
        tenantId,
        propertyId,
        connectionId: conn.id,
        messageId: payload.messageId,
        channelCode: payload.channelCode,
        externalReservationId: payload.externalReservationId,
        sequenceNumber: payload.sequenceNumber,
        action: payload.action,
        payloadHash,
        status: orderDecision.decision,
        pmsReservationId: existingRes?.id ?? null,
        reason: orderDecision.reason,
        receivedAtUtc: now
      };
      this.inboundLogs.set(staleLog.id, staleLog);
      return staleLog;
    }

    const nextStatus =
      payload.action === "CANCEL"
        ? "CANCELLED"
        : payload.action === "MODIFY" && existingRes
          ? "MODIFIED"
          : "CONFIRMED";

    const updatedRes: ChannelReservationRecord = existingRes
      ? {
          ...existingRes,
          lastSequenceNumber: payload.sequenceNumber,
          lastEventTimestampUtc: payload.eventTimestampUtc,
          status: nextStatus,
          guestFullName: payload.guestFullName,
          roomTypeCode: payload.roomTypeCode,
          ratePlanCode: payload.ratePlanCode,
          checkInDate: payload.checkInDate,
          checkOutDate: payload.checkOutDate,
          totalAmountMinor: payload.totalAmountMinor,
          commissionMinor: payload.commissionMinor,
          currency: payload.currency,
          version: existingRes.version + 1,
          updatedAtUtc: now
        }
      : {
          id: randomUUID(),
          tenantId,
          propertyId,
          channelCode: payload.channelCode,
          externalReservationId: payload.externalReservationId,
          lastSequenceNumber: payload.sequenceNumber,
          lastEventTimestampUtc: payload.eventTimestampUtc,
          status: nextStatus,
          guestFullName: payload.guestFullName,
          roomTypeCode: payload.roomTypeCode,
          ratePlanCode: payload.ratePlanCode,
          checkInDate: payload.checkInDate,
          checkOutDate: payload.checkOutDate,
          totalAmountMinor: payload.totalAmountMinor,
          commissionMinor: payload.commissionMinor,
          currency: payload.currency,
          version: 1,
          updatedAtUtc: now
        };

    this.reservations.set(resMapKey, updatedRes);
    this.inboundMessageIds.add(dedupKey);

    const processedLog: InboundMessageLog = {
      id: randomUUID(),
      tenantId,
      propertyId,
      connectionId: conn.id,
      messageId: payload.messageId,
      channelCode: payload.channelCode,
      externalReservationId: payload.externalReservationId,
      sequenceNumber: payload.sequenceNumber,
      action: payload.action,
      payloadHash,
      status: "PROCESSED",
      pmsReservationId: updatedRes.id,
      reason: `Rezervasyon işlendi (${nextStatus})`,
      receivedAtUtc: now
    };
    this.inboundLogs.set(processedLog.id, processedLog);

    this.auditStore.append({
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      action: `channels.inbound.${payload.action.toLowerCase()}`,
      entityType: "channel_reservation",
      entityId: updatedRes.id,
      afterState: {
        externalReservationId: updatedRes.externalReservationId,
        status: updatedRes.status,
        sequenceNumber: updatedRes.lastSequenceNumber
      }
    });

    return processedLog;
  }

  /**
   * Periyodik mutabakat: PMS durumu ile kanal anlık görüntüsünü karşılaştırır.
   */
  async runReconciliation(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    connectionId: UUID,
    pmsSnapshots: readonly ReconciliationSnapshotState[],
    autoHeal = false
  ): Promise<ReconciliationItem[]> {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_SYNC_TRIGGER, { propertyId });

    const mappings = Array.from(this.mappings.values()).filter(
      (m) =>
        m.tenantId === tenantId &&
        m.propertyId === propertyId &&
        m.connectionId === connectionId &&
        m.isActive
    );

    const foundItems: ReconciliationItem[] = [];
    const now = new Date();

    for (const pms of pmsSnapshots) {
      const mapping = mappings.find(
        (m) => m.pmsRoomTypeCode === pms.roomTypeCode && m.pmsRatePlanCode === pms.ratePlanCode
      );
      if (!mapping) {
        continue;
      }

      const remote = await this.adapter.fetchRemoteSnapshot(
        mapping.externalRoomTypeId,
        mapping.externalRatePlanId,
        pms.roomTypeCode,
        pms.ratePlanCode,
        pms.businessDate
      );
      if (!remote) {
        continue;
      }

      const discrepancies = comparePmsAndChannelSnapshot(pms, remote);
      for (const disc of discrepancies) {
        const pmsVal =
          disc === "INVENTORY_MISMATCH"
            ? String(pms.availableRooms)
            : disc === "RATE_MISMATCH"
              ? String(pms.rateMinor)
              : `stopSell=${pms.stopSell},minLos=${pms.minLos}`;
        const chVal =
          disc === "INVENTORY_MISMATCH"
            ? String(remote.availableRooms)
            : disc === "RATE_MISMATCH"
              ? String(remote.rateMinor)
              : `stopSell=${remote.stopSell},minLos=${remote.minLos}`;

        let status: ReconciliationItem["status"] = "OPEN";
        if (autoHeal) {
          const syncType: OutboundSyncType =
            disc === "INVENTORY_MISMATCH"
              ? "INVENTORY"
              : disc === "RATE_MISMATCH"
                ? "RATE"
                : "RESTRICTION";
          await this.enqueueOutboundSync(
            subject,
            {
              tenantId,
              propertyId,
              connectionId,
              syncType,
              businessDate: pms.businessDate,
              roomTypeCode: pms.roomTypeCode,
              ratePlanCode: pms.ratePlanCode,
              payload:
                syncType === "INVENTORY"
                  ? { availableRooms: pms.availableRooms }
                  : syncType === "RATE"
                    ? { rateMinor: pms.rateMinor }
                    : { stopSell: pms.stopSell, minLos: pms.minLos },
              nowUtc: now
            },
            `recon-heal-${connectionId}-${pms.businessDate}-${pms.roomTypeCode}-${disc}`
          );
          status = "AUTO_HEALED";
        }

        const item: ReconciliationItem = {
          id: randomUUID(),
          tenantId,
          propertyId,
          connectionId,
          businessDate: pms.businessDate,
          roomTypeCode: pms.roomTypeCode,
          ratePlanCode: pms.ratePlanCode,
          discrepancyType: disc,
          pmsValue: pmsVal,
          channelValue: chVal,
          status,
          detectedAtUtc: now
        };
        this.reconciliationItems.set(item.id, item);
        foundItems.push(item);
      }
    }

    return foundItems;
  }

  /**
   * Web rezervasyon motoru: KVKK onayı + token'lı ödeme + 0 komisyonlu doğrudan rezervasyon.
   */
  async submitWebBooking(
    req: WebBookingSubmitRequest,
    actorUserId?: UUID
  ): Promise<WebBookingResult> {
    if (!req.kvkkConsentAccepted) {
      throw new Error("Rezervasyon için KVKK aydınlatma metni onayı zorunludur");
    }
    if (!req.guestFullName.trim() || !req.guestEmail.includes("@")) {
      throw new Error("Geçerli misafir ad soyad ve e-posta gereklidir");
    }

    const quote = calculateWebBookingQuote({
      propertyId: req.propertyId,
      roomTypeCode: req.roomTypeCode,
      ratePlanCode: req.ratePlanCode,
      checkInDate: req.checkInDate,
      checkOutDate: req.checkOutDate,
      adults: req.adults,
      nightlyBaseRatesMinor: req.nightlyBaseRatesMinor,
      taxRateBps: req.taxRateBps,
      currency: req.currency
    });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: req.tenantId,
        operation: "channels.web_booking.submit",
        idempotencyKey: req.idempotencyKey,
        payload: {
          propertyId: req.propertyId,
          roomTypeCode: req.roomTypeCode,
          checkInDate: req.checkInDate,
          checkOutDate: req.checkOutDate,
          totalMinor: quote.totalMinor
        }
      },
      async () => {
        const paymentToken = this.paymentAdapter.capture({
          amountMinor: quote.totalMinor,
          currency: quote.currency,
          providerTokenInput: req.paymentToken,
          idempotencyKey: req.idempotencyKey
        });

        const extId = `WEB-${randomUUID().slice(0, 8).toUpperCase()}`;
        const now = new Date();
        const reservation: ChannelReservationRecord = {
          id: randomUUID(),
          tenantId: req.tenantId,
          propertyId: req.propertyId,
          channelCode: "DIRECT_WEB",
          externalReservationId: extId,
          lastSequenceNumber: 1,
          lastEventTimestampUtc: now.toISOString(),
          status: "CONFIRMED",
          guestFullName: req.guestFullName.trim(),
          roomTypeCode: req.roomTypeCode,
          ratePlanCode: req.ratePlanCode,
          checkInDate: req.checkInDate,
          checkOutDate: req.checkOutDate,
          totalAmountMinor: quote.totalMinor,
          commissionMinor: 0,
          currency: quote.currency,
          version: 1,
          updatedAtUtc: now
        };

        this.reservations.set(
          this.resKey(req.tenantId, req.propertyId, "DIRECT_WEB", extId),
          reservation
        );

        this.auditStore.append({
          tenantId: req.tenantId,
          propertyId: req.propertyId,
          actorUserId: actorUserId ?? null,
          action: "channels.web_booking.created",
          entityType: "channel_reservation",
          entityId: reservation.id,
          afterState: {
            externalReservationId: extId,
            totalAmountMinor: quote.totalMinor,
            kvkkConsentAccepted: true,
            paymentTokenId: paymentToken.tokenId
          }
        });

        return {
          reservation,
          quote,
          paymentAuthCode: paymentToken.authCode,
          paymentTokenId: paymentToken.tokenId
        };
      }
    );
  }

  getChannelHealth(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): ChannelHealthSummary[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_READ, { propertyId });

    const conns = Array.from(this.connections.values()).filter(
      (c) => c.tenantId === tenantId && c.propertyId === propertyId
    );
    const jobs = Array.from(this.outboundJobs.values()).filter(
      (j) => j.tenantId === tenantId && j.propertyId === propertyId
    );
    const recons = Array.from(this.reconciliationItems.values()).filter(
      (r) => r.tenantId === tenantId && r.propertyId === propertyId && r.status === "OPEN"
    );

    return conns.map((c) => {
      const connJobs = jobs.filter((j) => j.connectionId === c.id);
      return {
        connectionId: c.id,
        channelCode: c.channelCode,
        channelName: c.channelName,
        providerType: c.providerType,
        directCertificationDeferred: c.directCertificationDeferred,
        status: c.status,
        lastSyncAtUtc: c.lastSyncAtUtc,
        pendingJobs: connJobs.filter((j) => j.status === "PENDING").length,
        retryWaitJobs: connJobs.filter((j) => j.status === "RETRY_WAIT").length,
        deadLetterJobs: connJobs.filter((j) => j.status === "DEAD_LETTER").length,
        openDiscrepancies: recons.filter((r) => r.connectionId === c.id).length
      };
    });
  }

  getChannelNetRevenue(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    currency: CurrencyCode = "TRY"
  ): ChannelNetRevenueSummary[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_READ, { propertyId });

    const resList = Array.from(this.reservations.values()).filter(
      (r) => r.tenantId === tenantId && r.propertyId === propertyId
    );
    const conns = Array.from(this.connections.values()).filter(
      (c) => c.tenantId === tenantId && c.propertyId === propertyId
    );

    return calculateChannelNetRevenue(
      resList,
      conns.map((c) => ({
        channelCode: c.channelCode,
        channelName: c.channelName,
        commissionBps: c.commissionBps
      })),
      currency
    );
  }

  listReservations(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): ChannelReservationRecord[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_READ, { propertyId });
    return Array.from(this.reservations.values()).filter(
      (r) => r.tenantId === tenantId && r.propertyId === propertyId
    );
  }

  listOutboundJobs(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): OutboundSyncJob[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_READ, { propertyId });
    return Array.from(this.outboundJobs.values()).filter(
      (j) => j.tenantId === tenantId && j.propertyId === propertyId
    );
  }

  listInboundLogs(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): InboundMessageLog[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.CHANNELS_READ, { propertyId });
    return Array.from(this.inboundLogs.values()).filter(
      (l) => l.tenantId === tenantId && l.propertyId === propertyId
    );
  }
}
