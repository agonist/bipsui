"use client"

import { PaymentCard } from "@/registry/bips/ui/payment-card"

export default function PaymentCardLogo() {
  return (
    <div className="w-full max-w-sm">
      <PaymentCard
        number="8120"
        holder="Mara Okafor"
        expiry="08/29"
        label="Gift card"
        color="oklch(0.45 0.13 300)"
        logo={
          <svg viewBox="0 0 24 24" role="img" aria-label="Halfmoon" fill="currentColor">
            <circle cx="12" cy="12" r="10.5" fillOpacity="0.3" />
            <path d="M12 1.5a10.5 10.5 0 010 21z" />
          </svg>
        }
      />
    </div>
  )
}
