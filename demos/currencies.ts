import type { CurrencyOption } from "@/registry/bips/ui/currency-select"

/** Sample currencies for the demos. Balances and rates are made up; the flags live in public/logos/currencies. */
export const DEMO_CURRENCIES: CurrencyOption[] = [
  { code: "EUR", balance: "2140.50" },
  { code: "USD", balance: "860.00" },
  { code: "GBP", balance: "35.20" },
  { code: "JPY" },
  { code: "CHF" },
  { code: "PLN" },
  { code: "SEK" },
  { code: "BRL" },
  { code: "INR" },
  { code: "CAD" },
  { code: "AUD" },
  { code: "MXN" },
].map((currency) => ({ ...currency, icon: `/logos/currencies/${currency.code.toLowerCase()}.svg` }))

/** Units of each currency in one euro. */
export const DEMO_RATES: Record<string, number> = {
  EUR: 1,
  USD: 1.0842,
  GBP: 0.8391,
  JPY: 169.27,
  CHF: 0.9354,
  PLN: 4.2518,
  SEK: 11.342,
  BRL: 6.1875,
  INR: 91.436,
  CAD: 1.5031,
  AUD: 1.6524,
  MXN: 21.984,
}
