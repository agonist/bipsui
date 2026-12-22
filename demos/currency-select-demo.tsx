"use client"

import * as React from "react"

import { CurrencySelect } from "@/registry/bips/ui/currency-select"

import { DEMO_CURRENCIES } from "./currencies"

export default function CurrencySelectDemo() {
  const [currency, setCurrency] = React.useState("EUR")
  return (
    <CurrencySelect
      currencies={DEMO_CURRENCIES}
      recent={["EUR", "GBP"]}
      value={currency}
      onValueChange={setCurrency}
      aria-label="Account currency"
    />
  )
}
