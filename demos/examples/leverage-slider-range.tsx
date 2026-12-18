"use client"

import * as React from "react"

import { LeverageSlider } from "@/registry/bips/ui/leverage-slider"

export default function LeverageSliderRange() {
  const [leverage, setLeverage] = React.useState(3)

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <div className="rounded-2xl bg-muted/60 px-4 pt-3.5 pb-3">
        {/* A cautious market: up to 10×, in half steps, with no liquidation price to show yet. */}
        <LeverageSlider
          value={leverage}
          onValueChange={setLeverage}
          min={1}
          max={10}
          step={0.5}
          marks={[1, 2, 3, 5, 10]}
          label="Leverage"
        />
      </div>
    </div>
  )
}
