"use client"

import * as React from "react"

import { NetworkSelect, type Network } from "@/registry/bips/ui/network-select"
import { WalletAddress } from "@/registry/bips/ui/wallet-address"

import { DEMO_ADDRESS, DEMO_NETWORKS } from "../tokens"

export default function NetworkSelectCompact() {
  const [chainId, setChainId] = React.useState(1)

  return (
    <div className="flex min-h-[26rem] w-full max-w-xs flex-col pt-2">
      <div className="flex items-center gap-1.5 rounded-full border bg-card p-1.5 pl-4 text-card-foreground shadow-sm">
        <span className="mr-auto text-sm font-semibold">Earn</span>
        <NetworkSelect
          networks={DEMO_NETWORKS}
          value={chainId}
          onValueChange={(network: Network) => setChainId(network.id)}
          compact
          align="end"
        />
        <WalletAddress address={DEMO_ADDRESS} name="mara.eth" hideAvatar />
      </div>
    </div>
  )
}
