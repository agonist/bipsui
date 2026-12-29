"use client"

import * as React from "react"

import { OrderBook, type OrderBookLevel } from "@/registry/bips/ui/order-book"

// Prices counted in hundred-millionths of a dollar, sizes in whole tokens.
const ASKS = levels([1188, 1189, 1191, 1194, 1198, 1203, 1210, 1222, 1236, 1251, 1270, 1294], 1)
const BIDS = levels([1186, 1185, 1183, 1180, 1176, 1171, 1164, 1152, 1138, 1121, 1100, 1076], 2)

export default function OrderBookMemecoin() {
  const [tickSize, setTickSize] = React.useState("0.00000001")

  return (
    <div className="w-full max-w-sm overflow-hidden rounded-4xl border bg-card p-2 text-card-foreground shadow-sm">
      <OrderBook
        label="PEPE/USDC"
        bids={BIDS}
        asks={ASKS}
        baseSymbol="PEPE"
        quoteSymbol="USDC"
        lastPrice="0.00001187"
        tickSizes={["0.00000001", "0.0000001", "0.000001"]}
        tickSize={tickSize}
        onTickSizeChange={setTickSize}
        rows={6}
      />
    </div>
  )
}

function levels(prices: number[], seed: number): OrderBookLevel[] {
  return prices.map((price, index) => ({
    price: `0.${String(price).padStart(8, "0")}`,
    // Hundreds of millions of tokens, with a few whales in billions.
    size: String(((index * 7 + seed * 3) % 9) * 137_500_000 + (index % 5 === 4 ? 2_400_000_000 : 52_000_000)),
  }))
}
