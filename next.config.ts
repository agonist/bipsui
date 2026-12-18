import type { NextConfig } from "next"
import { PHASE_DEVELOPMENT_SERVER } from "next/constants"

export default function nextConfig(phase: string): NextConfig {
  return {
    // The site is static: every page and registry file is built ahead of time into out/,
    // which Cloudflare serves as plain files (see wrangler.jsonc). No server features:
    // static exports don't support them, Cache Components included.
    output: "export",
    // `page.dev.tsx` is a page under `next dev` only: the worst-case lab never ships.
    pageExtensions: phase === PHASE_DEVELOPMENT_SERVER ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  }
}
