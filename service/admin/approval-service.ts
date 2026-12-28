import {
  applyApprovalRequest,
  createApprovalRequest,
  decideApprovalRequest,
  expireOverdueApproval,
  type CreateApprovalInput,
  type DecideApprovalInput
} from "@/domain/admin/approval";
import type { ApprovalRequest, ApprovalStatus, ApprovalType } from "@/domain/admin/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";

export class InMemoryApprovalService {
  private readonly requestsByTenant = new Map<UUID, ApprovalRequest[]>();

  constructor(private readonly auditStore: InMemoryAuditStore) {}

  seed(requests: readonly ApprovalRequest[]): void {
    for (const req of requests) {
      const list = this.requestsByTenant.get(req.tenantId) ?? [];
      list.push(req);
      this.requestsByTenant.set(req.tenantId, list);
    }
  }

  listRequests(
    subject: AuthSubject,
    tenantId: UUID,
    filters?: { propertyId?: UUID; status?: ApprovalStatus; type?: ApprovalType }
  ): readonly ApprovalRequest[] {
    assertCan(subject, PERMISSIONS.ADMIN_APPROVAL_READ, {
      tenantId,
      propertyId: filters?.propertyId ?? subject.propertyId
    });

    const list = this.requestsByTenant.get(tenantId) ?? [];
    return list.filter((r) => {
      if (filters?.propertyId && r.propertyId !== filters.propertyId) return false;
      if (filters?.status && r.status !== filters.status) return false;
      if (filters?.type && r.type !== filters.type) return false;
      return true;
    });
  }

  createRequest(
    subject: AuthSubject,
    input: CreateApprovalInput,
    meta: { ipAddress: string; userAgent: string }
  ): ApprovalRequest {
    assertCan(subject, PERMISSIONS.ADMIN_APPROVAL_CREATE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId
    });

    const req = createApprovalRequest(input);
    const list = this.requestsByTenant.get(input.tenantId) ?? [];
    list.push(req);
    this.requestsByTenant.set(input.tenantId, list);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.approval.requested",
      resourceType: "approval_request",
      resourceId: req.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: { type: req.type, status: req.status, amountMinor: req.amountMinor },
      createdAt: req.createdAt
    });

    return req;
  }

  decideRequest(
    subject: AuthSubject,
    tenantId: UUID,
    requestId: UUID,
    decision: DecideApprovalInput,
    meta: { ipAddress: string; userAgent: string }
  ): ApprovalRequest {
    const list = this.requestsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((r) => r.id === requestId);
    if (idx === -1) {
      throw new Error("Onay talebi bulunamadı.");
    }

    const current = list[idx]!;
    assertCan(subject, PERMISSIONS.ADMIN_APPROVAL_DECIDE, {
      tenantId,
      propertyId: current.propertyId,
      amountMinor: current.amountMinor ?? undefined
    });

    const next = decideApprovalRequest(current, decision);
    list[idx] = next;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: current.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action:
        decision.decision === "APPROVE" ? "admin.approval.approved" : "admin.approval.rejected",
      resourceType: "approval_request",
      resourceId: requestId,
      reason: decision.reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: {
        status: next.status,
        version: next.version,
        approverUserId: next.approverUserId
      },
      createdAt: next.decidedAt ?? new Date()
    });

    return next;
  }

  applyRequest(
    subject: AuthSubject,
    tenantId: UUID,
    requestId: UUID,
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): ApprovalRequest {
    const list = this.requestsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((r) => r.id === requestId);
    if (idx === -1) {
      throw new Error("Onay talebi bulunamadı.");
    }

    const current = list[idx]!;
    assertCan(subject, PERMISSIONS.ADMIN_APPROVAL_DECIDE, {
      tenantId,
      propertyId: current.propertyId
    });

    const applied = applyApprovalRequest(current, now);
    list[idx] = applied;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: current.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "admin.approval.applied",
      resourceType: "approval_request",
      resourceId: requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status },
      afterState: { status: applied.status, appliedAt: applied.appliedAt?.toISOString() },
      createdAt: now
    });

    return applied;
  }

  sweepExpired(tenantId: UUID, now = new Date()): number {
    const list = this.requestsByTenant.get(tenantId) ?? [];
    let expiredCount = 0;
    for (let i = 0; i < list.length; i += 1) {
      const current = list[i]!;
      const next = expireOverdueApproval(current, now);
      if (next.status !== current.status) {
        list[i] = next;
        expiredCount += 1;
      }
    }
    return expiredCount;
  }
}
