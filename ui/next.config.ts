import type { NextConfig } from "next";
import { buildDefaultSecurityHeaders } from "../domain/security/security-rules";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    const securityHeaders = buildDefaultSecurityHeaders().map((entry) => ({
      key: entry.header,
      value: entry.value
    }));
    return [
      {
        source: "/(.*)",
        headers: securityHeaders
      }
    ];
  }
};

export default nextConfig;
