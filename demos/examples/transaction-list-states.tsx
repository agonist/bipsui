"use client"

import * as React from "react"

import { TransactionList } from "@/registry/bips/ui/transaction-list"

import { DemoButton, DemoControls } from "../demo-controls"

type State = "loading" | "empty"

export default function TransactionListStates() {
  const [state, setState] = React.useState<State>("loading")

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-3 text-card-foreground shadow-sm">
        <TransactionList
          transactions={[]}
          loading={state === "loading"}
          emptyMessage="Payments you make with this card show up here."
        />
      </div>
      <DemoControls>
        <DemoButton pressed={state === "loading"} onClick={() => setState("loading")}>
          Loading
        </DemoButton>
        <DemoButton pressed={state === "empty"} onClick={() => setState("empty")}>
          Nothing yet
        </DemoButton>
      </DemoControls>
    </div>
  )
}
