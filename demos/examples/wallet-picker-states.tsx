"use client"

import { WalletPicker, type WalletOption } from "@/registry/bips/ui/wallet-picker"

import { DEMO_WALLETS } from "../wallets"

const WALLETS: WalletOption[] = [
  { ...DEMO_WALLETS[0], description: "Try it: a request is already waiting" },
  { ...DEMO_WALLETS[2], description: "Try it: it never answers" },
  { id: "org.hearth", name: "Hearth", color: "#B4542F", description: "No icon, so its first letter" },
]

/** Every wallet here says no, each in its own way. */
async function refuse(wallet: WalletOption) {
  await new Promise((resolve) => window.setTimeout(resolve, 900))
  if (wallet.id === DEMO_WALLETS[0].id) {
    throw Object.assign(new Error("Request already pending."), { code: -32002 })
  }
  throw new Error("Timed out")
}

export default function WalletPickerStates() {
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <WalletPicker wallets={WALLETS} onConnect={refuse} />
    </div>
  )
}
