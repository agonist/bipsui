"use client"

import { CardInput } from "@/registry/bips/ui/card-input"

export default function CardInputBrands() {
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-4 text-card-foreground shadow-sm">
      <CardInput
        label="Card details"
        brands={["visa", "mastercard"]}
        // An American Express number, which this shop doesn't take.
        defaultValue={{ number: "378282246310005" }}
      />
      <p className="mt-3 px-1 text-xs text-muted-foreground">
        Visa and Mastercard only. Try <span className="font-mono whitespace-nowrap">4242 4242 4242 4242</span> instead.
      </p>
    </div>
  )
}
