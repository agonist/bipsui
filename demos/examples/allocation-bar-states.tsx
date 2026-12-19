"use client"

import * as React from "react"

import { AllocationBar, type Allocation } from "@/registry/bips/ui/allocation-bar"

import { DemoButton, DemoControls } from "../demo-controls"
import { DEMO_TOKENS } from "../tokens"

type State = "many" | "one" | "empty"

const token = (symbol: string) => DEMO_TOKENS.find((demo) => demo.symbol === symbol)

// Three real holdings and a tail of airdrops and leftovers worth a few dollars each.
const MANY: Allocation[] = [
  { id: "eth", label: "ETH", value: "8469.74", color: token("ETH")?.color, logo: token("ETH")?.logo },
  { id: "usdc", label: "USDC", value: "1250.5", color: token("USDC")?.color, logo: token("USDC")?.logo },
  { id: "link", label: "LINK", value: "1099.44", color: token("LINK")?.color, logo: token("LINK")?.logo },
  ...["UNI", "ARB", "PEPE", "DAI", "OP", "MATIC", "BLUR", "ENS", "LDO", "APE", "DEGEN", "SAFE"].map(
    (symbol, index) => ({ id: symbol.toLowerCase(), label: symbol, value: (42.18 / (index + 1)).toFixed(2) })
  ),
]

const ONE: Allocation[] = [
  { id: "eth", label: "ETH", value: "8469.74", color: "#627EEA", logo: "/logos/tokens/eth.svg" },
]

const ITEMS: Record<State, Allocation[]> = { many: MANY, one: ONE, empty: [] }

export default function AllocationBarStates() {
  const [state, setState] = React.useState<State>("many")

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-3 text-card-foreground shadow-sm">
        <AllocationBar items={ITEMS[state]} />
      </div>
      <DemoControls>
        <DemoButton pressed={state === "many"} onClick={() => setState("many")}>
          Many small holdings
        </DemoButton>
        <DemoButton pressed={state === "one"} onClick={() => setState("one")}>
          One holding
        </DemoButton>
        <DemoButton pressed={state === "empty"} onClick={() => setState("empty")}>
          Nothing held
        </DemoButton>
      </DemoControls>
    </div>
  )
}
