"use client"

import { TradePage } from "@/registry/bips/pages/trade-page"

import { DEMO_TOKENS } from "../tokens"

const [ETH, USDC] = DEMO_TOKENS

export default function TradePageDemo() {
  return <TradePage base={ETH} quote={USDC} />
}
