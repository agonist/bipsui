import type { Metadata } from "next"
import { Geist, Geist_Mono, IBM_Plex_Sans, JetBrains_Mono, Nunito, Source_Serif_4 } from "next/font/google"

import { socialMetadata } from "@/lib/og"
import { SITE_NAME, SITE_URL } from "@/lib/site"
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme-script"

import "./globals.css"

// Each is named after its item in registry.json, which is how a theme finds its font (themes.mjs).
// Only the default look's are fetched ahead: the others come with the theme that wears them.
const geist = Geist({ variable: "--font-geist", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })
const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  preload: false,
  // Until it arrives, another font with letters of one width: the stand-in made for it is a stretched Arial.
  adjustFontFallback: false,
  fallback: ["ui-monospace", "Menlo", "Consolas", "monospace"],
})
const sourceSerif = Source_Serif_4({ variable: "--font-source-serif-4", subsets: ["latin"], preload: false })
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], preload: false })
const plexSans = IBM_Plex_Sans({ variable: "--font-ibm-plex-sans", subsets: ["latin"], preload: false })
const FONTS = [geist, geistMono, jetBrainsMono, sourceSerif, nunito, plexSans].map((font) => font.variable).join(" ")

const DESCRIPTION =
  "Copy-paste React components for swaps, wallets, cards, payments and chat assistants that act. Exact amounts, calm motion, installed with the shadcn CLI."

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: fintech components for React`, template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  // Each page's own address at SITE_URL: the site answers on its workers.dev address too.
  alternates: { canonical: "./" },
  ...socialMetadata("/og.png", `${SITE_NAME}: fintech components for React`),
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth" className={`${FONTS} antialiased`}>
      <head>
        {/* The browser bar's colour. The theme script sets it to the chosen theme before paint. */}
        <meta name="theme-color" content={THEME_COLORS.default[0]} suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  )
}
