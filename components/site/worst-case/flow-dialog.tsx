"use client"

import * as React from "react"

import { FlowDialog } from "@/registry/bips/ui/flow-dialog"

const LONG = Array.from({ length: 30 }, (_, index) => `Clause ${index + 1}`)

const CASES = {
  "A long name": (
    <p className="text-sm text-muted-foreground">
      Bartholomew Fitzgerald-Montgomery, Aleksandra Wiśniewska-Kowalczyk and 1,284 others.
    </p>
  ),
  "Taller than the window": (
    <ul className="divide-y text-sm">
      {LONG.map((clause) => (
        <li key={clause} className="py-3">
          {clause}: the money may arrive later on a weekend or a bank holiday.
        </li>
      ))}
    </ul>
  ),
  "Can't be closed": null,
}
type Case = keyof typeof CASES

export default function FlowDialogWorstCase() {
  const [open, setOpen] = React.useState<Case | null>(null)
  const [shown, setShown] = React.useState<Case>("A long name")
  const busy = open === "Can't be closed"

  // The one that is on its way comes back by itself, as a request would.
  React.useEffect(() => {
    if (!busy) return
    const timer = window.setTimeout(() => setOpen(null), 4000)
    return () => window.clearTimeout(timer)
  }, [busy])

  return (
    <div className="space-y-2">
      {(Object.keys(CASES) as Case[]).map((name) => (
        <button
          key={name}
          type="button"
          onClick={() => {
            setShown(name)
            setOpen(name)
          }}
          className="min-h-11 w-full rounded-2xl bg-muted px-4 text-sm font-medium"
        >
          {name}
        </button>
      ))}
      <FlowDialog
        open={open !== null}
        onOpenChange={() => setOpen(null)}
        onBack={() => {}}
        busy={busy}
        title={
          shown === "A long name"
            ? "Send to Bartholomew Fitzgerald-Montgomery and Rindfleischetikettierung GmbH"
            : shown
        }
        description={shown === "A long name" ? "GB29 NWBK 6016 1331 9268 19 at National Westminster Bank" : undefined}
      >
        {CASES[shown]}
      </FlowDialog>
    </div>
  )
}
