import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "stripe"],
  eslint: { ignoreDuringBuilds: true },
  // The dev tools badge in the corner looks like part of the app. Hide it.
  devIndicators: false,
};

export default nextConfig;
