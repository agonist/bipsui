"use client"

import * as React from "react"

import { PriceChart, type PricePoint } from "@/registry/bips/ui/price-chart"
import { TokenIcon } from "@/registry/bips/ui/token-icon"

import { DEMO_TOKENS } from "./tokens"
import { useInView } from "./use-in-view"

const [ETH] = DEMO_TOKENS

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const RANGES = [
  { id: "1D", label: "past day" },
  { id: "1W", label: "past week" },
  { id: "1M", label: "past month" },
  { id: "1Y", label: "past year" },
  { id: "All", label: "all time" },
]

/** How far back each range goes, in how many steps, from what price, and how rough the way was. */
const SHAPES: Record<string, { span: number; steps: number; from: number; swing: number; seed: number }> = {
  "1D": { span: DAY, steps: 144, from: 3351.2, swing: 9, seed: 7 },
  "1W": { span: 7 * DAY, steps: 168, from: 3518.9, swing: 22, seed: 21 },
  "1M": { span: 30 * DAY, steps: 180, from: 3104.6, swing: 34, seed: 9 },
  "1Y": { span: 365 * DAY, steps: 183, from: 2288.1, swing: 88, seed: 4 },
  All: { span: 8 * 365 * DAY, steps: 208, from: 742.8, swing: 150, seed: 12 },
}

const PRICE = 3412.55

const noSubscribe = () => () => {}
let openedAt = 0
/** The minute the page was opened. The server draws the same line ending on a fixed day. */
const browserNow = () => (openedAt ||= Math.floor(Date.now() / MINUTE) * MINUTE)
const serverNow = () => Date.UTC(2026, 11, 14, 10, 24)

export default function PriceChartDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [range, setRange] = React.useState("1D")
  const [price, setPrice] = React.useState(PRICE)
  const now = React.useSyncExternalStore(noSubscribe, browserNow, serverNow)

  // The latest price moves every few seconds, on every range.
  React.useEffect(() => {
    if (!inView) return
    const timer = window.setInterval(
      () => setPrice((value) => Math.round((value + (PRICE - value) * 0.1 + (Math.random() - 0.5) * 6) * 100) / 100),
      3000
    )
    return () => window.clearInterval(timer)
  }, [inView])

  const history = React.useMemo(() => walk(range, now), [range, now])
  const data = React.useMemo(() => [...history.slice(0, -1), { time: now, value: price }], [history, now, price])

  return (
    <div ref={ref} className="w-full max-w-md rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <PriceChart
        label={
          <span className="flex items-center gap-2">
            <TokenIcon token={ETH} size={20} />
            Ether
          </span>
        }
        data={data}
        ranges={RANGES}
        range={range}
        onRangeChange={setRange}
      />
    </div>
  )
}

/** A seeded walk that starts and ends where it should, so the server and the browser draw the same line. */
function walk(range: string, end: number): PricePoint[] {
  const { span, steps, from, swing, seed } = SHAPES[range]
  let state = seed
  const random = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const drift = [0]
  for (let index = 1; index <= steps; index++) drift.push(drift[index - 1] + (random() - 0.5) * swing)
  return drift.map((value, index) => {
    const progress = index / steps
    // The walk's own ending is taken out evenly along the way.
    const price = from + (PRICE - from) * progress + value - drift[steps] * progress
    return { time: end - span + span * progress, value: Math.round(Math.max(price, 1) * 100) / 100 }
  })
}
