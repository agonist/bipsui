import type { Metadata } from "next"
import { ImageResponse } from "next/og"

import { SITE_NAME } from "@/lib/site"

export const OG_SIZE = { width: 1200, height: 630 }

// The light theme's colours, in sRGB: the image renderer doesn't read OKLCH or CSS variables.
const INK = "#0a0a0a"
const MUTED = "#6b6b6b"
const LINE = "#e8e8e8"
const POSITIVE = "#008045"

/** The social card every page shares: an eyebrow, a title and a line of description. */
export function ogImage({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#ffffff",
        backgroundImage: `radial-gradient(${LINE} 1.5px, transparent 1.5px)`,
        backgroundSize: "28px 28px",
        color: INK,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", fontSize: 40, letterSpacing: "-0.03em" }}>
        bips
        <span style={{ color: MUTED }}>ui</span>
        <span
          style={{ width: 12, height: 12, borderRadius: 999, background: POSITIVE, marginLeft: 6, marginTop: 10 }}
        />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 30, color: MUTED }}>{eyebrow}</div>
        <div style={{ fontSize: 84, lineHeight: 1.05, letterSpacing: "-0.04em", marginTop: 12 }}>{title}</div>
        {description && (
          <div style={{ fontSize: 32, lineHeight: 1.35, color: MUTED, marginTop: 24, maxWidth: 980 }}>
            {description}
          </div>
        )}
      </div>
    </div>,
    OG_SIZE
  )
}

/** Open Graph and X card tags for a page whose card is at `image`, such as "/og.png". */
export function socialMetadata(image: string, alt: string): Pick<Metadata, "openGraph" | "twitter"> {
  const images = [{ url: image, ...OG_SIZE, alt, type: "image/png" }]
  return {
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", images },
    twitter: { card: "summary_large_image", images },
  }
}
