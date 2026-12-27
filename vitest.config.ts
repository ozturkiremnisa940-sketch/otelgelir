import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globals: false
  },
  resolve: {
    alias: {
      "@/domain": path.resolve(__dirname, "domain"),
      "@/service": path.resolve(__dirname, "service"),
      "@/ui": path.resolve(__dirname, "ui"),
      "@/data": path.resolve(__dirname, "data")
    }
  }
});
