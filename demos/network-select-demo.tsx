"use client"

import * as React from "react"

import { NetworkSelect, type Network } from "@/registry/bips/ui/network-select"
import { WalletAddress } from "@/registry/bips/ui/wallet-address"

import { DEMO_ADDRESS, DEMO_NETWORKS } from "./tokens"

const BNB_CHAIN = 56

export default function NetworkSelectDemo() {
  const [chainId, setChainId] = React.useState(8453)
  const rejectNext = React.useRef(false)

  // Stands in for the wallet: a prompt to confirm, then the chain changes.
  async function switchNetwork(network: Network) {
    await new Promise((resolve) => window.setTimeout(resolve, 1200))
    if (rejectNext.current) {
      rejectNext.current = false
      throw new Error("User rejected the request")
    }
    setChainId(network.id)
  }

  return (
    <div className="flex min-h-[28rem] w-full max-w-sm flex-col gap-3 pt-2">
      <div className="flex items-center justify-between gap-2 rounded-2xl border bg-card py-2 pr-2 pl-4 text-card-foreground shadow-sm">
        <span className="text-sm font-semibold">Swap</span>
        <div className="flex min-w-0 items-center gap-2">
          <NetworkSelect networks={DEMO_NETWORKS} value={chainId} onValueChange={switchNetwork} align="end" />
          <WalletAddress address={DEMO_ADDRESS} hideAvatar />
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <DemoButton onClick={() => setChainId(BNB_CHAIN)}>Wallet moves to BNB Chain</DemoButton>
        <DemoButton
          onClick={() => {
            rejectNext.current = true
          }}
        >
          Reject the next switch
        </DemoButton>
      </div>
    </div>
  )
}

function DemoButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border bg-card px-3 py-1.5 text-xs font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]"
    >
      {children}
    </button>
  )
}
