import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No server external packages: on Windows Next creates junctions for them in
  // .next/standalone, and the Cloudflare bundler cannot copy those. PGlite is
  // loaded at run time for local development only (see src/lib/db.ts).
  // The dev tools badge in the corner looks like part of the app. Hide it.
  devIndicators: false,
  // The developer page now lives in the personal portfolio.
  async redirects() {
    return [
      {
        source: "/developer",
        destination: "https://artemiz007.github.io/portfolio/",
        permanent: true,
      },
    ];
  },
  // Node Postgres uses pg-cloudflare to open TCP sockets on Workers. Next only
  // traces dist/empty.js, so ask for the whole package including the real
  // workerd entry points.
  outputFileTracingIncludes: {
    "/*": ["./node_modules/pg-cloudflare/**/*"],
  },
};

export default nextConfig;
