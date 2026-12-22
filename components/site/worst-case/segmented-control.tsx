"use client"

import * as React from "react"

import { SegmentedControl } from "@/registry/bips/ui/segmented-control"

const SIDES = [
  { value: "long", label: "Kaufen (Long)", tone: "positive" },
  { value: "short", label: "Verkaufen (Short)", tone: "negative" },
] as const

const TYPES = [
  { value: "market", label: "Market" },
  { value: "limit", label: "Limit" },
  { value: "stop-limit", label: "Stop limit" },
  { value: "trailing", label: "Trailing stop" },
  { value: "twap", label: "TWAP", disabled: true },
] as const

export default function SegmentedControlWorstCase() {
  const [side, setSide] = React.useState<(typeof SIDES)[number]["value"]>("short")
  const [type, setType] = React.useState<(typeof TYPES)[number]["value"]>("trailing")

  return (
    <div className="space-y-4">
      <SegmentedControl options={SIDES} value={side} onValueChange={setSide} aria-label="Side" />
      <SegmentedControl options={TYPES} value={type} onValueChange={setType} size="sm" aria-label="Order type" />
      <SegmentedControl options={SIDES} value={side} onValueChange={setSide} disabled aria-label="Side, locked" />
      <SegmentedControl options={[SIDES[0]]} value="long" onValueChange={() => {}} aria-label="One option" />
    </div>
  )
}
