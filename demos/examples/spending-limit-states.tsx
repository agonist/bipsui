"use client"

import { SpendingLimit } from "@/registry/bips/ui/spending-limit"

export default function SpendingLimitStates() {
  return (
    <div className="w-full max-w-sm divide-y rounded-3xl border bg-card px-5 text-card-foreground shadow-sm">
      <div className="py-5">
        <SpendingLimit label="Daily ATM limit" spent="300" limit="300" currency="EUR" locale="en-GB" />
      </div>
      <div className="py-5">
        <SpendingLimit label="Monthly limit" spent="512.40" limit="500" currency="EUR" locale="en-GB" />
      </div>
      <div className="py-5">
        {/* A hotel's deposit hold, still pending, pushes the card past its limit. */}
        <SpendingLimit
          label="Travel budget"
          spent="1380.00"
          pending="150.00"
          limit="1500"
          currency="EUR"
          locale="en-GB"
        />
      </div>
    </div>
  )
}
