"use client"

import { TransferPage } from "@/registry/bips/pages/transfer-page"

import { DEMO_CURRENCIES } from "../currencies"

const BALANCES: Record<string, string> = { EUR: "3837.16", GBP: "1420.40" }
/** The ones the page has a sample rate for. */
const CURRENCIES = ["EUR", "GBP", "USD", "CHF", "SEK", "PLN"].flatMap((code) =>
  DEMO_CURRENCIES.filter((currency) => currency.code === code).map((currency) => ({
    ...currency,
    balance: BALANCES[code],
  }))
)

export default function TransferPageDemo() {
  return <TransferPage currencies={CURRENCIES} />
}
