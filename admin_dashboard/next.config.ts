import type { NextConfig } from "next";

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
        hostname: `${process.env.NEXT_PUBLIC_HOSTNAME}`,
        pathname: "/**",
      }
    ],
  },
};

export default nextConfig;
