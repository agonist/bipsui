"use client"

import * as React from "react"

import { CurrencyConverter } from "@/registry/bips/ui/currency-converter"

import { DEMO_RATES } from "../currencies"
import { DemoButton, DemoControls } from "../demo-controls"

export default function CurrencyConverterSimple() {
  const [down, setDown] = React.useState(false)
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
        <CurrencyConverter
          key={String(down)}
          currencies={["USD", "JPY", "EUR"]}
          defaultAmount="120"
          sendLabel="From"
          receiveLabel="To"
          getQuote={async ({ from, to }) => {
            if (down) throw new Error("The rates are down")
            return { rate: (DEMO_RATES[to] / DEMO_RATES[from]).toPrecision(6) }
          }}
        />
      </div>
      <DemoControls>
        <DemoButton pressed={down} onClick={() => setDown(!down)}>
          Rates are down
        </DemoButton>
      </DemoControls>
    </div>
  )
}
