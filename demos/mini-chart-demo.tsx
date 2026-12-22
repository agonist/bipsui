"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { formatPercent, formatPrice } from "@/registry/bips/lib/crypto-format"
import { MiniChart } from "@/registry/bips/ui/mini-chart"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { TokenIcon } from "@/registry/bips/ui/token-icon"
import type { TokenOption } from "@/registry/bips/ui/token-select"

import { DEMO_TOKENS } from "./tokens"
import { useInView } from "./use-in-view"

/** 24 hours of half-hourly prices. */
const POINTS = 48

interface Market {
  token: TokenOption
  volatility: number
  prices: number[]
  ticks: number
}

const INITIAL: Market[] = [
  market("ETH", 0.008, 7),
  market("WBTC", 0.006, 3),
  market("LINK", 0.012, 11),
  market("PEPE", 0.03, 5),
]

export default function MiniChartDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [markets, setMarkets] = React.useState(INITIAL)

  React.useEffect(() => {
    if (!inView) return
    const interval = window.setInterval(() => {
      const target = Math.floor(Math.random() * INITIAL.length)
      setMarkets((current) => current.map((item, index) => (index === target ? tick(item) : item)))
    }, 900)
    return () => window.clearInterval(interval)
  }, [inView])

  return (
    <div ref={ref} className="@container w-full max-w-sm rounded-3xl border bg-card p-2 shadow-sm">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 text-xs text-muted-foreground">
        <span>Watchlist</span>
        <span>24h</span>
      </div>
      <ul className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2.5 @min-[16rem]:grid-cols-[auto_minmax(0,1fr)_auto_auto] @xs:gap-x-3">
        {markets.map((item) => {
          const price = item.prices[item.prices.length - 1]
          // Rounded the way it is shown, so 0.00% is neither green nor red.
          const percent = Math.round(((price - item.prices[0]) / item.prices[0]) * 10000) / 100
          return (
            <li
              key={item.token.symbol}
              className="col-span-3 grid grid-cols-subgrid items-center rounded-2xl px-2.5 py-2.5 hover:bg-muted/60 @min-[16rem]:col-span-4 @xs:px-3"
            >
              {/* In a very narrow card the icon gives way, so the symbol and the price keep their room. */}
              <span className="hidden @min-[16rem]:block">
                <TokenIcon token={item.token} size={28} />
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{item.token.symbol}</div>
                <div className="truncate text-xs text-muted-foreground">{item.token.name}</div>
              </div>
              <MiniChart
                data={item.prices}
                className="hidden w-12 @min-[13rem]:block @min-[16rem]:w-14 @xs:w-20"
                aria-label={`${item.token.name}, last 24 hours`}
              />
              <div className="text-right">
                <div className="text-sm font-medium">
                  <RollingNumber value={price} format={(value) => formatPrice(Number(value))} flash />
                </div>
                <div
                  className={cn(
                    "text-xs tabular-nums",
                    percent > 0 ? "text-positive" : percent < 0 ? "text-negative" : "text-muted-foreground"
                  )}
                >
                  <bdi>{formatPercent(percent)}</bdi>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Most ticks move the latest price; every third one starts a new half hour and the window slides. */
function tick(item: Market): Market {
  const latest = item.prices[item.prices.length - 1]
  const next = latest * (1 + (Math.random() - 0.5) * item.volatility * 0.6)
  const prices = item.ticks % 3 === 2 ? [...item.prices.slice(1), next] : [...item.prices.slice(0, -1), next]
  return { ...item, prices, ticks: item.ticks + 1 }
}

/** A seeded random walk that ends on the token's price, so server and client draw the same line. */
function market(symbol: string, volatility: number, seed: number): Market {
  const token = DEMO_TOKENS.find((candidate) => candidate.symbol === symbol)
  if (!token?.usdPrice) throw new Error(`No demo price for ${symbol}`)
  let state = seed
  const random = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const prices = [token.usdPrice]
  for (let index = 1; index < POINTS; index++) {
    prices.unshift(prices[0] * (1 + (random() - 0.5) * volatility))
  }
  return { token, volatility, prices, ticks: 0 }
}
