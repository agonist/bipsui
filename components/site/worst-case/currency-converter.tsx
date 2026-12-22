"use client"

import { CurrencyConverter } from "@/registry/bips/ui/currency-converter"

const never = () => new Promise<never>(() => {})

export default function CurrencyConverterWorstCase() {
  return (
    <div className="space-y-10">
      {/* Dollars to rials: five more digits on the other side, and a rate that keeps them. */}
      <CurrencyConverter
        currencies={[{ code: "USD", balance: "48203113402.51" }, "IRR"]}
        defaultAmount="1284950.75"
        getQuote={async () => ({
          rate: "42112.5",
          fee: "12849.51",
          expiresAt: Date.now() + 1_799_000,
          arrival: "In 3 to 5 business days, once your identity check is done",
        })}
        onContinue={() => {}}
        continueLabel="Review the transfer to Aleksandra Wiśniewska-Kowalczyk"
      />
      {/* And back: a rate with zeros after the mark, for less than a cent. */}
      <CurrencyConverter
        currencies={["IRR", "USD"]}
        defaultAmount="250"
        getQuote={async () => ({ rate: "0.0000237459" })}
        onContinue={() => {}}
      />
      {/* The fee eats the whole amount. */}
      <CurrencyConverter
        currencies={["EUR", "GBP"]}
        defaultAmount="0.40"
        getQuote={async () => ({ rate: "0.8391", fee: "0.50" })}
        onContinue={() => {}}
      />
      {/* Below the least, over the balance, no price, and still waiting for the first one. */}
      <CurrencyConverter
        currencies={["EUR", "GBP"]}
        defaultAmount="5"
        min="10"
        getQuote={async () => ({ rate: "0.8391", fee: "0" })}
        onContinue={() => {}}
      />
      <CurrencyConverter
        currencies={["EUR", "GBP"]}
        defaultAmount="500"
        getQuote={async () => {
          throw new Error("Down")
        }}
        onContinue={() => {}}
      />
      <CurrencyConverter currencies={["EUR", "GBP"]} defaultAmount="500" getQuote={never} onContinue={() => {}} />
    </div>
  )
}
