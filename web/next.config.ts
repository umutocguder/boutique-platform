import type { NextConfig } from "next";
import { CONTENT_SECURITY_POLICY, PERMISSIONS_POLICY } from "./src/lib/security-headers.ts";

const isCfExport = process.env.CF_PAGES_EXPORT === "1";
// Next dev needs eval for source maps and HMR, so the CSP only applies to built output.
const cspHeaders =
  process.env.NODE_ENV === "development"
    ? []
    : [{ key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY }];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isCfExport
    ? {
        output: "export",
        images: { unoptimized: true },
      }
    : {}),
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: PERMISSIONS_POLICY,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          ...cspHeaders,
        ],
      },
      {
        source: "/yonetici-masasi-mb2026/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
