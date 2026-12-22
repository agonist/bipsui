"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { AddressInput, type AddressDetails, type KnownAddress } from "@/registry/bips/ui/address-input"
import { TokenIcon } from "@/registry/bips/ui/token-icon"

import { DemoButton, DemoControls } from "./demo-controls"
import { DEMO_ADDRESS, DEMO_TOKENS } from "./tokens"

const USDC = DEMO_TOKENS[1]

const CONTACTS: KnownAddress[] = [
  { name: "Mara Okafor", address: DEMO_ADDRESS },
  { name: "Ledger", address: "0x4C1d7F0A92bE6358d1C04a97e2f35b8D6097A3E2" },
  { name: "Coinbase", address: "0xF27b05c6E13984AD50Ce7162Fb98D30a4e61C58B" },
]

/** Starts with 8a3f and ends with b19d, like Mara's: what address poisoning leaves in a history. */
const LOOKALIKE = "0x8a3F77C2D1A05be94FD2b6637Ce1480a9152b19D"

// Stands in for an ENS lookup.
const NAMES: Record<string, string> = {
  "mara.eth": DEMO_ADDRESS,
  "theo.eth": "0xD19A6e4b7f3052C8e1F0a4469BD7C382350E8f14",
}

async function resolveName(name: string) {
  await new Promise((resolve) => window.setTimeout(resolve, 700))
  return NAMES[name] ?? null
}

export default function AddressInputDemo() {
  const [text, setText] = React.useState("theo.eth")
  const [details, setDetails] = React.useState<AddressDetails | null>(null)
  const ready = details?.status === "valid"
  const careful = ready && details.lookalike !== undefined

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
        <div className="flex items-center justify-between px-3 pt-1.5 pb-3">
          <h3 className="text-base font-semibold">Send</h3>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium tabular-nums">
            <TokenIcon token={USDC} size={18} />
            250 USDC
          </span>
        </div>
        <AddressInput
          value={text}
          onValueChange={setText}
          onAddressChange={(_, next) => setDetails(next)}
          resolveName={resolveName}
          known={CONTACTS}
        />
        <button
          type="button"
          disabled={!ready}
          onClick={() => setText("")}
          className={cn(
            "mt-2 h-14 w-full truncate rounded-2xl px-4 text-base font-semibold",
            "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none",
            careful
              ? "bg-warning/15 text-foreground hover:bg-warning/25"
              : ready
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-muted text-muted-foreground"
          )}
        >
          {careful
            ? "Send anyway"
            : ready
              ? `Send to ${details.known?.name ?? details.name ?? "address"}`
              : "Enter a recipient"}
        </button>
      </div>
      <DemoControls>
        <DemoButton onClick={() => setText(LOOKALIKE)}>Paste a lookalike</DemoButton>
        <DemoButton onClick={() => setText(DEMO_ADDRESS.replace("C6E3", "C6E8"))}>Mistype one character</DemoButton>
      </DemoControls>
    </div>
  )
}
