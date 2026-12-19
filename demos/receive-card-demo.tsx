"use client"

import * as React from "react"

import { ReceiveCard } from "@/registry/bips/ui/receive-card"

import { DemoButton, DemoControls } from "./demo-controls"
import { DEMO_ADDRESS, DEMO_NETWORKS, DEMO_TOKENS } from "./tokens"

const USDC = DEMO_TOKENS[1]
const MAINNETS = DEMO_NETWORKS.filter((network) => !network.testnet)

export default function ReceiveCardDemo() {
  const [chainId, setChainId] = React.useState(8453)
  const network = MAINNETS.find((option) => option.id === chainId) ?? MAINNETS[0]

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <ReceiveCard address={DEMO_ADDRESS} name="mara.eth" token={USDC} network={network} />
      {/* The same address works on every EVM network: only the warning changes. */}
      <DemoControls>
        {MAINNETS.map((option) => (
          <DemoButton key={option.id} pressed={option.id === chainId} onClick={() => setChainId(option.id)}>
            {option.name}
          </DemoButton>
        ))}
      </DemoControls>
    </div>
  )
}
