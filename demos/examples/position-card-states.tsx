"use client"

import { PositionCard } from "@/registry/bips/ui/position-card"

import { DEMO_TOKENS } from "../tokens"

const token = (symbol: string) => DEMO_TOKENS.find((entry) => entry.symbol === symbol)

export default function PositionCardStates() {
  return (
    <div className="w-full max-w-md divide-y rounded-3xl border bg-card px-5 text-card-foreground shadow-sm">
      <div className="py-5">
        {/* A short loses as the price goes up. */}
        <PositionCard
          token={token("WBTC")}
          position={{
            market: "BTC-PERP",
            side: "short",
            leverage: 20,
            size: "0.15",
            baseSymbol: "BTC",
            entryPrice: "95120.00",
            markPrice: "98764.50",
            margin: "713.40",
            liquidationPrice: "99400.40",
          }}
        />
      </div>
      <div className="py-5">
        <PositionCard
          token={token("LINK")}
          position={{
            market: "LINK-PERP",
            side: "long",
            leverage: 1,
            size: "48.2",
            baseSymbol: "LINK",
            entryPrice: "19.40",
            markPrice: "22.81",
            margin: "935.08",
          }}
        />
      </div>
    </div>
  )
}
