import { z } from "zod";

export const appEnvSchema = z.enum(["development", "staging", "production"]);
export type AppEnv = z.infer<typeof appEnvSchema>;

const envSchema = z.object({
  APP_ENV: appEnvSchema.default("development"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.string().min(1).optional(),
  AUTH_SECRET: z.string().min(16).optional()
});

export type EnvConfig = z.infer<typeof envSchema>;

/**
 * Ortam değişkenlerini doğrular ve tip güvenli yapılandırma döndürür.
 * Production ve staging ortamlarında gizli anahtarların boş bırakılmasını engeller.
 */
export function parseEnv(rawEnv: Record<string, string | undefined> = process.env): EnvConfig {
  const parsed = envSchema.parse(rawEnv);

  if (parsed.APP_ENV === "staging" || parsed.APP_ENV === "production") {
    if (!parsed.DATABASE_URL) {
      throw new Error(`${parsed.APP_ENV} ortamında DATABASE_URL zorunludur.`);
    }
    if (!parsed.AUTH_SECRET || parsed.AUTH_SECRET.startsWith("change-me")) {
      throw new Error(`${parsed.APP_ENV} ortamında güvenli AUTH_SECRET zorunludur.`);
    }
  }

  return parsed;
}
