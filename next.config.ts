import type { NextConfig } from "next";

/** The local pad server started by `bun run dev` (src/server/main.ts). */
const DEV_PAD_SERVER = "http://localhost:4000";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    root: import.meta.dirname,
    resolveAlias: {
      module: { browser: "./src/lib/empty-module.ts" },
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // `upgradeWebSocket()` only works on Vercel, so `next dev` hands pad sockets
  // to the local pad server. beforeFiles wins over app/ws/[code]/route.ts.
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return {
      beforeFiles: [
        { source: "/ws/:code", destination: `${DEV_PAD_SERVER}/ws/:code` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
