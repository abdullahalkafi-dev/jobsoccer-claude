import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Safe security headers (security item D7). No content-security-policy yet: it needs a separate
 * test pass because it can block scripts and styles the pages rely on.
 * Camera and microphone stay allowed for this site only (video interview uploads may need them).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=15552000" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: process.env.NEXT_PUBLIC_HOSTNAME || "74.208.193.37",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: process.env.NEXT_PUBLIC_HOSTNAME || "74.208.193.37",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "api.jobsoccer.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "jobsoccer.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.jobsoccer.com",
        pathname: "/**",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
