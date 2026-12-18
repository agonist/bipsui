"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { CardInput, type CardDetails } from "@/registry/bips/ui/card-input"

// Card numbers that test payment sandboxes use for a decline.
const DECLINED = new Set(["4000000000000002", "4000000000009995"])

export default function CardInputDemo() {
  const [card, setCard] = React.useState<CardDetails | null>(null)
  const [phase, setPhase] = React.useState<"idle" | "paying" | "paid">("idle")
  const [declined, setDeclined] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)

  const ready = card?.complete === true && phase === "idle"

  async function pay() {
    if (!card?.complete) return
    setPhase("paying")
    await new Promise((resolve) => window.setTimeout(resolve, 1200))
    if (DECLINED.has(card.number)) {
      setDeclined(true)
      setPhase("idle")
      return
    }
    setPhase("paid")
    window.setTimeout(() => {
      // Start over with an empty form, as a checkout would after a purchase.
      setPhase("idle")
      setCard(null)
      setAttempt((value) => value + 1)
    }, 2200)
  }

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-4 text-card-foreground shadow-sm">
      <div className="mb-4 flex items-baseline justify-between gap-3 px-1">
        <h3 className="text-base font-semibold">Pay with card</h3>
        <span className="text-sm text-muted-foreground tabular-nums">€49.00</span>
      </div>
      <CardInput
        key={attempt}
        label="Card details"
        error={declined ? "Your card was declined. Try another card." : undefined}
        onChange={(next) => {
          setCard(next)
          setDeclined(false)
        }}
      />
      <button
        type="button"
        aria-disabled={!ready || undefined}
        onClick={() => void pay()}
        className={cn(
          "mt-1 h-12 w-full rounded-2xl px-4 text-base font-semibold",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none",
          phase === "paid"
            ? "bg-positive text-white dark:text-background"
            : ready || phase === "paying"
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-muted text-muted-foreground"
        )}
      >
        {phase === "paying" ? "Paying…" : phase === "paid" ? "Paid" : "Pay €49.00"}
      </button>
      <p className="mt-3 px-1 text-xs text-muted-foreground">
        Try <span className="font-mono">4242 4242 4242 4242</span>, or{" "}
        <span className="font-mono">4000 0000 0000 0002</span> for a decline.
      </p>
    </div>
  )
}
