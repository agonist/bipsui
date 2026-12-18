"use client"

import { PaymentCard } from "@/registry/bips/ui/payment-card"

export default function PaymentCardLight() {
  return (
    <div className="w-full max-w-sm">
      {/* Only the last four digits are known, and there is no reveal button: the card just shows. */}
      <PaymentCard
        number="4242"
        brand="visa"
        holder="Mara Okafor"
        label="Physical"
        color="oklch(0.93 0.035 85)"
        textTone="dark"
      />
    </div>
  )
}
