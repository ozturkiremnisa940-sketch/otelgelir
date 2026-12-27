import { parseEnv } from "./env";

export interface HealthStatus {
  status: "ok";
  service: string;
  env: string;
  timestamp: string;
  uptimeSeconds: number;
}

/**
 * Uygulamanın çalışma durumunu ve ortam bilgisini döndürür.
 */
export function getHealthStatus(now: Date = new Date()): HealthStatus {
  const env = parseEnv();

  return {
    status: "ok",
    service: "otel-platform",
    env: env.APP_ENV,
    timestamp: now.toISOString(),
    uptimeSeconds: Math.floor(process.uptime())
  };
}
