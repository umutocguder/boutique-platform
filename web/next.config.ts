import type { NextConfig } from "next";
import { buildContentSecurityPolicy, CONTENT_SECURITY_POLICY, PERMISSIONS_POLICY } from "./src/lib/security-headers.ts";

const isCfExport = process.env.CF_PAGES_EXPORT === "1";
// Next dev needs eval for source maps and HMR, so the CSP only applies to built output.
const cspHeaders =
  process.env.NODE_ENV === "development"
    ? []
    : [{ key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY }];
const adminCspHeaders =
  process.env.NODE_ENV === "development"
    ? []
    : [{ key: "Content-Security-Policy", value: buildContentSecurityPolicy("/yonetici-masasi-mb2026") }];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // mailer.ts imports cloudflare:sockets only inside the Worker runtime; webpack cannot resolve the scheme,
  // which made `next dev` return 500 on every API route.
  webpack(config, { isServer }) {
    if (isServer) {
      const externals = Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean);
      config.externals = [...externals, { "cloudflare:sockets": "commonjs cloudflare:sockets" }];
    }
    return config;
  },
  ...(isCfExport
    ? {
        output: "export",
        images: { unoptimized: true },
      }
    : {}),
  async headers() {
    return [
      {
        source: "/((?!api/media).*)",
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
          ...adminCspHeaders,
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
          ...adminCspHeaders,
        ],
      },
    ];
  },
};

export default nextConfig;
