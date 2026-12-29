import type { NextConfig } from "next";

// cacheComponents / partialPrefetching are intentionally off: this app is
// almost entirely authenticated, per-user data (see docs/decisions.md).
const nextConfig: NextConfig = {
  experimental: {
    // Resume uploads go through server actions and may be up to 10 MB.
    serverActions: { bodySizeLimit: "11mb" },
    proxyClientMaxBodySize: "11mb",
  },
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
