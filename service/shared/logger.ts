import pino, { type Logger } from "pino";

const REDACT_PATHS = [
  "password",
  "token",
  "authSecret",
  "authorization",
  "cookie",
  "cardNumber",
  "tcKimlik",
  "passportNo",
  "email",
  "phone",
  "*.password",
  "*.token",
  "*.email",
  "*.phone"
];

/**
 * Kişisel veri (PII) ve gizli anahtarları maskeleyen yapılandırılmış JSON logger üretir.
 */
export function createLogger(
  name = "otel-platform",
  level = process.env.LOG_LEVEL ?? "info"
): Logger {
  return pino({
    name,
    level,
    redact: {
      paths: REDACT_PATHS,
      censor: "[REDACTED]"
    },
    base: {
      env: process.env.APP_ENV ?? "development"
    },
    timestamp: pino.stdTimeFunctions.isoTime
  });
}

export const logger = createLogger();
