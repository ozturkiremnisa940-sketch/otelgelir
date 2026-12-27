import { describe, expect, it } from "vitest";
import { getHealthStatus } from "@/service/shared/health";
import { parseEnv } from "@/service/shared/env";

describe("health service", () => {
  it("geçerli sağlık durumu döndürür", () => {
    const fixedDate = new Date("2026-12-27T12:00:00.000Z");
    const result = getHealthStatus(fixedDate);

    expect(result.status).toBe("ok");
    expect(result.service).toBe("otel-platform");
    expect(result.timestamp).toBe("2026-12-27T12:00:00.000Z");
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});

describe("env parser", () => {
  it("varsayılan olarak development ortamını seçer", () => {
    const env = parseEnv({});
    expect(env.APP_ENV).toBe("development");
    expect(env.LOG_LEVEL).toBe("info");
  });

  it("production ortamında DATABASE_URL ve AUTH_SECRET zorunlu kılar", () => {
    expect(() =>
      parseEnv({
        APP_ENV: "production"
      })
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      parseEnv({
        APP_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
        AUTH_SECRET: "change-me-in-local-env-at-least-32-chars"
      })
    ).toThrow(/AUTH_SECRET/);
  });

  it("geçerli staging ortamını kabul eder", () => {
    const env = parseEnv({
      APP_ENV: "staging",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
      AUTH_SECRET: "super-secure-staging-secret-key-12345"
    });

    expect(env.APP_ENV).toBe("staging");
  });
});
