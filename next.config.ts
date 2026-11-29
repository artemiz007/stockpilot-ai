import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "stripe"],
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
