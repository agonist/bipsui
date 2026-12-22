"use client"

import * as React from "react"

import { seededWalk } from "@/demos/worst-case"
import { PriceChart, type PriceChartProps } from "@/registry/bips/ui/price-chart"

const END = Date.UTC(2026, 11, 14, 10, 24)
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const every = (step: number, values: readonly number[]) =>
  values.map((value, index) => ({ time: END - (values.length - 1 - index) * step, value }))

const RANGES = ["1H", "1D", "1W", "1M", "3M", "YTD", "1Y", "All"].map((id) => ({ id }))

const CASES: (PriceChartProps & { key: string })[] = [
  // Eight ranges on a phone, and a price with seven zeros.
  {
    key: "tiny",
    label: "PEPE",
    data: every(5 * MINUTE, seededWalk(288, 0.0000187, 0.02, 5)),
    ranges: RANGES,
  },
  // A long name, a price in the trillions, a currency written as a code.
  {
    key: "huge",
    label: "PT Bank Central Asia Tbk. ordinary shares, quoted in Jakarta",
    data: every(DAY, seededWalk(365, 9.4e12, 0.03, 8)),
    currency: "IDR",
    locale: "id-ID",
    ranges: RANGES.slice(0, 4),
  },
  // Eight thousand points: more than there are pixels.
  { key: "dense", label: "Every minute for six days", data: every(MINUTE, seededWalk(8640, 3412, 0.002, 3)) },
  // A gap in the middle, over a weekend.
  {
    key: "gap",
    label: "Closed at the weekend",
    data: every(30 * MINUTE, seededWalk(20, 48.2, 0.02, 2))
      .map((point) => ({ ...point, time: point.time - 3 * DAY }))
      .concat(every(30 * MINUTE, seededWalk(20, 49.6, 0.02, 6))),
  },
  // A stablecoin that never moves, one price, and a crash to almost nothing.
  { key: "flat", label: "USDC", data: every(DAY, Array(30).fill(1)) },
  { key: "single", label: "Listed a minute ago", data: every(DAY, [12.4]) },
  { key: "crash", label: "Rugged", data: every(DAY, [4.1, 4.4, 4.2, 4.6, 0.0003, 0.0002, 0.0002, 0.0001]) },
  // A baseline far outside the prices of the day.
  { key: "baseline", label: "Against last week", data: every(MINUTE * 30, [10.1, 10.2, 10.15, 10.3]), baseline: 14 },
  // Holes in the feed.
  { key: "holes", label: "With holes", data: every(DAY, [5, NaN, 6, Infinity, 7, 6.5]) },
  { key: "loading", label: "Loading", data: [], loading: true, ranges: RANGES.slice(0, 5) },
  { key: "empty", label: "Empty", data: [] },
]

export default function PriceChartWorstCase() {
  return (
    <div className="divide-y">
      {CASES.map(({ key, ...props }) => (
        <div key={key} className="py-6 first:pt-0">
          <PriceChart {...props} />
        </div>
      ))}
    </div>
  )
}
