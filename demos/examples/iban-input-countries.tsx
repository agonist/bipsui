"use client"

import { IbanInput } from "@/registry/bips/ui/iban-input"

export default function IbanInputCountries() {
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <IbanInput
        label="Payout account"
        countries={["FR", "DE", "NL", "BE"]}
        // A valid British IBAN, which these payouts can't reach.
        defaultValue="GB82WEST12345698765432"
      />
      <p className="px-3 pt-3 pb-1.5 text-xs text-muted-foreground">
        Payouts go to France, Germany, the Netherlands and Belgium. Try{" "}
        <span className="font-mono whitespace-nowrap">FR14 2004 1010 0505 0001 3M02 606</span>.
      </p>
    </div>
  )
}
