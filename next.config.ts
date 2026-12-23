import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Browser security rules (Phase 8 security review). Photos come from Supabase
// signed links. The Today map uses Google Maps (docs/plans/map.md): its sites are
// listed in `google` below, per Google's Maps JavaScript API guidance.
const google = {
  // The Maps loader pulls static scripts from maps.gstatic.com as well.
  script: "https://maps.googleapis.com https://maps.gstatic.com",
  img: "https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com",
  connect:
    "https://*.googleapis.com https://*.google.com https://*.gstatic.com",
  frame: "https://www.google.com https://maps.google.com",
  font: "https://fonts.gstatic.com",
  style: "https://fonts.googleapis.com",
};
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${google.script}${isDev ? " 'unsafe-eval'" : ""}`,
  `style-src 'self' 'unsafe-inline' ${google.style}`,
  `img-src 'self' blob: data: https://*.supabase.co ${google.img}`,
  `frame-src 'self' ${google.frame}`,
  `font-src 'self' ${google.font}`,
  `connect-src 'self' https://*.supabase.co ${google.connect}${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), geolocation=(self), microphone=(), payment=()",
  },
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains",
        },
      ]),
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  // Development only: lets a phone on the same Wi-Fi open this computer's dev server.
  allowedDevOrigins: ["10.0.0.226", "*.local"],
  experimental: {
    // Problem and job photos go through Server Actions; leave room above the 10 MB photo limit.
    serverActions: { bodySizeLimit: "11mb" },
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
