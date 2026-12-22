"use client"

import { CurrencyConverter, type ConversionRequest } from "@/registry/bips/ui/currency-converter"

import { DEMO_CURRENCIES, DEMO_RATES } from "./currencies"

// Stands in for your pricing API: a rate that moves a little, and a fee of 0.4%, at least 0.50.
async function getQuote({ from, to, amount, side }: ConversionRequest) {
  await new Promise((resolve) => window.setTimeout(resolve, 450))
  const rate = (DEMO_RATES[to] / DEMO_RATES[from]) * (1 + (Math.random() - 0.5) * 0.002)
  const cost = side === "send" ? Number(amount) : Number(amount) / rate
  return {
    rate: rate.toPrecision(6),
    fee: Math.max(0.5 * DEMO_RATES[from], cost * 0.004).toFixed(from === "JPY" ? 0 : 2),
    expiresAt: Date.now() + 45_000,
    arrival: "By tomorrow",
  }
}

export default function CurrencyConverterDemo() {
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <CurrencyConverter
        currencies={DEMO_CURRENCIES}
        defaultFrom="EUR"
        defaultTo="GBP"
        defaultAmount="500"
        recent={["EUR", "GBP", "USD"]}
        getQuote={getQuote}
        onContinue={() => {}}
      />
    </div>
  )
}
