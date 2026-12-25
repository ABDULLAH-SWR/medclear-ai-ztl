import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is a static shell plus client state, so plain static prerendering is enough.
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
