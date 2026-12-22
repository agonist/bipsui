"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { PaymentCard } from "@/registry/bips/ui/payment-card"

const FULL_NUMBER = "5555555555554444"

const COLORS = [
  { name: "Graphite", value: "oklch(0.3 0.012 260)" },
  { name: "Indigo", value: "oklch(0.42 0.17 275)" },
  { name: "Pine", value: "oklch(0.42 0.08 165)" },
  { name: "Coral", value: "oklch(0.64 0.17 35)" },
]

export default function PaymentCardDemo() {
  const [revealed, setRevealed] = React.useState(false)
  // A real app fetches the full number when asked to reveal it; until then it knows the last four.
  const [number, setNumber] = React.useState(FULL_NUMBER.slice(-4))
  const [frozen, setFrozen] = React.useState(false)
  const [color, setColor] = React.useState(COLORS[0].value)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  function reveal(next: boolean) {
    setRevealed(next)
    window.clearTimeout(timer.current)
    if (next && number.length <= 4) timer.current = window.setTimeout(() => setNumber(FULL_NUMBER), 700)
  }

  return (
    <div className="w-full max-w-sm space-y-4">
      <PaymentCard
        number={number}
        brand="mastercard"
        holder="Mara Okafor"
        expiry="08/29"
        cvc="314"
        label="Virtual"
        color={color}
        revealed={revealed}
        onRevealedChange={reveal}
        frozen={frozen}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div role="radiogroup" aria-label="Card colour" className="flex gap-2">
          {COLORS.map((option) => (
            <button
              key={option.name}
              type="button"
              role="radio"
              aria-checked={color === option.value}
              aria-label={option.name}
              onClick={() => setColor(option.value)}
              className={cn(
                "relative size-6 rounded-full ring-offset-2 ring-offset-background transition-[scale,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-90",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                "before:absolute before:-inset-2",
                color === option.value && "ring-2 ring-foreground/70"
              )}
              style={{ background: option.value }}
            />
          ))}
        </div>
        <button
          type="button"
          aria-pressed={frozen}
          onClick={() => setFrozen(!frozen)}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium",
            "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
            frozen && "bg-accent"
          )}
        >
          {frozen ? "Unfreeze" : "Freeze"}
        </button>
      </div>
    </div>
  )
}
