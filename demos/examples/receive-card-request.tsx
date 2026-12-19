"use client"

import * as React from "react"

import { formatAmount, parseUnits } from "@/registry/bips/lib/crypto-format"
import { ReceiveCard } from "@/registry/bips/ui/receive-card"

import { DemoButton, DemoControls } from "../demo-controls"
import { DEMO_ADDRESS, DEMO_NETWORKS, DEMO_TOKENS } from "../tokens"

const USDC = DEMO_TOKENS[1]
const BASE = DEMO_NETWORKS[1]
// USDC has its own contract on each network; this is Circle's on Base.
const USDC_ON_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
const AMOUNTS = ["5", "25", "120.5"]

/** An EIP-681 link: a wallet that scans it opens a transfer of this much USDC to the address. */
function paymentRequest(amount: string) {
  return `ethereum:${USDC_ON_BASE}@${BASE.id}/transfer?address=${DEMO_ADDRESS}&uint256=${parseUnits(amount, USDC.decimals)}`
}

export default function ReceiveCardRequest() {
  const [amount, setAmount] = React.useState(AMOUNTS[1])

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <ReceiveCard address={DEMO_ADDRESS} value={paymentRequest(amount)} token={USDC} network={BASE} />
      <DemoControls>
        {AMOUNTS.map((option) => (
          <DemoButton key={option} pressed={option === amount} onClick={() => setAmount(option)}>
            {formatAmount(option)} USDC
          </DemoButton>
        ))}
      </DemoControls>
    </div>
  )
}
