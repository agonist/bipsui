"use client"

import * as React from "react"

import { TokenBalances } from "@/registry/bips/ui/token-balances"

import { DemoButton, DemoControls } from "../demo-controls"

type State = "loading" | "empty"

export default function TokenBalancesStates() {
  const [state, setState] = React.useState<State>("loading")

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-3 text-card-foreground shadow-sm">
        <TokenBalances tokens={[]} loading={state === "loading"} />
      </div>
      <DemoControls>
        <DemoButton pressed={state === "loading"} onClick={() => setState("loading")}>
          Loading
        </DemoButton>
        <DemoButton pressed={state === "empty"} onClick={() => setState("empty")}>
          Empty wallet
        </DemoButton>
      </DemoControls>
    </div>
  )
}
