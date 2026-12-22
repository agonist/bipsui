"use client"

import * as React from "react"

import { AllocationBar, type Allocation } from "@/registry/bips/ui/allocation-bar"
import { WalletAddress } from "@/registry/bips/ui/wallet-address"

import { DEMO_ADDRESS, DEMO_TOKENS } from "./tokens"
import { useInView } from "./use-in-view"

// What the wallet holds. Prices come from the demo tokens; the four smallest end up in Other.
const AMOUNTS: Record<string, string> = {
  ETH: "2.481937402",
  WBTC: "0.0421",
  USDC: "1250.5",
  LINK: "48.2",
  UNI: "31.5",
  ARB: "410",
  PEPE: "12500000",
  DAI: "120",
}

const STABLE = new Set(["USDC", "DAI"])

const HELD = DEMO_TOKENS.filter((token) => AMOUNTS[token.symbol] !== undefined)
const START = Object.fromEntries(HELD.map((token) => [token.symbol, token.usdPrice ?? 0]))

export default function AllocationBarDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [prices, setPrices] = React.useState(START)

  // Prices wander a little every few seconds and drift back, so the bar shifts without running off.
  React.useEffect(() => {
    if (!inView) return
    const timer = window.setInterval(() => {
      setPrices((current) =>
        Object.fromEntries(
          Object.entries(current).map(([symbol, price]) => {
            if (STABLE.has(symbol)) return [symbol, price]
            const start = START[symbol]
            return [symbol, price + (start - price) * 0.2 + start * (Math.random() - 0.5) * 0.03]
          })
        )
      )
    }, 2500)
    return () => window.clearInterval(timer)
  }, [inView])

  const items: Allocation[] = HELD.map((token) => ({
    id: token.symbol,
    label: token.symbol,
    // What an app gets from its price feed: the balance times the price, in cents.
    value: (Number(AMOUNTS[token.symbol]) * prices[token.symbol]).toFixed(2),
    color: token.color,
    logo: token.logo,
  }))

  return (
    <div ref={ref} className="w-full max-w-sm rounded-[1.75rem] border bg-card p-3 text-card-foreground shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Allocation</h3>
        <WalletAddress address={DEMO_ADDRESS} name="mara.eth" />
      </div>
      <AllocationBar items={items} label="Wallet value" />
    </div>
  )
}
