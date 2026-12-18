"use client"

import * as React from "react"

import { SlippageSettings, type Slippage } from "@/registry/bips/ui/slippage-settings"

export default function SlippageSettingsStablecoins() {
  const [slippage, setSlippage] = React.useState<Slippage>(0.05)

  return (
    <div className="w-full max-w-sm rounded-3xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-baseline justify-between px-1">
        <h3 className="text-sm font-semibold">USDC to DAI</h3>
        <span className="text-sm text-muted-foreground tabular-nums">{slippage}%</span>
      </div>
      {/* Stablecoin pairs barely move: tighter picks, no Auto, and nothing above 2% can be typed. */}
      <SlippageSettings value={slippage} onValueChange={setSlippage} presets={[0.01, 0.05, 0.1]} max={2} />
    </div>
  )
}
