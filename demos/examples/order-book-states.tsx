"use client"

import * as React from "react"

import { OrderBook, type OrderBookLevel } from "@/registry/bips/ui/order-book"

import { DemoButton, DemoControls } from "../demo-controls"

// A token listed an hour ago: three sellers, and more people waiting to buy.
const ASKS: OrderBookLevel[] = [
  { price: "0.4821", size: "12500" },
  { price: "0.4950", size: "3200" },
  { price: "0.5200", size: "48000" },
]

const BIDS: OrderBookLevel[] = [
  { price: "0.4790", size: "8400" },
  { price: "0.4785", size: "1250" },
  { price: "0.4770", size: "22000" },
  { price: "0.4752", size: "640" },
  { price: "0.4700", size: "35000" },
  { price: "0.4650", size: "9100" },
]

type State = "thin" | "loading"

export default function OrderBookStates() {
  const [state, setState] = React.useState<State>("thin")

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full overflow-hidden rounded-4xl border bg-card p-2 text-card-foreground shadow-sm">
        <OrderBook
          label="NEW/USDC"
          bids={BIDS}
          asks={ASKS}
          baseSymbol="NEW"
          quoteSymbol="USDC"
          rows={6}
          loading={state === "loading"}
        />
      </div>
      <DemoControls>
        <DemoButton pressed={state === "thin"} onClick={() => setState("thin")}>
          Thin book
        </DemoButton>
        <DemoButton pressed={state === "loading"} onClick={() => setState("loading")}>
          Loading
        </DemoButton>
      </DemoControls>
    </div>
  )
}
