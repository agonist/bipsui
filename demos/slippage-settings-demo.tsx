"use client"

import * as React from "react"

import { SlippageSettings, type Slippage } from "@/registry/bips/ui/slippage-settings"

/** What Auto would pick for this trade: a real app works it out from the pool and the trade size. */
const AUTO_SLIPPAGE = 0.5

export default function SlippageSettingsDemo() {
  const [slippage, setSlippage] = React.useState<Slippage>("auto")

  return (
    <div className="w-full max-w-sm rounded-3xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-baseline justify-between px-1">
        <h3 className="text-sm font-semibold">Max slippage</h3>
        <span className="text-sm text-muted-foreground tabular-nums">
          {slippage === "auto" ? `Auto · ${AUTO_SLIPPAGE}%` : `${slippage}%`}
        </span>
      </div>
      <SlippageSettings value={slippage} onValueChange={setSlippage} autoValue={AUTO_SLIPPAGE} />
    </div>
  )
}
