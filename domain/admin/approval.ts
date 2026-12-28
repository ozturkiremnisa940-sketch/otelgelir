import type { CurrencyCode, UUID } from "@/domain/shared/types";
import type { ApprovalRequest, ApprovalType } from "./types";

export interface CreateApprovalInput {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly type: ApprovalType;
  readonly title: string;
  readonly description: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly requesterUserId: UUID;
  readonly requesterName: string;
  readonly amountMinor?: number | null;
  readonly currency?: CurrencyCode;
  readonly payload?: Record<string, unknown>;
  readonly ttlMinutes?: number;
  readonly now?: Date;
}

export interface DecideApprovalInput {
  readonly approverUserId: UUID;
  readonly approverName: string;
  readonly decision: "APPROVE" | "REJECT";
  readonly reason: string;
  readonly now?: Date;
}

export const APPROVAL_TYPE_LABELS: Record<ApprovalType, { tr: string; en: string }> = {
  PRICE_CHANGE: { tr: "Fiyat Değişikliği", en: "Price Change" },
  FOLIO_OVERRIDE: { tr: "Folio Düzeltme (Override)", en: "Folio Override" },
  REFUND: { tr: "İade Onayı", en: "Refund Approval" },
  INVENTORY_VARIANCE: { tr: "Sayım Farkı Onayı", en: "Inventory Variance" },
  PAYMENT: { tr: "Ödeme Onayı", en: "Payment Approval" }
};

export function createApprovalRequest(input: CreateApprovalInput): ApprovalRequest {
  const now = input.now ?? new Date();
  const ttlMinutes = input.ttlMinutes ?? 240;
  if (ttlMinutes <= 0) {
    throw new Error("Onay süresi 0 dakikadan büyük olmalıdır.");
  }
  if (!input.title.trim()) {
    throw new Error("Onay başlığı boş olamaz.");
  }

  return {
    id: input.id,
    tenantId: input.tenantId,
    propertyId: input.propertyId,
    type: input.type,
    status: "PENDING",
    title: input.title.trim(),
    description: input.description.trim(),
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    requesterUserId: input.requesterUserId,
    requesterName: input.requesterName,
    approverUserId: null,
    approverName: null,
    amountMinor: input.amountMinor ?? null,
    currency: input.currency ?? "TRY",
    payload: input.payload ?? {},
    decisionReason: null,
    expiresAt: new Date(now.getTime() + ttlMinutes * 60_000),
    decidedAt: null,
    appliedAt: null,
    createdAt: now,
    version: 1
  };
}

/**
 * Genel onay motoru kuralı:
 * - Kendi talebini onaylayamaz / reddedemez.
 * - Süresi dolmuş talep EXPIRED olur ve onaylanamaz.
 * - Yalnızca PENDING durumundaki talepler karara bağlanabilir.
 */
export function decideApprovalRequest(
  request: ApprovalRequest,
  input: DecideApprovalInput
): ApprovalRequest {
  const now = input.now ?? new Date();

  if (request.requesterUserId === input.approverUserId) {
    throw new Error(
      "SELF_APPROVAL_FORBIDDEN: Kullanıcı kendi oluşturduğu talebi onaylayamaz veya reddedemez."
    );
  }

  if (request.status !== "PENDING") {
    throw new Error(
      `INVALID_APPROVAL_STATE: Talep '${request.status}' durumunda, karar verilemez.`
    );
  }

  if (now.getTime() > request.expiresAt.getTime()) {
    throw new Error("APPROVAL_EXPIRED: Onay talebinin süresi dolmuştur.");
  }

  if (!input.reason || input.reason.trim().length < 5) {
    throw new Error("DECISION_REASON_REQUIRED: Karar gerekçesi en az 5 karakter olmalıdır.");
  }

  return {
    ...request,
    status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED",
    approverUserId: input.approverUserId,
    approverName: input.approverName,
    decisionReason: input.reason.trim(),
    decidedAt: now,
    version: request.version + 1
  };
}

export function applyApprovalRequest(request: ApprovalRequest, now = new Date()): ApprovalRequest {
  if (request.status === "APPLIED") {
    return request;
  }
  if (request.status !== "APPROVED") {
    throw new Error(
      `INVALID_APPLY_STATE: Yalnızca 'APPROVED' talepler uygulanabilir (mevcut: ${request.status}).`
    );
  }
  return {
    ...request,
    status: "APPLIED",
    appliedAt: now,
    version: request.version + 1
  };
}

export function expireOverdueApproval(request: ApprovalRequest, now = new Date()): ApprovalRequest {
  if (request.status !== "PENDING") {
    return request;
  }
  if (now.getTime() <= request.expiresAt.getTime()) {
    return request;
  }
  return {
    ...request,
    status: "EXPIRED",
    version: request.version + 1
  };
}
