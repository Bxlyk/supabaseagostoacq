import type { NextConfig } from "next";

// cacheComponents / partialPrefetching are intentionally off: this app is
// almost entirely authenticated, per-user data (see docs/decisions.md).
const nextConfig: NextConfig = {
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
