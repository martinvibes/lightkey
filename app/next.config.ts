import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every API route here reads live node or database state, so nothing is
  // prerendered or cached: the classic request-time model is what we want.
  output: "standalone",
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
