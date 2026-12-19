"use client"

import { formatMoney } from "@/registry/bips/lib/payment-format"
import { AllocationBar, type Allocation } from "@/registry/bips/ui/allocation-bar"

// Savings by kind, in euros, each with a colour of its own.
const SAVINGS: Allocation[] = [
  { id: "etf", label: "World ETF", value: "48123.5", color: "oklch(0.62 0.12 250)" },
  { id: "cash", label: "Savings account", value: "22950", color: "oklch(0.74 0.1 175)" },
  { id: "bonds", label: "Bonds", value: "9400.8", color: "oklch(0.8 0.1 85)" },
  { id: "btc", label: "Bitcoin", value: "3210.07", color: "oklch(0.72 0.15 55)" },
]

export default function AllocationBarSavings() {
  return (
    <div className="w-full max-w-sm rounded-3xl border bg-card p-3 text-card-foreground shadow-sm">
      <h3 className="mb-3 px-2 text-base font-semibold">Where your savings are</h3>
      <AllocationBar
        items={SAVINGS}
        showTotal={false}
        locale="en-IE"
        format={(value) => formatMoney(value, "EUR", { locale: "en-IE" })}
      />
    </div>
  )
}
