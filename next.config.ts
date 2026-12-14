import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "stripe"],
  // The dev tools badge in the corner looks like part of the app. Hide it.
  devIndicators: false,
  // PGlite (WASM Postgres) is only used for local development. Keep its files
  // out of the server bundle: production connects through DATABASE_URL, and the
  // large WASM binary also breaks the Cloudflare build on Windows.
  outputFileTracingExcludes: {
    "/*": ["./node_modules/@electric-sql/pglite/**/*"],
    "next-server": ["./node_modules/@electric-sql/pglite/**/*"],
  },
};

export default nextConfig;
