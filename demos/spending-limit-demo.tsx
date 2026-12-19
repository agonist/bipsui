"use client"

import * as React from "react"

import { fromMinorUnits } from "@/registry/bips/lib/payment-format"
import { SpendingLimit } from "@/registry/bips/ui/spending-limit"

import { DemoButton, DemoControls } from "./demo-controls"

// Cents, so the demo's own sums stay whole numbers. About 72% used, with a pending lunch:
// one payment more is past 80%, four more are over the limit.
const LIMIT = 500_00
const SPENT = 324_65
const PENDING = 36_40
const PAYMENT = 42_80

const euros = (cents: number) => fromMinorUnits(cents, "EUR")

const noSubscribe = () => () => {}

/** Midnight on the first of next month, in the viewer's own zone. */
function firstOfNextMonth() {
  const date = new Date()
  return new Date(date.getFullYear(), date.getMonth() + 1, 1).getTime()
}

export default function SpendingLimitDemo() {
  const [spent, setSpent] = React.useState(SPENT)
  const [pending, setPending] = React.useState(PENDING)
  // The viewer's month, so it is made in the browser; the server leaves the reset out.
  const resetsAt = React.useSyncExternalStore(noSubscribe, firstOfNextMonth, () => undefined)
  const left = LIMIT - spent - pending

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        <SpendingLimit
          label="Monthly limit"
          spent={euros(spent)}
          pending={euros(pending)}
          limit={euros(LIMIT)}
          currency="EUR"
          locale="en-GB"
          resetsAt={resetsAt}
        />
      </div>
      <DemoControls>
        {/* A card payment is authorised first and settles a day or two later. */}
        <DemoButton onClick={() => setPending(pending + PAYMENT)}>Pay €42.80</DemoButton>
        <DemoButton onClick={() => left > 0 && setPending(pending + left)}>Pay what's left</DemoButton>
        <DemoButton
          onClick={() => {
            setSpent(spent + pending)
            setPending(0)
          }}
        >
          Settle pending
        </DemoButton>
        <DemoButton onClick={() => setSpent(Math.max(spent - PAYMENT, 0))}>Refund €42.80</DemoButton>
      </DemoControls>
    </div>
  )
}
