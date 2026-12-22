"use client"

import * as React from "react"

import { SwapWidget, type SwapWidgetProps } from "@/registry/bips/ui/swap-widget"

import { DemoButton, DemoControls } from "../demo-controls"
import { DEMO_TOKENS } from "../tokens"

const wait = () => new Promise((resolve) => window.setTimeout(resolve, 500))

const STATES: Record<string, Partial<SwapWidgetProps>> = {
  "Costly price": {
    defaultAmount: "2.4",
    // A thin pool: this much ETH moves its price.
    getQuote: async () => {
      await wait()
      return { amountOut: "7743.18", priceImpact: 5.46, networkFeeUsd: 3.84 }
    },
  },
  "Not enough": { defaultAmount: "12" },
  "No price": {
    defaultAmount: "1.5",
    getQuote: async () => {
      await wait()
      throw new Error("No route")
    },
  },
}

export default function SwapWidgetStates() {
  const [state, setState] = React.useState("Costly price")
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <SwapWidget key={state} tokens={DEMO_TOKENS} onSwap={() => {}} {...STATES[state]} />
      <DemoControls>
        {Object.keys(STATES).map((name) => (
          <DemoButton key={name} pressed={name === state} onClick={() => setState(name)}>
            {name}
          </DemoButton>
        ))}
      </DemoControls>
    </div>
  )
}
