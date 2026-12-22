"use client"

import * as React from "react"

import { sanitizeAmountInput } from "@/registry/bips/lib/crypto-format"
import { OrderBook, type OrderBookLevel } from "@/registry/bips/ui/order-book"
import { TokenIcon } from "@/registry/bips/ui/token-icon"

import { DEMO_TOKENS } from "./tokens"
import { useInView } from "./use-in-view"

const [ETH, USDC] = DEMO_TOKENS

// The feed counts in whole cents and ten-thousandths of an ether, so it never adds floats.
interface Level {
  price: number
  size: number
}

interface Feed {
  bids: Level[]
  asks: Level[]
  last: number
}

const LEVELS = 200

export default function OrderBookDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [feed, setFeed] = React.useState(initialFeed)
  const [limit, setLimit] = React.useState("3412.00")
  const fieldId = React.useId()

  React.useEffect(() => {
    if (!inView) return
    const timer = window.setInterval(() => setFeed(step), 600)
    return () => window.clearInterval(timer)
  }, [inView])

  const bids = React.useMemo(() => feed.bids.map(toLevel), [feed.bids])
  const asks = React.useMemo(() => feed.asks.map(toLevel), [feed.asks])

  return (
    <div ref={ref} className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <OrderBook
        label={
          <span className="flex items-center gap-2">
            <span className="flex shrink-0 -space-x-1.5">
              <TokenIcon token={ETH} size={20} />
              <TokenIcon token={USDC} size={20} />
            </span>
            <span className="min-w-0 truncate">ETH/USDC</span>
          </span>
        }
        bids={bids}
        asks={asks}
        baseSymbol="ETH"
        quoteSymbol="USDC"
        lastPrice={toPrice(feed.last)}
        tickSizes={["0.01", "0.1", "1", "10"]}
        onPriceClick={(price) => setLimit(price)}
      />
      <div className="mt-2 rounded-2xl bg-muted/60 px-3 py-2.5 focus-within:ring-[3px] focus-within:ring-ring/50">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={fieldId} className="text-[0.8125rem] text-muted-foreground">
            Limit price
          </label>
          <span className="truncate text-xs text-muted-foreground">Pick one in the book</span>
        </div>
        <div className="mt-0.5 flex items-baseline gap-2">
          <input
            id={fieldId}
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="0.00"
            value={limit}
            onChange={(event) => setLimit(sanitizeAmountInput(event.target.value, 2, limit))}
            className="min-w-0 flex-1 bg-transparent text-lg font-semibold tabular-nums outline-none placeholder:text-muted-foreground/60"
          />
          <span className="text-sm font-medium text-muted-foreground">USDC</span>
        </div>
      </div>
    </div>
  )
}

function toLevel(level: Level): OrderBookLevel {
  return { price: toPrice(level.price), size: `${Math.floor(level.size / 1e4)}.${pad(level.size % 1e4, 4)}` }
}

function toPrice(cents: number) {
  return `${Math.floor(cents / 100)}.${pad(cents % 100, 2)}`
}

function pad(value: number, digits: number) {
  return String(value).padStart(digits, "0")
}

/** Mostly under 3 ETH, and now and then a wall of 10 to 30. */
function randomSize(random: () => number) {
  return random() < 0.06 ? 100_000 + Math.floor(random() * 200_000) : 500 + Math.floor(random() ** 2 * 30_000)
}

/** A seeded book around 3,412, so the server and the browser draw the same one. */
function initialFeed(): Feed {
  let state = 17
  const random = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const side = (best: number, direction: 1 | -1) => {
    const levels: Level[] = []
    let price = best
    for (let index = 0; index < LEVELS; index++) {
      levels.push({ price, size: randomSize(random) })
      // An order at nearly every cent near the spread, thinning out further away: enough for every grouping.
      price += direction * (1 + Math.floor(random() * (index / 8) ** 2) + (random() < 0.2 ? 1 : 0))
    }
    return levels
  }
  return { bids: side(341200, -1), asks: side(341208, 1), last: 341208 }
}

/** One tick of the feed: a few orders change size, and now and then a trade or a new best price. */
function step(feed: Feed): Feed {
  const bids = [...feed.bids]
  const asks = [...feed.asks]
  let last = feed.last

  for (let count = 0; count < 3; count++) {
    const levels = Math.random() < 0.5 ? bids : asks
    // Mostly near the spread, where traders crowd.
    const index = Math.floor(Math.random() ** 2 * 24)
    const level = levels[index]
    if (level) levels[index] = { ...level, size: Math.max(100, Math.round(level.size * (0.5 + Math.random()))) }
  }

  const roll = Math.random()
  if (roll < 0.4) {
    // A trade takes part of the best ask or bid. A level taken in full is gone.
    const levels = roll < 0.2 ? asks : bids
    const best = levels[0]
    const taken = Math.round(best.size * (0.3 + Math.random() * 0.9))
    last = best.price
    if (taken >= best.size) levels.shift()
    else levels[0] = { ...best, size: best.size - taken }
  } else if (roll < 0.55 && asks[0].price - bids[0].price > 1) {
    // A new order inside the spread.
    if (Math.random() < 0.5) bids.unshift({ price: bids[0].price + 1, size: randomSize(Math.random) })
    else asks.unshift({ price: asks[0].price - 1, size: randomSize(Math.random) })
  }

  return { bids, asks, last }
}
