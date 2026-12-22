"use client"

import { CashFlowChart, type CashFlowMonth } from "@/registry/bips/ui/cash-flow-chart"

const MONTHS: CashFlowMonth[] = [
  { month: "2026-05", in: "3240.00", out: "2871.35" },
  { month: "2026-06", in: "3240.00", out: "3012.90" },
  { month: "2026-07", in: "3240.00", out: "3904.18" },
  { month: "2026-08", in: "3618.50", out: "2446.02" },
  { month: "2026-09", in: "3240.00", out: "2790.77" },
  { month: "2026-10", in: "4180.00", out: "3121.64" },
  { month: "2026-11", in: "3264.50", out: "2688.09" },
  { month: "2026-12", in: "3240.00", out: "3350.00", projected: true },
]

export default function CashFlowChartDemo() {
  return (
    <div className="w-full max-w-md rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <CashFlowChart months={MONTHS} currency="EUR" locale="en-GB" />
    </div>
  )
}
