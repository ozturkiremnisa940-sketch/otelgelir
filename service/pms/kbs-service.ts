import { buildKbsPayload } from "@/domain/pms/front-desk";
import type {
  CheckInIdentityInfo,
  GuestProfile,
  KbsSubmission,
  KbsSubmissionType,
  Reservation
} from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";

export interface KbsAdapterResult {
  readonly accepted: boolean;
  readonly externalReference: string | null;
  readonly errorMessage: string | null;
}

export interface KbsAdapter {
  send(payload: ReturnType<typeof buildKbsPayload>): KbsAdapterResult;
}

export class SimulatedKbsAdapter implements KbsAdapter {
  private shouldFailNext = false;

  setFailNext(fail: boolean): void {
    this.shouldFailNext = fail;
  }

  send(payload: ReturnType<typeof buildKbsPayload>): KbsAdapterResult {
    if (this.shouldFailNext) {
      this.shouldFailNext = false;
      return {
        accepted: false,
        externalReference: null,
        errorMessage: "KBS servisi geçici olarak yanıt vermedi (simülasyon)."
      };
    }
    return {
      accepted: true,
      externalReference: `KBS-${payload.propertyCode}-${payload.confirmationCode}-${payload.submissionType}`,
      errorMessage: null
    };
  }
}

export class InMemoryKbsService {
  private readonly submissionsByTenant = new Map<UUID, KbsSubmission[]>();

  constructor(
    private readonly adapter: KbsAdapter,
    private readonly auditStore: InMemoryAuditStore
  ) {}

  listSubmissions(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID
  ): readonly KbsSubmission[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.submissionsByTenant.get(tenantId) ?? []).filter(
      (s) => s.propertyId === propertyId
    );
  }

  submit(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly propertyCode: string;
      readonly reservation: Reservation;
      readonly guest: GuestProfile;
      readonly roomNumber: string;
      readonly submissionType: KbsSubmissionType;
      readonly identity: CheckInIdentityInfo;
    },
    meta: { ipAddress: string; userAgent: string }
  ): KbsSubmission {
    assertCan(subject, PERMISSIONS.PMS_KBS_SUBMIT, {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      requireActiveShift: true
    } as never);

    return this.submitInternal(subject.userId, params, meta);
  }

  submitInternal(
    actorUserId: UUID,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly propertyCode: string;
      readonly reservation: Reservation;
      readonly guest: GuestProfile;
      readonly roomNumber: string;
      readonly submissionType: KbsSubmissionType;
      readonly identity: CheckInIdentityInfo;
    },
    meta: { ipAddress: string; userAgent: string }
  ): KbsSubmission {
    const payload = buildKbsPayload({
      propertyCode: params.propertyCode,
      reservation: params.reservation,
      guest: params.guest,
      roomNumber: params.roomNumber,
      submissionType: params.submissionType,
      identity: params.identity
    });

    const result = this.adapter.send(payload);
    const now = new Date();
    const record: KbsSubmission = {
      id: crypto.randomUUID(),
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      reservationId: params.reservation.id,
      guestId: params.guest.id,
      roomNumber: params.roomNumber,
      submissionType: params.submissionType,
      status: result.accepted ? "ACKNOWLEDGED" : "FAILED",
      idType: payload.idType,
      idNumberMasked: payload.idNumberMasked,
      payloadSummary: payload,
      externalReference: result.externalReference,
      errorMessage: result.errorMessage,
      submittedAt: result.accepted ? now : null,
      createdAt: now,
      version: 1
    };

    const list = this.submissionsByTenant.get(params.tenantId) ?? [];
    list.push(record);
    this.submissionsByTenant.set(params.tenantId, list);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      actorUserId,
      actorType: "USER",
      action: result.accepted ? "pms.kbs.submitted" : "pms.kbs.failed",
      resourceType: "kbs_submission",
      resourceId: record.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: {
        reservationId: record.reservationId,
        submissionType: record.submissionType,
        status: record.status,
        externalReference: record.externalReference
      },
      createdAt: now
    });

    return record;
  }

  retrySubmission(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    submissionId: UUID,
    meta: { ipAddress: string; userAgent: string }
  ): KbsSubmission {
    assertCan(subject, PERMISSIONS.PMS_KBS_SUBMIT, { tenantId, propertyId });
    const list = this.submissionsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((s) => s.id === submissionId && s.propertyId === propertyId);
    if (idx === -1) {
      throw new Error("KBS gönderim kaydı bulunamadı.");
    }
    const current = list[idx]!;
    const result = this.adapter.send(
      current.payloadSummary as unknown as ReturnType<typeof buildKbsPayload>
    );
    const now = new Date();
    const updated: KbsSubmission = {
      ...current,
      status: result.accepted ? "ACKNOWLEDGED" : "FAILED",
      externalReference: result.externalReference,
      errorMessage: result.errorMessage,
      submittedAt: result.accepted ? now : current.submittedAt,
      version: current.version + 1
    };
    list[idx] = updated;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.kbs.retried",
      resourceType: "kbs_submission",
      resourceId: updated.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: { status: updated.status, version: updated.version },
      createdAt: now
    });

    return updated;
  }
}
