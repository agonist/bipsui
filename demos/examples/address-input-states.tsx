"use client"

import { AddressInput } from "@/registry/bips/ui/address-input"

import { DEMO_ADDRESS } from "../tokens"

export default function AddressInputStates() {
  return (
    <div className="w-full max-w-sm space-y-2 rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <AddressInput label="Withdraw to" self={DEMO_ADDRESS} defaultValue={DEMO_ADDRESS} />
      <AddressInput
        label="Refund to"
        defaultValue="0x4C1d7F0A92bE6358d1C04a97e2f35b8D6097A3E2"
        error="This address can't receive USDC."
      />
    </div>
  )
}
