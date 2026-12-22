"use client"

import * as React from "react"

import { CashFlowChart, type CashFlowMonth } from "@/registry/bips/ui/cash-flow-chart"

import { DemoButton, DemoControls } from "../demo-controls"

const MONTHS: CashFlowMonth[] = [
  { month: "2026-10", in: "1840.00", out: "1622.15" },
  { month: "2026-11", in: "1840.00", out: "1904.60" },
  { month: "2026-12", in: "2310.00", out: "1512.33" },
]

const STATES = ["loading", "loaded", "empty"] as const
const LABELS = { loading: "Loading", loaded: "Three months", empty: "Nothing yet" }

export default function CashFlowChartStates() {
  const [state, setState] = React.useState<(typeof STATES)[number]>("loading")

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        <CashFlowChart months={state === "loaded" ? MONTHS : []} loading={state === "loading"} />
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
