"use client"

import * as React from "react"

import { CurrencySelect, type CurrencyOption } from "@/registry/bips/ui/currency-select"
import { MoneyInput } from "@/registry/bips/ui/money-input"

// The names and symbols that take the most room, and a flag that doesn't load.
const CURRENCIES: CurrencyOption[] = [
  { code: "BAM", balance: "48203113402.51" },
  { code: "XCD", balance: "0.01" },
  { code: "BHD", balance: "1284.125" },
  { code: "UZS", balance: "999999999999.99" },
  { code: "IRR", icon: "/logos/currencies/missing.svg" },
  { code: "STN" },
  { code: "CHF" },
  { code: "EUR" },
  { code: "USD" },
]

export default function MoneyInputWorstCase() {
  const [currency, setCurrency] = React.useState("BAM")
  return (
    <div className="space-y-6">
      {/* The longest amount that can be typed, with a picker beside it. */}
      <MoneyInput
        label="Amount to transfer to the shared household account ending 4242"
        currency={currency}
        defaultValue="999999999999999.99"
        balance="48203113402.51"
      >
        <CurrencySelect currencies={CURRENCIES} value={currency} onValueChange={setCurrency} align="end" />
      </MoneyInput>
      {/* A currency people read as letters, on either side of the number. */}
      <MoneyInput
        currency="CHF"
        locale="de-CH"
        defaultValue="1284950.75"
        max="1000000"
        quickAmounts={["12.50", "250000", "1000000"]}
      />
      <MoneyInput currency="PLN" locale="pl-PL" defaultValue="1284950.75" balance="1284950.75" />
      {/* Digits and marks of Arabic, in a right-to-left page. */}
      <div dir="rtl">
        <MoneyInput label="المبلغ" currency="EGP" locale="ar-EG" defaultValue="1234.5" balance="2140.50" />
      </div>
      {/* Three decimals. */}
      <MoneyInput currency="BHD" defaultValue="0.125" />
      {/* Nothing to spend. */}
      <MoneyInput
        label="You send"
        currency="USD"
        balance="0"
        hint="Fees are taken from the amount, not added on top of it"
      />
      <MoneyInput
        currency="USD"
        defaultValue="250"
        error="Transfers to this country are paused until your identity check is done"
      />
      <MoneyInput currency="USD" defaultValue="250" disabled balance="1000" quickAmounts={["20", "50"]} />
    </div>
  )
}
