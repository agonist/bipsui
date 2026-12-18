"use client"

import { SwapWidget } from "@/registry/bips/ui/swap-widget"

import { DEMO_TOKENS } from "./tokens"

export default function SwapWidgetDemo() {
  return (
    <SwapWidget
      tokens={DEMO_TOKENS}
      defaultFrom="ETH"
      defaultTo={DEMO_TOKENS[1].address}
      defaultAmount="1.5"
      onSwap={() => new Promise((resolve) => window.setTimeout(resolve, 1400))}
    />
  )
}
