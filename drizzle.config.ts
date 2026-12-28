import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./service/**/schema.ts",
  out: "./service/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ?? "postgresql://otel:otel_dev_password@localhost:5432/otel_platform"
  },
  strict: true,
  verbose: true
});
