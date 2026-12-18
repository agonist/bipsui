"use client"

import { AmountInput } from "@/registry/bips/ui/amount-input"

// A token with no price and no balance yet: the field still works, it just says less.
const MORPHO = { symbol: "MORPHO", name: "Morpho", decimals: 18, color: "#2470FF" }

export default function AmountInputMinimal() {
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <AmountInput token={MORPHO} defaultValue="120" label="You stake" />
    </div>
  )
}
