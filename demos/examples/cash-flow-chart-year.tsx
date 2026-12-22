"use client"

import * as React from "react"

import { CashFlowChart, type CashFlowMonth } from "@/registry/bips/ui/cash-flow-chart"

const FLOWS = [
  ["412000", "388200"],
  ["398500", "402100"],
  ["455000", "391800"],
  ["521300", "468000"],
  ["489000", "512400"],
  ["634800", "498700"],
  ["702500", "561200"],
  ["668000", "689900"],
  ["591200", "540300"],
  ["618700", "502800"],
  ["655400", "571000"],
  ["0", "128400"],
]

const MONTHS: CashFlowMonth[] = FLOWS.map(([into, out], index) => ({
  month: `2026-${String(index + 1).padStart(2, "0")}`,
  in: into,
  out,
}))

export default function CashFlowChartYear() {
  const [month, setMonth] = React.useState("2026-08")

  return (
    <div className="w-full max-w-md rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <CashFlowChart
        months={MONTHS}
        month={month}
        onMonthChange={setMonth}
        currency="JPY"
        locale="ja-JP"
        plotClassName="h-44"
      />
    </div>
  )
}
