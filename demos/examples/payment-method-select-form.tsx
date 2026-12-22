"use client"

import * as React from "react"

import { PaymentMethodSelect } from "@/registry/bips/ui/payment-method-select"

export default function PaymentMethodSelectForm() {
  const [sent, setSent] = React.useState<string | null>(null)
  return (
    <form
      className="w-full max-w-sm"
      onSubmit={(event) => {
        event.preventDefault()
        setSent(String(new FormData(event.currentTarget).get("refund-to")))
      }}
    >
      <PaymentMethodSelect
        label="Refund €32.10 to"
        name="refund-to"
        required
        methods={[
          { id: "card_1", brand: "amex", last4: "0005", expiry: { month: 3, year: 2030 } },
          { id: "bank_1", label: "Joint account", last4: "3000", description: "Arrives in 1 to 2 business days" },
        ]}
      />
      <button
        type="submit"
        className="mt-3 h-12 w-full touch-manipulation rounded-2xl bg-primary px-4 text-base font-semibold text-primary-foreground transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
      >
        Refund
      </button>
      <p role="status" className="mt-3 min-h-5 text-center text-sm text-muted-foreground">
        {sent && (
          <>
            Submitted <code className="font-mono text-[0.8125rem] text-foreground">refund-to={sent}</code>
          </>
        )}
      </p>
    </form>
  )
}
