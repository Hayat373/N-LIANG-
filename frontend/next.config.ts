import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    // a Claude reply can take longer than the proxy's default 30 s (the backend allows 60 s + 1 retry)
    proxyTimeout: 150_000,
  },
  partialPrefetching: true,
  turbopack: {
    // this folder is the project root (ignore any stray package-lock.json higher up)
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The browser only ever talks to this origin; /api/* is proxied to FastAPI.
  rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
  // no-trace: tell browsers not to cache or keep referrers
  headers() {
    return Promise.resolve([
      {
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ]);
  },
};

export default nextConfig;
