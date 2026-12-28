import type { UUID } from "@/domain/shared/types";
import {
  ROLE_TEMPLATES,
  type AbacCondition,
  type PermissionCode,
  type RolePermissionGrant,
  type RoleTemplateCode
} from "./permissions";

export interface AuthSubject {
  readonly userId: UUID;
  readonly tenantId: UUID;
  readonly propertyId?: UUID;
  readonly activePropertyId?: UUID;
  readonly departmentId: UUID | null;
  readonly activeShiftId?: UUID | null;
  readonly hasActiveShift?: boolean;
  readonly roleCode?: string;
  readonly role?: string;
  readonly grants?: readonly RolePermissionGrant[];
  readonly isActive?: boolean;
  readonly mfaVerified?: boolean;
  readonly mfaRequired?: boolean;
}

export interface AuthResource {
  readonly tenantId?: UUID;
  readonly propertyId?: UUID;
  readonly departmentId?: UUID | null;
  readonly amountMinor?: number;
}

export interface AuthorizationDecision {
  readonly allowed: boolean;
  readonly reason: string;
}

const PERMISSION_FORMAT_REGEX = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;

export function isValidPermissionCode(action: string): action is PermissionCode {
  return PERMISSION_FORMAT_REGEX.test(action);
}

function evaluateAbacConditions(
  subject: AuthSubject,
  conditions: AbacCondition | undefined,
  resource: AuthResource
): AuthorizationDecision {
  if (!conditions) {
    return { allowed: true, reason: "ALLOWED" };
  }

  if (conditions.requireSameProperty && resource.propertyId !== undefined) {
    const subjectPropertyId = subject.propertyId ?? subject.activePropertyId;
    if (resource.propertyId !== subjectPropertyId) {
      return { allowed: false, reason: "ABAC_PROPERTY_MISMATCH" };
    }
  }

  if (conditions.requireSameDepartment) {
    if (
      !subject.departmentId ||
      !resource.departmentId ||
      subject.departmentId !== resource.departmentId
    ) {
      return { allowed: false, reason: "ABAC_DEPARTMENT_MISMATCH" };
    }
  }

  if (conditions.requireActiveShift && !subject.activeShiftId && !subject.hasActiveShift) {
    return { allowed: false, reason: "ABAC_ACTIVE_SHIFT_REQUIRED" };
  }

  if (conditions.maxAmountMinor !== undefined && resource.amountMinor !== undefined) {
    if (resource.amountMinor > conditions.maxAmountMinor) {
      return { allowed: false, reason: "ABAC_AMOUNT_LIMIT_EXCEEDED" };
    }
  }

  return { allowed: true, reason: "ALLOWED" };
}

/**
 * Tek merkezi RBAC + ABAC yetkilendirme fonksiyonu.
 * Tüm servis uç noktalarında zorunludur; istemci tarafı buton gizleme yetki sayılmaz.
 */
export function evaluateCan(
  subject: AuthSubject,
  action: PermissionCode,
  resource: AuthResource = {}
): AuthorizationDecision {
  if (subject.isActive === false) {
    return { allowed: false, reason: "SUBJECT_INACTIVE" };
  }

  if (!isValidPermissionCode(action)) {
    return { allowed: false, reason: "INVALID_PERMISSION_FORMAT" };
  }

  if (resource.tenantId !== undefined && resource.tenantId !== subject.tenantId) {
    return { allowed: false, reason: "TENANT_ISOLATION_DENIED" };
  }

  const effectiveRole = subject.roleCode ?? subject.role ?? "";
  const effectiveGrants =
    subject.grants ?? ROLE_TEMPLATES[effectiveRole as RoleTemplateCode]?.grants ?? [];
  const matchingGrants = effectiveGrants.filter((g) => g.permission === action);
  if (matchingGrants.length === 0) {
    return { allowed: false, reason: "RBAC_PERMISSION_MISSING" };
  }

  let lastDenialReason = "ABAC_CONDITION_FAILED";
  for (const grant of matchingGrants) {
    const decision = evaluateAbacConditions(subject, grant.conditions, resource);
    if (decision.allowed) {
      return decision;
    }
    lastDenialReason = decision.reason;
  }

  return { allowed: false, reason: lastDenialReason };
}

export function can(
  subject: AuthSubject,
  action: PermissionCode,
  resource: AuthResource = {}
): boolean {
  return evaluateCan(subject, action, resource).allowed;
}

export function assertCan(
  subject: AuthSubject,
  action: PermissionCode,
  resource: AuthResource = {}
): void {
  const decision = evaluateCan(subject, action, resource);
  if (!decision.allowed) {
    const error = new Error(`Yetkisiz işlem (${action}): ${decision.reason}`);
    Object.assign(error, {
      name: "ForbiddenError",
      code: "FORBIDDEN",
      statusCode: 403,
      reason: decision.reason
    });
    throw error;
  }
}
