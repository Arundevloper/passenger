import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Keep the MongoDB driver as a plain Node dependency instead of bundling it.
  serverExternalPackages: ["mongodb"],
  turbopack: {
    // Pin the project root (a stray lockfile in a parent folder can confuse detection).
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
