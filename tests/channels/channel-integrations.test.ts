import { describe, expect, it } from "vitest";
import { PHASE2_SEED } from "@/data/seed";
import {
  calculateExponentialBackoffMs,
  computeHmacSignature
} from "@/domain/channels/channel-rules";
import type { InboundReservationPayload } from "@/domain/channels/types";
import type { AuthSubject } from "@/domain/rbac/can";
import { InMemoryAuditStore } from "@/service/audit/audit-log";
import { SimulatedChannelAdapter } from "@/service/channels/channel-adapter";
import { InMemoryChannelService } from "@/service/channels/channel-service";
import { SimulatedPaymentAdapter } from "@/service/pos/payment-adapter";
import { InMemoryIdempotencyStore } from "@/service/shared/idempotency";

const TENANT_A = PHASE2_SEED.tenants[0]!.id;
const TENANT_B = PHASE2_SEED.tenants[1]!.id;
const PROP_A1 = PHASE2_SEED.properties[0]!.id;
const PROP_B1 = PHASE2_SEED.properties[2]!.id;
const WEBHOOK_SECRET = "test-secret-anatolia-cm";

function managerSubject(tenantId = TENANT_A, propertyId = PROP_A1): AuthSubject {
  return {
    userId: PHASE2_SEED.users[0]!.id,
    tenantId,
    activePropertyId: propertyId,
    roleCode: "PROPERTY_MANAGER",
    departmentId: null,
    activeShiftId: null,
    mfaVerified: true
  };
}

function frontDeskSubject(): AuthSubject {
  return {
    userId: PHASE2_SEED.users[1]!.id,
    tenantId: TENANT_A,
    activePropertyId: PROP_A1,
    roleCode: "FRONT_DESK",
    departmentId: null,
    activeShiftId: "shift-1",
    mfaVerified: false
  };
}

function buildSignedInbound(
  overrides: Partial<Omit<InboundReservationPayload, "signature">> = {}
): InboundReservationPayload {
  const base: Omit<InboundReservationPayload, "signature"> = {
    messageId: "msg-001",
    channelCode: "ANATOLIA_CM",
    externalReservationId: "EXT-RES-100",
    sequenceNumber: 1,
    action: "NEW",
    eventTimestampUtc: "2026-12-27T12:00:00Z",
    guestFullName: "Ali Yılmaz",
    guestEmail: "ali.yilmaz@example.com",
    roomTypeCode: "STD",
    ratePlanCode: "BAR",
    checkInDate: "2026-12-28",
    checkOutDate: "2026-12-30",
    adults: 2,
    totalAmountMinor: 840_000,
    commissionMinor: 126_000,
    currency: "TRY",
    ...overrides
  };
  return {
    ...base,
    signature: computeHmacSignature(base, WEBHOOK_SECRET)
  };
}

async function setupService() {
  const auditStore = new InMemoryAuditStore();
  const idempotencyStore = new InMemoryIdempotencyStore();
  const adapter = new SimulatedChannelAdapter();
  const paymentAdapter = new SimulatedPaymentAdapter();
  const service = new InMemoryChannelService(auditStore, idempotencyStore, adapter, paymentAdapter);
  const mgr = managerSubject();

  const cmConn = await service.registerConnection(
    mgr,
    {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      channelCode: "ANATOLIA_CM",
      channelName: "Anatolia CM",
      providerType: "CHANNEL_MANAGER",
      directCertificationDeferred: true,
      commissionBps: 1500,
      webhookSecret: WEBHOOK_SECRET
    },
    "setup-cm"
  );

  await service.registerConnection(
    mgr,
    {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      channelCode: "DIRECT_WEB",
      channelName: "Web Engine",
      providerType: "DIRECT_WEB",
      directCertificationDeferred: false,
      commissionBps: 0,
      webhookSecret: "web-secret"
    },
    "setup-web"
  );

  await service.upsertRoomRateMapping(
    mgr,
    {
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      connectionId: cmConn.id,
      pmsRoomTypeCode: "STD",
      pmsRatePlanCode: "BAR",
      externalRoomTypeId: "CM-STD",
      externalRatePlanId: "CM-BAR",
      externalLabel: "Standard BAR",
      commissionBps: 1500
    },
    "map-std-bar"
  );

  return { service, adapter, auditStore, cmConn, mgr };
}

describe("Faz 12 — Kanal Entegrasyonları ve Web Rezervasyon Motoru", () => {
  it("KABUL 1: Aynı içe gelen rezervasyon mesajı 5 kez gelse tek rezervasyon oluşur", async () => {
    const { service, mgr } = await setupService();
    const payload = buildSignedInbound({
      messageId: "msg-dup-5x",
      externalReservationId: "EXT-5X"
    });

    const results = [];
    for (let i = 0; i < 5; i += 1) {
      results.push(await service.receiveInboundWebhook(mgr, TENANT_A, PROP_A1, payload));
    }

    expect(results[0]!.status).toBe("PROCESSED");
    for (let i = 1; i < 5; i += 1) {
      expect(results[i]!.status).toBe("DUPLICATE_IGNORED");
    }

    const reservations = service.listReservations(mgr, TENANT_A, PROP_A1);
    expect(reservations).toHaveLength(1);
    expect(reservations[0]!.externalReservationId).toBe("EXT-5X");
  });

  it("KABUL 2: Kesinti sonrası artan beklemeli tekrar ile senkron kendini toparlar", async () => {
    const { service, adapter, cmConn, mgr } = await setupService();
    const t0 = new Date("2026-12-27T12:00:00Z");

    await service.enqueueOutboundSync(
      mgr,
      {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        connectionId: cmConn.id,
        syncType: "INVENTORY",
        businessDate: "2026-12-28",
        roomTypeCode: "STD",
        ratePlanCode: "BAR",
        payload: { availableRooms: 8 },
        maxAttempts: 4,
        nowUtc: t0
      },
      "sync-outage-1"
    );

    // 1) Kesinti başlat
    adapter.setOutage(true, "HTTP 503: Upstream down");
    const run1 = await service.processDueOutboundJobs(mgr, TENANT_A, PROP_A1, t0);
    expect(run1.retried).toBe(1);
    expect(run1.succeeded).toBe(0);

    const jobAfterFail = service.listOutboundJobs(mgr, TENANT_A, PROP_A1)[0]!;
    expect(jobAfterFail.status).toBe("RETRY_WAIT");
    expect(jobAfterFail.attemptCount).toBe(1);
    expect(calculateExponentialBackoffMs(1, 1000, 60_000)).toBe(1000);
    expect(calculateExponentialBackoffMs(2, 1000, 60_000)).toBe(2000);

    // 2) Kesinti biter ve bekleme süresi dolunca senkron kendini toparlar
    adapter.setOutage(false);
    const tAfterBackoff = new Date(t0.getTime() + 1500);
    const run2 = await service.processDueOutboundJobs(mgr, TENANT_A, PROP_A1, tAfterBackoff);
    expect(run2.succeeded).toBe(1);

    const health = service
      .getChannelHealth(mgr, TENANT_A, PROP_A1)
      .find((h) => h.channelCode === "ANATOLIA_CM")!;
    expect(health.status).toBe("HEALTHY");
    expect(health.deadLetterJobs).toBe(0);

    const remote = await adapter.fetchRemoteSnapshot(
      "CM-STD",
      "CM-BAR",
      "STD",
      "BAR",
      "2026-12-28"
    );
    expect(remote?.availableRooms).toBe(8);
  });

  it("Hata kuyruğu (DLQ) ve elle yeniden gönderme akışı çalışır", async () => {
    const { service, adapter, cmConn, mgr } = await setupService();
    const t0 = new Date("2026-12-27T12:00:00Z");

    const job = await service.enqueueOutboundSync(
      mgr,
      {
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        connectionId: cmConn.id,
        syncType: "RATE",
        businessDate: "2026-12-29",
        roomTypeCode: "STD",
        ratePlanCode: "BAR",
        payload: { rateMinor: 495_000, currency: "TRY" },
        maxAttempts: 2,
        nowUtc: t0
      },
      "sync-dlq-1"
    );

    adapter.setOutage(true);
    await service.processDueOutboundJobs(mgr, TENANT_A, PROP_A1, t0);
    await service.processDueOutboundJobs(mgr, TENANT_A, PROP_A1, new Date(t0.getTime() + 2000));

    const dlqJob = service.listOutboundJobs(mgr, TENANT_A, PROP_A1).find((j) => j.id === job.id)!;
    expect(dlqJob.status).toBe("DEAD_LETTER");

    // Kesinti bitti, elle yeniden gönder
    adapter.setOutage(false);
    const resetJob = await service.retryDeadLetterJob(
      mgr,
      TENANT_A,
      PROP_A1,
      dlqJob.id,
      dlqJob.version,
      "retry-dlq-1"
    );
    expect(resetJob.status).toBe("PENDING");

    const recovery = await service.processDueOutboundJobs(
      mgr,
      TENANT_A,
      PROP_A1,
      new Date(t0.getTime() + 5000)
    );
    expect(recovery.succeeded).toBe(1);
  });

  it("İmza doğrulama, sıra dışı (out-of-order) mesaj ve iptal akışı", async () => {
    const { service, mgr } = await setupService();

    // Geçersiz imza reddedilir
    const badSig: InboundReservationPayload = {
      ...buildSignedInbound({ messageId: "msg-bad-sig" }),
      signature: "0000deadbeef"
    };
    const rej = await service.receiveInboundWebhook(mgr, TENANT_A, PROP_A1, badSig);
    expect(rej.status).toBe("REJECTED_SIGNATURE");

    // Sıra 2 (MODIFY) önce gelir -> uygulanır
    const seq2 = buildSignedInbound({
      messageId: "msg-seq-2",
      externalReservationId: "EXT-OOO-1",
      sequenceNumber: 2,
      action: "MODIFY",
      totalAmountMinor: 900_000,
      eventTimestampUtc: "2026-12-27T12:05:00Z"
    });
    const res2 = await service.receiveInboundWebhook(mgr, TENANT_A, PROP_A1, seq2);
    expect(res2.status).toBe("PROCESSED");

    // Sıra 1 (NEW) geç gelir -> STALE_IGNORED, tutarı ezmez
    const seq1 = buildSignedInbound({
      messageId: "msg-seq-1",
      externalReservationId: "EXT-OOO-1",
      sequenceNumber: 1,
      action: "NEW",
      totalAmountMinor: 750_000,
      eventTimestampUtc: "2026-12-27T12:00:00Z"
    });
    const res1 = await service.receiveInboundWebhook(mgr, TENANT_A, PROP_A1, seq1);
    expect(res1.status).toBe("STALE_IGNORED");

    const current = service
      .listReservations(mgr, TENANT_A, PROP_A1)
      .find((r) => r.externalReservationId === "EXT-OOO-1")!;
    expect(current.totalAmountMinor).toBe(900_000);

    // Sıra 3 (CANCEL) -> iptal edilir
    const seq3 = buildSignedInbound({
      messageId: "msg-seq-3",
      externalReservationId: "EXT-OOO-1",
      sequenceNumber: 3,
      action: "CANCEL",
      eventTimestampUtc: "2026-12-27T12:10:00Z"
    });
    await service.receiveInboundWebhook(mgr, TENANT_A, PROP_A1, seq3);
    const cancelled = service
      .listReservations(mgr, TENANT_A, PROP_A1)
      .find((r) => r.externalReservationId === "EXT-OOO-1")!;
    expect(cancelled.status).toBe("CANCELLED");
  });

  it("Periyodik mutabakat PMS ile kanal farkını bulur ve otomatik düzeltir", async () => {
    const { service, adapter, cmConn, mgr } = await setupService();

    adapter.seedRemoteState("CM-STD", "CM-BAR", {
      businessDate: "2026-12-30",
      roomTypeCode: "STD",
      ratePlanCode: "BAR",
      availableRooms: 12,
      rateMinor: 400_000,
      stopSell: false,
      minLos: 1
    });

    const items = await service.runReconciliation(
      mgr,
      TENANT_A,
      PROP_A1,
      cmConn.id,
      [
        {
          businessDate: "2026-12-30",
          roomTypeCode: "STD",
          ratePlanCode: "BAR",
          availableRooms: 9,
          rateMinor: 450_000,
          stopSell: true,
          minLos: 2
        }
      ],
      true
    );

    expect(items.map((i) => i.discrepancyType)).toEqual([
      "INVENTORY_MISMATCH",
      "RATE_MISMATCH",
      "RESTRICTION_MISMATCH"
    ]);
    expect(items.every((i) => i.status === "AUTO_HEALED")).toBe(true);

    await service.processDueOutboundJobs(mgr, TENANT_A, PROP_A1, new Date());
    const healed = await adapter.fetchRemoteSnapshot(
      "CM-STD",
      "CM-BAR",
      "STD",
      "BAR",
      "2026-12-30"
    );
    expect(healed?.availableRooms).toBe(9);
    expect(healed?.rateMinor).toBe(450_000);
    expect(healed?.stopSell).toBe(true);
    expect(healed?.minLos).toBe(2);
  });

  it("Web rezervasyon motoru KVKK onayı ve token zorunlu kılar, 0 komisyonlu net gelir üretir", async () => {
    const { service, mgr } = await setupService();

    await expect(
      service.submitWebBooking({
        tenantId: TENANT_A,
        propertyId: PROP_A1,
        roomTypeCode: "STD",
        ratePlanCode: "BAR",
        checkInDate: "2026-12-28",
        checkOutDate: "2026-12-30",
        adults: 2,
        nightlyBaseRatesMinor: [400_000, 400_000],
        taxRateBps: 1000,
        currency: "TRY",
        guestFullName: "Deniz Kaya",
        guestEmail: "deniz@example.com",
        guestPhone: "+90 555 111 22 33",
        kvkkConsentAccepted: false,
        locale: "tr",
        paymentToken: "tok_web_1234",
        idempotencyKey: "web-no-kvkk"
      })
    ).rejects.toThrow(/KVKK/);

    const ok = await service.submitWebBooking({
      tenantId: TENANT_A,
      propertyId: PROP_A1,
      roomTypeCode: "STD",
      ratePlanCode: "BAR",
      checkInDate: "2026-12-28",
      checkOutDate: "2026-12-30",
      adults: 2,
      nightlyBaseRatesMinor: [400_000, 400_000],
      taxRateBps: 1000,
      currency: "TRY",
      guestFullName: "Deniz Kaya",
      guestEmail: "deniz@example.com",
      guestPhone: "+90 555 111 22 33",
      kvkkConsentAccepted: true,
      locale: "tr",
      paymentToken: "tok_web_1234",
      idempotencyKey: "web-ok-1"
    });

    expect(ok.quote.subtotalMinor).toBe(800_000);
    expect(ok.quote.taxMinor).toBe(80_000);
    expect(ok.quote.totalMinor).toBe(880_000);
    expect(ok.reservation.commissionMinor).toBe(0);

    const netRev = service.getChannelNetRevenue(mgr, TENANT_A, PROP_A1);
    const webRev = netRev.find((r) => r.channelCode === "DIRECT_WEB")!;
    expect(webRev.grossRevenueMinor).toBe(880_000);
    expect(webRev.commissionMinor).toBe(0);
    expect(webRev.netRevenueMinor).toBe(880_000);
  });

  it("Yetki ve kiracı izolasyonu kuralları uygulanır", async () => {
    const { service, cmConn } = await setupService();
    const frontDesk = frontDeskSubject();
    const tenantBManager = managerSubject(TENANT_B, PROP_B1);

    await expect(
      service.enqueueOutboundSync(
        frontDesk,
        {
          tenantId: TENANT_A,
          propertyId: PROP_A1,
          connectionId: cmConn.id,
          syncType: "INVENTORY",
          businessDate: "2026-12-28",
          roomTypeCode: "STD",
          ratePlanCode: "BAR",
          payload: { availableRooms: 5 }
        },
        "fd-denied"
      )
    ).rejects.toThrow();

    expect(() => service.getChannelHealth(tenantBManager, TENANT_A, PROP_A1)).toThrow();
  });
});
