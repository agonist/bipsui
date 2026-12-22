"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { IbanInput, type IbanDetails } from "@/registry/bips/ui/iban-input"

export default function IbanInputDemo() {
  const [iban, setIban] = React.useState("")
  const [details, setDetails] = React.useState<IbanDetails | null>(null)
  const ready = details?.valid === true

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <div className="px-3 pt-1.5 pb-3">
        <h3 className="text-base font-semibold">Add a bank account</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">Payouts arrive in 1 to 2 business days.</p>
      </div>
      <IbanInput
        value={iban}
        onValueChange={(next, found) => {
          setIban(next)
          setDetails(found)
        }}
      />
      <button
        type="button"
        aria-disabled={!ready || undefined}
        onClick={() => {
          setIban("")
          setDetails(null)
        }}
        className={cn(
          "mt-2 h-14 w-full rounded-2xl px-4 text-base font-semibold",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none",
          ready ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-muted text-muted-foreground"
        )}
      >
        {ready ? `Add ${details?.countryName ?? ""} account` : "Enter an IBAN"}
      </button>
      <p className="px-3 pt-3 pb-1.5 text-xs text-muted-foreground">
        Try <span className="font-mono">DE89 3704 0044 0532 0130 00</span>, then change a digit.
      </p>
    </div>
  )
}
