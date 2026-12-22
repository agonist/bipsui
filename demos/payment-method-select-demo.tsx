"use client"

import * as React from "react"

import { CurrencyIcon } from "@/registry/bips/ui/currency-select"
import { PaymentMethodSelect, type PaymentMethod } from "@/registry/bips/ui/payment-method-select"

const METHODS: PaymentMethod[] = [
  { id: "visa", brand: "visa", last4: "4242", expiry: { month: 8, year: 2029 } },
  { id: "mastercard", brand: "mastercard", last4: "5454", expiry: { month: 10, year: 2026 } },
  { id: "bank", label: "Joint account", last4: "3000", description: "Takes 1 to 2 business days" },
  {
    id: "balance",
    label: "Bips balance",
    icon: <CurrencyIcon currency="EUR" size={28} />,
    unavailable: "€12.40 isn't enough for this order",
  },
]

const DETAILS: Record<string, string> = {
  visa: "Your bank may ask you to confirm in its app.",
  bank: "We'll send you to your bank to approve one payment of €49.00.",
}

export default function PaymentMethodSelectDemo() {
  const [method, setMethod] = React.useState("visa")
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <div className="flex items-baseline justify-between gap-3 px-3.5 pt-2 pb-3">
        <h3 className="text-base font-semibold">Pay with</h3>
        <span className="text-sm text-muted-foreground tabular-nums">€49.00</span>
      </div>
      <PaymentMethodSelect
        aria-label="Pay with"
        label={null}
        methods={METHODS}
        value={method}
        onValueChange={setMethod}
        details={({ id }) => DETAILS[id]}
        onUpdate={() => {}}
        onAdd={() => {}}
      />
    </div>
  )
}
