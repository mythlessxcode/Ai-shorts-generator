import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dashboard routes read the session and the database on every request.
  // Cache Components would require a Suspense shell around the whole product.
  cacheComponents: false,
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
