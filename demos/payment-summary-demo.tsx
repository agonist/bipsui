"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { fromMinorUnits, toMinorUnits } from "@/registry/bips/lib/payment-format"
import { PaymentSummary, totalOf, type PaymentLine } from "@/registry/bips/ui/payment-summary"

const BASKET: PaymentLine[] = [
  { id: "oil", label: "2 × Olive oil, 500 ml", amount: "23.80" },
  { id: "salt", label: "Smoked sea salt", amount: "6.45" },
]
const EXPRESS: PaymentLine = { id: "delivery", label: "Delivery", description: "Tomorrow before noon", amount: "7.90" }
const STANDARD: PaymentLine = { id: "delivery", label: "Delivery", description: "In 3 to 5 days", amount: "0" }
const PROMO: PaymentLine = { id: "promo", label: "WELCOME5", amount: "-5.00" }

export default function PaymentSummaryDemo() {
  const [express, setExpress] = React.useState(true)
  const [promo, setPromo] = React.useState(false)
  const lines = [...BASKET, express ? EXPRESS : STANDARD, ...(promo ? [PROMO] : [])]

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <h3 className="mb-2 text-base font-semibold">Your order</h3>
      <PaymentSummary
        currency="EUR"
        locale="en-GB"
        lines={[
          ...lines,
          { id: "vat", label: "Includes VAT of", amount: vatIn(totalOf(lines, "EUR")), included: true },
        ]}
      >
        <div className="flex flex-wrap gap-2">
          <Option pressed={express} onClick={() => setExpress(!express)}>
            Express delivery
          </Option>
          <Option pressed={promo} onClick={() => setPromo(!promo)}>
            Use WELCOME5
          </Option>
        </div>
      </PaymentSummary>
    </div>
  )
}

/** The 20% VAT already inside a price: a sixth of it, to the nearest cent. */
function vatIn(total: string) {
  return fromMinorUnits((toMinorUnits(total, "EUR") + BigInt(3)) / BigInt(6), "EUR")
}

function Option({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-9 touch-manipulation rounded-full border px-3.5 text-[0.8125rem] font-medium select-none",
        "transition-[scale,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        pressed ? "border-foreground bg-foreground text-background" : "hover:bg-accent"
      )}
    >
      {children}
    </button>
  )
}
