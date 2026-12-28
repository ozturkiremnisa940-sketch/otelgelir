import type {
  AlertEvent,
  AlertRule,
  BackupRestoreDrill,
  DataGovernanceRecord,
  PenTestFinding,
  SecretScanFinding,
  SecurityHeaderEntry,
  SloMeasurement,
  SloTarget,
  ThreatAssessment
} from "./types";

export const DEFAULT_SLO_TARGET: SloTarget = {
  maxApiP95Ms: 500,
  minAvailabilityPct: 99.9,
  maxRpoMinutes: 15,
  maxRtoMinutes: 120
};

/**
 * OWASP güvenlik başlıkları listesini üretir.
 */
export function buildDefaultSecurityHeaders(): readonly SecurityHeaderEntry[] {
  return [
    {
      header: "Content-Security-Policy",
      value:
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      owaspControl: "A03/A05 XSS & Clickjacking"
    },
    {
      header: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
      owaspControl: "A02 Cryptographic Failures (TLS)"
    },
    {
      header: "X-Frame-Options",
      value: "DENY",
      owaspControl: "A05 Clickjacking"
    },
    {
      header: "X-Content-Type-Options",
      value: "nosniff",
      owaspControl: "A05 MIME Sniffing"
    },
    {
      header: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
      owaspControl: "A01/A05 Referrer Leakage"
    },
    {
      header: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=()",
      owaspControl: "A05 Least Privilege Browser API"
    }
  ];
}

/**
 * STRIDE tehdit modeli ve sızma testi bulgularında açık CRITICAL/HIGH risk olup olmadığını denetler.
 */
export function evaluateSecurityPosture(
  threats: readonly ThreatAssessment[],
  pentestFindings: readonly PenTestFinding[]
): {
  readonly openCriticalCount: number;
  readonly openHighCount: number;
  readonly mitigatedThreatCount: number;
  readonly blockedPentestCount: number;
  readonly acceptancePassed: boolean;
} {
  const openCriticalThreats = threats.filter(
    (t) => t.status === "OPEN" && t.severity === "CRITICAL"
  ).length;
  const openHighThreats = threats.filter(
    (t) => t.status === "OPEN" && t.severity === "HIGH"
  ).length;
  const openCriticalPentest = pentestFindings.filter(
    (f) => f.status === "OPEN" && f.severity === "CRITICAL"
  ).length;
  const openHighPentest = pentestFindings.filter(
    (f) => f.status === "OPEN" && f.severity === "HIGH"
  ).length;

  const openCriticalCount = openCriticalThreats + openCriticalPentest;
  const openHighCount = openHighThreats + openHighPentest;

  return {
    openCriticalCount,
    openHighCount,
    mitigatedThreatCount: threats.filter((t) => t.status === "MITIGATED").length,
    blockedPentestCount: pentestFindings.filter(
      (f) => f.status === "BLOCKED" || f.status === "REMEDIATED"
    ).length,
    acceptancePassed: openCriticalCount === 0 && openHighCount === 0
  };
}

const SECRET_PATTERNS: ReadonlyArray<{
  readonly name: string;
  readonly regex: RegExp;
  readonly severity: "HIGH" | "CRITICAL";
}> = [
  { name: "AWS Access Key", regex: /AKIA[0-9A-Z]{16}/g, severity: "CRITICAL" },
  {
    name: "Private Key Header",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
    severity: "CRITICAL"
  },
  {
    name: "Postgres Credential URI",
    regex: /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]{6,}@/gi,
    severity: "HIGH"
  },
  {
    name: "Hardcoded Secret Assignment",
    regex:
      /(?:AUTH_SECRET|API_SECRET|JWT_SECRET|HMAC_SECRET)\s*[:=]\s*["'](?![\s*<])[^"']{12,}["']/gi,
    severity: "HIGH"
  }
];

/**
 * Kaynak kod veya yapılandırma metninde unutulmuş gizli anahtarları tarar; bulguları maskeler.
 */
export function scanTextForSecrets(content: string): readonly SecretScanFinding[] {
  const findings: SecretScanFinding[] = [];
  const lines = content.split(/\r?\n/);

  lines.forEach((lineText, idx) => {
    for (const pattern of SECRET_PATTERNS) {
      pattern.regex.lastIndex = 0;
      const match = pattern.regex.exec(lineText);
      if (match) {
        const raw = match[0];
        const maskedPreview =
          raw.length <= 8 ? "***" : `${raw.slice(0, 4)}***${raw.slice(raw.length - 4)}`;
        findings.push({
          line: idx + 1,
          patternName: pattern.name,
          maskedPreview,
          severity: pattern.severity
        });
      }
    }
  });

  return findings;
}

/**
 * API gecikme örneklerinden SLO uyumluluğunu (p95 < 500ms, erişilebilirlik >= %99.9) hesaplar.
 */
export function evaluateSloCompliance(
  endpointGroup: string,
  latenciesMs: readonly number[],
  failedRequests: number,
  target: SloTarget = DEFAULT_SLO_TARGET
): SloMeasurement {
  const totalRequests = latenciesMs.length;
  if (totalRequests === 0) {
    return {
      endpointGroup,
      p50Ms: 0,
      p95Ms: 0,
      p99Ms: 0,
      totalRequests: 0,
      failedRequests: 0,
      availabilityPct: 100,
      compliant: true
    };
  }

  const sorted = [...latenciesMs].sort((a, b) => a - b);
  const percentile = (p: number) => {
    const index = Math.min(
      sorted.length - 1,
      Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
    );
    return sorted[index] ?? 0;
  };

  const p50Ms = percentile(50);
  const p95Ms = percentile(95);
  const p99Ms = percentile(99);
  const boundedFailed = Math.min(totalRequests, Math.max(0, failedRequests));
  const availabilityPct = Number(
    (((totalRequests - boundedFailed) / totalRequests) * 100).toFixed(3)
  );
  const compliant = p95Ms < target.maxApiP95Ms && availabilityPct >= target.minAvailabilityPct;

  return {
    endpointGroup,
    p50Ms,
    p95Ms,
    p99Ms,
    totalRequests,
    failedRequests: boundedFailed,
    availabilityPct,
    compliant
  };
}

/**
 * Alarm kurallarını gözlemlenen metriklerle karşılaştırır.
 */
export function evaluateAlerts(
  rules: readonly AlertRule[],
  observations: Readonly<Partial<Record<AlertRule["metric"], number>>>,
  nowUtc: string
): readonly AlertEvent[] {
  const events: AlertEvent[] = [];
  for (const rule of rules) {
    const value = observations[rule.metric];
    if (value === undefined) continue;
    const triggered = rule.comparator === "GT" ? value > rule.threshold : value < rule.threshold;
    if (triggered) {
      events.push({
        ruleId: rule.id,
        ruleName: rule.name,
        observedValue: value,
        threshold: rule.threshold,
        severity: rule.severity,
        triggeredAtUtc: nowUtc
      });
    }
  }
  return events;
}

/**
 * Yedekleme ve restore tatbikatının RPO <= 15 dk ve RTO <= 2 saat (120 dk) hedeflerini doğrulamasını kontrol eder.
 */
export function evaluateBackupRpoRto(
  rpoMinutes: number,
  rtoMinutes: number,
  target: SloTarget = DEFAULT_SLO_TARGET
): {
  readonly rpoPassed: boolean;
  readonly rtoPassed: boolean;
  readonly passed: boolean;
} {
  const rpoPassed = rpoMinutes >= 0 && rpoMinutes <= target.maxRpoMinutes;
  const rtoPassed = rtoMinutes >= 0 && rtoMinutes <= target.maxRtoMinutes;
  return {
    rpoPassed,
    rtoPassed,
    passed: rpoPassed && rtoPassed
  };
}

/**
 * Restore tatbikatı için süre ve RPO/RTO özet raporu üretir.
 */
export function formatRestoreDrillSummary(drill: BackupRestoreDrill): string {
  const check = evaluateBackupRpoRto(drill.rpoMinutes, drill.rtoMinutes);
  return `Tatbikat ${drill.status} (${check.passed ? "RPO/RTO UYUMLU" : "HEDEF AŞIMI"}): Süre ${drill.durationSeconds} sn, RPO ${drill.rpoMinutes} dk, RTO ${drill.rtoMinutes} dk, Doğrulanan kayıt: ${drill.verifiedRecordsCount}`;
}

/**
 * KVKK Madde 12/5 uyarınca veri ihlali tespitinden itibaren 72 saatlik bildirim son tarihini hesaplar.
 */
export function calculateKvkkNotificationDeadline(detectedAtUtc: string): {
  readonly deadlineUtc: string;
  readonly hoursLimit: 72;
} {
  const detectedMs = Date.parse(detectedAtUtc);
  if (Number.isNaN(detectedMs)) {
    throw new Error(`Geçersiz tarih formatı: ${detectedAtUtc}`);
  }
  const deadlineMs = detectedMs + 72 * 60 * 60 * 1000;
  return {
    deadlineUtc: new Date(deadlineMs).toISOString(),
    hoursLimit: 72
  };
}

/**
 * Veri varlığının saklama süresine göre imha veya yasal saklama durumunu belirler.
 */
export function evaluateDataRetentionStatus(
  record: DataGovernanceRecord,
  referenceUtc: string
): "LEGAL_HOLD" | "DUE_FOR_PURGE" | "ACTIVE_RETENTION" {
  if (record.legalHold) {
    return "LEGAL_HOLD";
  }
  const baseline = record.lastPurgedAtUtc ?? record.nextReviewAtUtc;
  const baselineMs = Date.parse(baseline);
  const refMs = Date.parse(referenceUtc);
  if (
    !Number.isNaN(baselineMs) &&
    !Number.isNaN(refMs) &&
    refMs >= Date.parse(record.nextReviewAtUtc)
  ) {
    return "DUE_FOR_PURGE";
  }
  return "ACTIVE_RETENTION";
}
