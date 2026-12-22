"use client"

import * as React from "react"

import { SegmentedControl } from "@/registry/bips/ui/segmented-control"

const RANGES = ["1D", "1W", "1M", "1Y", "All"].map((value) => ({ value, label: value }))

const SPEEDS = [
  { value: "instant", label: "Instant", disabled: true },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
]

const SIDES = [
  { value: "buy", label: "شراء", tone: "positive" },
  { value: "sell", label: "بيع", tone: "negative" },
] as const

export default function SegmentedControlOptions() {
  const [range, setRange] = React.useState("1M")
  const [speed, setSpeed] = React.useState("today")
  const [side, setSide] = React.useState<(typeof SIDES)[number]["value"]>("sell")

  return (
    <div className="w-full max-w-sm space-y-3 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <SegmentedControl options={RANGES} value={range} onValueChange={setRange} size="sm" aria-label="Range" />
      <SegmentedControl options={SPEEDS} value={speed} onValueChange={setSpeed} aria-label="Arrives" />
      <div dir="rtl" lang="ar">
        <SegmentedControl options={SIDES} value={side} onValueChange={setSide} aria-label="الجهة" />
      </div>
    </div>
  )
}
