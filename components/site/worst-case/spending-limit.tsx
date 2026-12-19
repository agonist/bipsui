"use client"

import { SpendingLimit, type SpendingLimitProps } from "@/registry/bips/ui/spending-limit"

// A fixed clock and zone, so the server and the browser word every reset the same way.
const NOW = new Date("2026-12-18T10:00:00Z")
const ZONE = "Europe/Paris"
const TOMORROW = "2026-12-18T23:00:00Z" // midnight in Paris
const NEXT_MONTH = "2026-12-31T23:00:00Z"

const CASES: (SpendingLimitProps & { key: string })[] = [
  // A long label next to Edit, in a narrow frame.
  {
    key: "long-label",
    label: "Monthly limit for the shared household card ending 4242 (Mara Okafor & Jo Lindqvist-Okafor)",
    spent: "1137.10",
    pending: "42.40",
    limit: "1500.00",
    currency: "EUR",
    resetsAt: NEXT_MONTH,
    onEdit: () => {},
  },
  // A whale's corporate card in yen: eighteen digits, one yen left, so amber.
  {
    key: "huge-yen",
    label: "Corporate card",
    spent: "999999999999999998",
    pending: "1",
    limit: "1000000000000000000",
    currency: "JPY",
    resetsAt: TOMORROW,
  },
  // Huge euro amounts with cents: no float would keep these.
  {
    key: "huge-euro",
    label: "Treasury budget",
    spent: "12345678901234567.89",
    pending: "98765432109876.54",
    limit: "99999999999999999.99",
    currency: "EUR",
    resetsAt: "2027-12-31T23:00:00Z",
  },
  // A zero limit, nothing spent: any payment would go over.
  { key: "zero-limit", label: "Teen card", spent: "0", limit: "0", currency: "EUR" },
  // A zero limit and a payment waiting.
  { key: "zero-limit-pending", label: "Teen card", spent: "0", pending: "4.99", limit: "0", currency: "EUR" },
  // Nothing spent, no pending, no reset date.
  { key: "nothing-spent", spent: "0", limit: "250", currency: "USD" },
  // A pending hotel hold pushes it over.
  {
    key: "pending-over",
    label: "Travel budget",
    spent: "480.00",
    pending: "32.40",
    limit: "500.00",
    currency: "EUR",
    resetsAt: TOMORROW,
  },
  // Thirty times the limit, in a currency people read as a code.
  { key: "far-over", label: "Daily ATM limit", spent: "15312.40", limit: "500", currency: "CHF", resetsAt: TOMORROW },
  // One cent over.
  { key: "cent-over", spent: "500.01", limit: "500.00", currency: "EUR", resetsAt: NEXT_MONTH },
  // Exactly the limit, half of it still pending.
  { key: "reached", spent: "250.00", pending: "250.00", limit: "500.00", currency: "EUR", resetsAt: NEXT_MONTH },
  // Three decimals.
  {
    key: "bhd",
    label: "Monthly limit",
    spent: "100.125",
    pending: "0.500",
    limit: "250.000",
    currency: "BHD",
    resetsAt: NEXT_MONTH,
  },
  // A refund bigger than this month's spending.
  { key: "refund", label: "Groceries", spent: "-25.00", limit: "500.00", currency: "EUR", resetsAt: NEXT_MONTH },
  // Resets in a few hours, and a custom warning point.
  {
    key: "today",
    label: "Daily limit",
    spent: "60",
    limit: "100",
    currency: "GBP",
    locale: "en-GB",
    warnAt: 0.5,
    resetsAt: "2026-12-18T15:30:00Z",
  },
  // A reset already past: the line goes until new figures arrive.
  { key: "stale", spent: "12.00", limit: "100.00", currency: "EUR", resetsAt: "2026-12-01T00:00:00Z" },
  // Another locale: its own money and dates.
  {
    key: "fr",
    label: "Plafond mensuel",
    spent: "1137.10",
    pending: "42.40",
    limit: "1500.00",
    currency: "EUR",
    locale: "fr-FR",
    resetsAt: "2026-12-21T23:00:00Z",
  },
]

/** Spending Limit with realistic worst-case data: huge, zero, over, three decimals, long labels. */
export default function SpendingLimitWorstCase() {
  return (
    <div className="divide-y">
      {CASES.map(({ key, ...props }) => (
        <div key={key} className="py-5 first:pt-0 last:pb-0">
          <SpendingLimit now={NOW} timeZone={ZONE} locale="en-GB" {...props} />
        </div>
      ))}
    </div>
  )
}
