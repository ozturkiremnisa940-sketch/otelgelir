import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const DEFAULT_SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: isDev
      ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
      : "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload"
  },
  {
    key: "X-Frame-Options",
    value: "DENY"
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff"
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin"
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()"
  }
];

const isCapacitorBuild = process.env.CAPACITOR_BUILD === "1";

const nextConfig: NextConfig = {
  ...(isCapacitorBuild ? { output: "export", images: { unoptimized: true } } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    externalDir: true
  },
  ...(isCapacitorBuild
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: DEFAULT_SECURITY_HEADERS
            }
          ];
        }
      })
};

export default nextConfig;
