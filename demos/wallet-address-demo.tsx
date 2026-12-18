"use client"

import { WalletAddress } from "@/registry/bips/ui/wallet-address"

import { DEMO_ADDRESS } from "./tokens"

export default function WalletAddressDemo() {
  return (
    <div className="flex flex-col items-center gap-3">
      <WalletAddress address={DEMO_ADDRESS} name="mara.eth" />
      <WalletAddress address={DEMO_ADDRESS} />
      <WalletAddress address={DEMO_ADDRESS} chars={6} hideAvatar />
    </div>
  )
}
