"use client"

import * as React from "react"

import { SlippageSettings, type Slippage } from "@/registry/bips/ui/slippage-settings"
import { SwapWidget } from "@/registry/bips/ui/swap-widget"

import { DEMO_TOKENS } from "../tokens"

const AUTO = 0.5

export default function SwapWidgetSlots() {
  const [connected, setConnected] = React.useState(false)
  const [open, setOpen] = React.useState(false)
  const [slippage, setSlippage] = React.useState<Slippage>("auto")
  const percent = slippage === "auto" ? AUTO : slippage

  return (
    <div className="w-full max-w-sm space-y-3">
      <SwapWidget
        tokens={DEMO_TOKENS}
        defaultAmount="0.5"
        slippage={percent}
        onSwap={() => new Promise((resolve) => window.setTimeout(resolve, 1400))}
        settings={
          <button
            type="button"
            aria-expanded={open}
            aria-controls="swap-slippage"
            onClick={() => setOpen(!open)}
            className="h-8 touch-manipulation rounded-full bg-muted px-3 text-xs font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-muted-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
          >
            Slippage {percent}%
          </button>
        }
        action={
          connected ? undefined : (
            <button
              type="button"
              onClick={() => setConnected(true)}
              className="h-14 w-full touch-manipulation rounded-2xl bg-primary px-4 text-base font-semibold text-primary-foreground transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
            >
              Connect wallet
            </button>
          )
        }
      />
      <div id="swap-slippage" hidden={!open} className="rounded-3xl border bg-card p-4 text-card-foreground shadow-sm">
        <SlippageSettings value={slippage} onValueChange={setSlippage} autoValue={AUTO} />
      </div>
    </div>
  )
}
