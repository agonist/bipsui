import { ogImage } from "@/lib/og"

export const dynamic = "force-static"

/** The site's social card, exported as out/og.png so hosts serve it as an image. */
export function GET() {
  return ogImage({
    eyebrow: "A shadcn registry",
    title: "Fintech components that feel right",
    description: "Swaps, wallets, cards, payments and a chat that can act, for React. Exact amounts, calm motion.",
  })
}
