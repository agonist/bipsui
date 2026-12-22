"use client"

import * as React from "react"

import { TokenSelect, type TokenOption } from "@/registry/bips/ui/token-select"

import { DEMO_TOKENS } from "../tokens"

// Stablecoins first, as a payments app would put them.
const QUICK_PICKS = DEMO_TOKENS.filter((token) => token.symbol === "USDC" || token.symbol === "DAI")

export default function TokenSelectEmpty() {
  const [token, setToken] = React.useState<TokenOption | null>(null)

  return (
    <TokenSelect
      tokens={DEMO_TOKENS}
      value={token}
      onValueChange={setToken}
      quickPicks={QUICK_PICKS}
      placeholder="Pay with"
    />
  )
}
