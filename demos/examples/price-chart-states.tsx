"use client"

import * as React from "react"

import { PriceChart } from "@/registry/bips/ui/price-chart"

import { DemoButton, DemoControls } from "../demo-controls"

const START = Date.UTC(2026, 10, 2)
const DAY = 86_400_000
const PRICES = [18.2, 18.6, 18.1, 17.4, 17.9, 18.8, 19.6, 19.1, 19.9, 21.2, 20.6, 21.4, 22.3, 22.81]
const DATA = PRICES.map((value, index) => ({ time: START + index * DAY, value }))

const STATES = ["loading", "refreshing", "empty"] as const
const LABELS = { loading: "First load", refreshing: "Refreshing", empty: "No prices" }

export default function PriceChartStates() {
  const [state, setState] = React.useState<(typeof STATES)[number]>("loading")

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        <PriceChart
          label="Chainlink"
          data={state === "refreshing" ? DATA : []}
          loading={state !== "empty"}
          emptyMessage="This token hasn't traded yet."
          plotClassName="h-32"
        />
      </div>
      <DemoControls>
        {STATES.map((option) => (
          <DemoButton key={option} pressed={state === option} onClick={() => setState(option)}>
            {LABELS[option]}
          </DemoButton>
        ))}
      </DemoControls>
    </div>
  )
}
