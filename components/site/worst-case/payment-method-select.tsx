"use client"

import { PaymentMethodSelect, type PaymentMethod } from "@/registry/bips/ui/payment-method-select"

const METHODS: PaymentMethod[] = [
  {
    id: "long",
    label: "Shared household account of Aleksandra Wiśniewska-Kowalczyk",
    last4: "0005",
    description: "Raiffeisenlandesbank Niederösterreich-Wien, takes 3 to 5 business days",
  },
  { id: "expired-long", brand: "amex", last4: "1005", expiry: { month: 1, year: 2024 } },
  { id: "unknown", last4: "42" },
  { id: "word", label: "Donaudampfschifffahrtsgesellschaftskonto", brand: "unionpay", last4: "0126" },
  // A far expiry, as some prepaid cards have.
  { id: "far", brand: "maestro", last4: "0604", expiry: { month: 12, year: 2049 } },
  {
    id: "blocked",
    label: "Klarna",
    unavailable: "Only for orders between €35 and €1,500, delivered to an address in the country of your bank",
  },
]

export default function PaymentMethodSelectWorstCase() {
  return (
    <div className="space-y-6">
      <PaymentMethodSelect
        methods={METHODS}
        defaultValue="long"
        details={() =>
          "You'll go to your bank's site to approve one payment of €1,284.00 to Northwind Industries Holdings GmbH & Co. KG."
        }
        onUpdate={() => {}}
        onAdd={() => {}}
        addLabel="Add a card, a bank account or a wallet"
      />
      {/* Nothing saved yet. */}
      <PaymentMethodSelect methods={[]} onAdd={() => {}} />
      {/* Everything expired: nothing can be picked. */}
      <PaymentMethodSelect methods={[METHODS[1]]} defaultValue="expired-long" />
    </div>
  )
}
