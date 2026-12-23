"use client"

import * as React from "react"

import { FlowDialog } from "@/registry/bips/ui/flow-dialog"

const DETAILS = [
  ["Paid with", "Visa ending in 4242"],
  ["Date", "Tuesday 22 December, 09:14"],
  ["Category", "Groceries"],
  ["Reference", "MNP-20261222-88"],
]

export default function FlowDialogSingle() {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-15 w-full touch-manipulation items-center justify-between gap-3 rounded-[1.25rem] px-3.5 text-start transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none select-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.99]"
      >
        <span>
          <span className="block text-sm font-medium">Monoprix</span>
          <span className="block text-[0.8125rem] text-muted-foreground">Groceries</span>
        </span>
        <span className="text-sm font-medium tabular-nums">-€36.12</span>
      </button>
      <FlowDialog open={open} onOpenChange={setOpen} title="Monoprix" description="€36.12, paid today">
        <dl className="divide-y border-t text-sm">
          {DETAILS.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-end font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </FlowDialog>
    </div>
  )
}
