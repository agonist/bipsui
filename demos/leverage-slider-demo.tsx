"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { formatFiat, formatPrice } from "@/registry/bips/lib/crypto-format"
import { LeverageSlider } from "@/registry/bips/ui/leverage-slider"

const MARK_PRICE = 3418.57
const MARGIN = 1000
// Share of the position the margin must keep covering, as on most perp exchanges.
const MAINTENANCE = 0.005

type Side = "long" | "short"

/** Isolated margin: where the margin left falls to the maintenance requirement. */
function liquidationPrice(side: Side, leverage: number) {
  if (side === "long") return leverage <= 1 ? undefined : (MARK_PRICE * (1 - 1 / leverage)) / (1 - MAINTENANCE)
  return (MARK_PRICE * (1 + 1 / leverage)) / (1 + MAINTENANCE)
}

export default function LeverageSliderDemo() {
  const [side, setSide] = React.useState<Side>("long")
  const [leverage, setLeverage] = React.useState(10)

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <div className="flex items-center justify-between gap-3 px-3 pt-1.5 pb-3">
        <div>
          <h3 className="text-base font-semibold">ETH-PERP</h3>
          <p className="text-xs text-muted-foreground tabular-nums">Mark {formatPrice(MARK_PRICE)}</p>
        </div>
        <div className="flex rounded-full bg-muted p-0.5 text-sm font-medium">
          {(["long", "short"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={side === option}
              onClick={() => setSide(option)}
              className={cn(
                "rounded-full px-3.5 py-1.5 capitalize transition-colors duration-150",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                side === option
                  ? cn("bg-card shadow-sm", option === "long" ? "text-positive" : "text-negative")
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl bg-muted/60 px-4 pt-3.5 pb-3">
        <LeverageSlider
          value={leverage}
          onValueChange={setLeverage}
          liquidationPrice={liquidationPrice(side, leverage)}
          markPrice={MARK_PRICE}
        />
      </div>
      <dl className="grid grid-cols-2 gap-y-1.5 px-4 py-3.5 text-sm tabular-nums">
        <dt className="text-muted-foreground">Margin</dt>
        <dd className="text-right">{formatFiat(MARGIN)}</dd>
        <dt className="text-muted-foreground">Position size</dt>
        <dd className="text-right font-medium">{formatFiat(MARGIN * leverage)}</dd>
      </dl>
      <button
        type="button"
        className={cn(
          "h-14 w-full rounded-2xl px-4 text-base font-semibold text-white dark:text-background",
          "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          side === "long" ? "bg-positive hover:bg-positive/90" : "bg-negative hover:bg-negative/90"
        )}
      >
        {side === "long" ? "Long" : "Short"} ETH at {leverage}×
      </button>
    </div>
  )
}
