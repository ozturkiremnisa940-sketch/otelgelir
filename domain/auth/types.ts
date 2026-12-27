import type { CurrencyCode, RoundingMode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";

export interface PropertySettingsValue {
  readonly timeZone: string;
  readonly currency: CurrencyCode;
  readonly defaultLocale: "tr" | "en";
  readonly taxRateBps: number;
  readonly roundingMode: RoundingMode;
  readonly checkInTime: string; // HH:mm
  readonly checkOutTime: string; // HH:mm
  readonly businessDayCutoffHour: number; // 0-23
  readonly effectiveFrom: Date;
}

export interface SessionInfo {
  readonly id: UUID;
  readonly userId: UUID;
  readonly tenantId: UUID;
  readonly activePropertyId: UUID;
  readonly ipAddress: string;
  readonly userAgent: string;
  readonly mfaVerified: boolean;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

export interface ShiftSwitchRequest {
  readonly deviceId: UUID;
  readonly deviceToken: string;
  readonly userId: UUID;
  readonly pin: string;
}

export interface PlatformAccessGrantRequest {
  readonly platformAdminId: UUID;
  readonly targetTenantId: UUID;
  readonly targetPropertyId: UUID;
  readonly reason: string;
  readonly durationMinutes: number;
}
