"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { formatMoney } from "@/registry/bips/lib/payment-format"
import { CurrencySelect } from "@/registry/bips/ui/currency-select"
import { MoneyInput } from "@/registry/bips/ui/money-input"

import { DEMO_CURRENCIES } from "./currencies"

export default function MoneyInputDemo() {
  const [amount, setAmount] = React.useState("50")
  const [currency, setCurrency] = React.useState("EUR")
  const ready = Number(amount) >= 10 && Number(amount) <= 1000

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <h3 className="px-4 pt-2 pb-3 text-base font-semibold">Add money</h3>
      <MoneyInput
        label="Amount"
        value={amount}
        onValueChange={setAmount}
        currency={currency}
        min="10"
        max="1000"
        hint="Arrives at once"
        quickAmounts={["20", "50", "100", "200"]}
      >
        <CurrencySelect
          currencies={DEMO_CURRENCIES.slice(0, 3).map(({ code, icon }) => ({ code, icon }))}
          value={currency}
          onValueChange={setCurrency}
          align="end"
        />
      </MoneyInput>
      <button
        type="button"
        aria-disabled={!ready || undefined}
        className={cn(
          "mt-2 h-14 w-full touch-manipulation truncate rounded-2xl px-4 text-base font-semibold select-none",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none",
          ready ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-muted text-muted-foreground"
        )}
      >
        {ready ? `Add ${formatMoney(amount, currency)}` : "Enter an amount"}
      </button>
    </div>
  )
}
