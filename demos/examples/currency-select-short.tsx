"use client"

import * as React from "react"

import { CurrencySelect } from "@/registry/bips/ui/currency-select"

export default function CurrencySelectShort() {
  const [currency, setCurrency] = React.useState<string | null>(null)
  return (
    <CurrencySelect
      currencies={["EUR", "USD", "GBP", "CHF", "PLN"]}
      value={currency}
      onValueChange={setCurrency}
      placeholder="Pick a currency"
    />
  )
}
