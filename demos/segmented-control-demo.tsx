"use client"

import * as React from "react"

import { SegmentedControl } from "@/registry/bips/ui/segmented-control"

const SIDES = [
  { value: "buy", label: "Buy", tone: "positive" },
  { value: "sell", label: "Sell", tone: "negative" },
] as const

const TYPES = [
  { value: "market", label: "Market" },
  { value: "limit", label: "Limit" },
  { value: "stop", label: "Stop" },
] as const

const HINTS = {
  market: "Fills now, at the best price there is.",
  limit: "Waits until the price is as good as yours.",
  stop: "Waits until the price gets to yours, then fills.",
}

export default function SegmentedControlDemo() {
  const [side, setSide] = React.useState<(typeof SIDES)[number]["value"]>("buy")
  const [type, setType] = React.useState<keyof typeof HINTS>("market")

  return (
    <div className="w-full max-w-sm space-y-3 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <SegmentedControl options={SIDES} value={side} onValueChange={setSide} aria-label="Side" />
      <SegmentedControl options={TYPES} value={type} onValueChange={setType} size="sm" aria-label="Order type" />
      <p className="px-1 text-sm text-pretty text-muted-foreground">{HINTS[type]}</p>
    </div>
  )
}
