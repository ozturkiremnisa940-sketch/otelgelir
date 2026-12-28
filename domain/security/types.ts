export type StrideCategory =
  | "SPOOFING"
  | "TAMPERING"
  | "REPUDIATION"
  | "INFORMATION_DISCLOSURE"
  | "DENIAL_OF_SERVICE"
  | "ELEVATION_OF_PRIVILEGE";

export type ThreatSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type ThreatStatus = "MITIGATED" | "ACCEPTED" | "OPEN";

export interface ThreatAssessment {
  readonly id: string;
  readonly category: StrideCategory;
  readonly title: string;
  readonly affectedSurface: string;
  readonly severity: ThreatSeverity;
  readonly status: ThreatStatus;
  readonly mitigationControl: string;
  readonly verifiedByTest: string;
}

export interface PenTestFinding {
  readonly id: string;
  readonly vector: string;
  readonly severity: ThreatSeverity;
  readonly status: "BLOCKED" | "REMEDIATED" | "OPEN";
  readonly evidence: string;
}

export interface SecurityHeaderEntry {
  readonly header: string;
  readonly value: string;
  readonly owaspControl: string;
}

export interface SecretScanFinding {
  readonly line: number;
  readonly patternName: string;
  readonly maskedPreview: string;
  readonly severity: "HIGH" | "CRITICAL";
}

export interface SecretKeyVersion {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly keyAlias: string;
  readonly version: number;
  readonly algorithm: "AES-256-GCM" | "HMAC-SHA256";
  readonly status: "ACTIVE" | "ROTATED" | "REVOKED";
  readonly createdAtUtc: string;
  readonly rotatedAtUtc: string | null;
  readonly expiresAtUtc: string;
}

export interface EncryptedEnvelope {
  readonly keyAlias: string;
  readonly keyVersion: number;
  readonly algorithm: "AES-256-GCM";
  readonly ivBase64: string;
  readonly authTagBase64: string;
  readonly ciphertextBase64: string;
}

export interface SloTarget {
  readonly maxApiP95Ms: number;
  readonly minAvailabilityPct: number;
  readonly maxRpoMinutes: number;
  readonly maxRtoMinutes: number;
}

export interface SloMeasurement {
  readonly endpointGroup: string;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly p99Ms: number;
  readonly totalRequests: number;
  readonly failedRequests: number;
  readonly availabilityPct: number;
  readonly compliant: boolean;
}

export interface AlertRule {
  readonly id: string;
  readonly name: string;
  readonly metric:
    | "API_P95_MS"
    | "AVAILABILITY_PCT"
    | "ERROR_RATE_PCT"
    | "BACKUP_RPO_MIN"
    | "FAILED_LOGINS";
  readonly threshold: number;
  readonly comparator: "GT" | "LT";
  readonly severity: "WARN" | "CRITICAL";
}

export interface AlertEvent {
  readonly ruleId: string;
  readonly ruleName: string;
  readonly observedValue: number;
  readonly threshold: number;
  readonly severity: "WARN" | "CRITICAL";
  readonly triggeredAtUtc: string;
}

export interface BackupRestoreDrill {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly backupId: string;
  readonly backupType: "FULL" | "WAL_PITR";
  readonly pointInTimeUtc: string;
  readonly rpoMinutes: number;
  readonly rtoMinutes: number;
  readonly durationSeconds: number;
  readonly verifiedRecordsCount: number;
  readonly status: "PASSED" | "FAILED";
  readonly executedByUserId: string;
  readonly executedAtUtc: string;
  readonly reportSummary: string;
}

export type IncidentSeverity = "SEV1" | "SEV2" | "SEV3" | "SEV4";
export type IncidentStatus = "DETECTED" | "CONTAINED" | "ERADICATED" | "RECOVERED" | "CLOSED";

export interface SecurityIncident {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly title: string;
  readonly severity: IncidentSeverity;
  readonly status: IncidentStatus;
  readonly detectedAtUtc: string;
  readonly kvkkBreachNotificationRequired: boolean;
  readonly kvkkDeadlineUtc: string | null;
  readonly kvkkNotifiedAtUtc: string | null;
  readonly containmentNotes: string;
  readonly version: number;
}

export type DataClassificationLevel = "PUBLIC" | "INTERNAL" | "CONFIDENTIAL" | "RESTRICTED_PII";

export interface DataGovernanceRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly propertyId: string;
  readonly assetName: string;
  readonly classification: DataClassificationLevel;
  readonly ownerRole: string;
  readonly retentionDays: number;
  readonly destructionMethod: "CRYPTO_SHRED" | "ANONYMIZE" | "HARD_DELETE_AFTER_LEGAL_HOLD";
  readonly legalHold: boolean;
  readonly lastPurgedAtUtc: string | null;
  readonly nextReviewAtUtc: string;
}
