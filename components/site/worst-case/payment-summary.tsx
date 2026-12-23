"use client"

import { PaymentSummary, type PaymentSummaryProps } from "@/registry/bips/ui/payment-summary"

const CASES: (PaymentSummaryProps & { key: string })[] = [
  {
    key: "long",
    currency: "EUR",
    lines: [
      {
        id: "a",
        label: "12 × Cold-pressed extra virgin olive oil from Kalamata, 500 ml, gift-wrapped",
        amount: "1428.00",
        description: "Sold by Papadopoulos & Daughters Family Estate Ltd",
      },
      { id: "b", label: "Donaudampfschifffahrtsgesellschaftskapitän", amount: "10.10" },
      { id: "c", label: "Customs and import duties (estimated)", amount: "204.31" },
      { id: "d", label: "Loyalty discount for ten years with us", amount: "-164.20" },
      { id: "e", label: "Delivery", amount: "0" },
      { id: "v", label: "Includes VAT (20%, reverse charge not applicable) of", amount: "246.36", included: true },
      { id: "w", label: "Includes packaging deposit of", amount: "3.00", included: true },
    ],
  },
  // A picture taller than it is wide, next to a name that needs three lines.
  {
    key: "pictures",
    currency: "EUR",
    lines: [
      {
        id: "a",
        label: "Cold-pressed extra virgin olive oil from Kalamata, gift-wrapped",
        description: "120 × €11.90",
        amount: "1428.00",
        picture: (
          <svg viewBox="0 0 30 90" preserveAspectRatio="xMidYMid slice" className="bg-warning/30">
            <circle cx="15" cy="45" r="11" className="fill-warning" />
          </svg>
        ),
      },
      { id: "b", label: "Salt", amount: "0", picture: <span className="bg-positive/30" /> },
      { id: "c", label: "Delivery", amount: "7.90" },
    ],
  },
  // Amounts no float would keep, in a currency written as a code.
  {
    key: "huge",
    currency: "CHF",
    lines: [
      { id: "a", label: "Block trade", amount: "90071992547409931234.56" },
      { id: "b", label: "Commission", amount: "0.07" },
    ],
  },
  // More taken off than there was to pay.
  {
    key: "negative",
    currency: "USD",
    totalLabel: "Refund due",
    lines: [
      { id: "a", label: "Plan until 14 December", amount: "4.10" },
      { id: "b", label: "Unused time", amount: "-19.99" },
    ],
  },
  { key: "none", currency: "USD", lines: [] },
]

export default function PaymentSummaryWorstCase() {
  return (
    <div className="divide-y">
      {CASES.map(({ key, ...props }) => (
        <div key={key} className="py-6 first:pt-0">
          <PaymentSummary {...props} />
        </div>
      ))}
    </div>
  )
}
