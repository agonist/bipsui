"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { formatMoney } from "@/registry/bips/lib/payment-format"
import { SpendingLimit } from "@/registry/bips/ui/spending-limit"

const BUDGETS = ["20000", "30000", "50000"]

const noSubscribe = () => () => {}

/** Midnight at the start of next Monday, in the viewer's own zone. */
function nextMonday() {
  const date = new Date()
  const daysAway = (8 - date.getDay()) % 7 || 7
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysAway).getTime()
}

export default function SpendingLimitWeekly() {
  const [budget, setBudget] = React.useState("30000")
  const [editing, setEditing] = React.useState(false)
  const cardRef = React.useRef<HTMLDivElement>(null)
  const resetsAt = React.useSyncExternalStore(noSubscribe, nextMonday, () => undefined)

  return (
    <div ref={cardRef} className="w-full max-w-sm rounded-3xl border bg-card p-5 text-card-foreground shadow-sm">
      <SpendingLimit
        label="Groceries this week"
        spent="24380"
        pending="1620"
        limit={budget}
        currency="JPY"
        locale="en-US"
        warnAt={0.9}
        resetsAt={resetsAt}
        onEdit={() => setEditing(!editing)}
      />
      {editing && (
        <div role="group" aria-label="Weekly budget" className="mt-4 flex gap-1 rounded-full bg-muted p-1">
          {BUDGETS.map((amount) => (
            <button
              key={amount}
              type="button"
              aria-pressed={amount === budget}
              onClick={() => {
                setBudget(amount)
                setEditing(false)
                // The picker goes away: focus goes back to Edit rather than to the page.
                cardRef.current?.querySelector("button")?.focus()
              }}
              className={cn(
                "h-8 flex-1 rounded-full text-[0.8125rem] font-medium tabular-nums transition-colors duration-150",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                amount === budget ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {formatMoney(amount, "JPY", { locale: "en-US" })}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
