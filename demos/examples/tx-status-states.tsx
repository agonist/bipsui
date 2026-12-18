"use client"

import { TxStatus } from "@/registry/bips/ui/tx-status"

import { DEMO_HASH } from "../tokens"

export default function TxStatusStates() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <TxStatus
        status="pending"
        title="Supply 500 USDC"
        hash={DEMO_HASH}
        confirmations={5}
        requiredConfirmations={12}
        explorerUrl="#"
      />
      <TxStatus status="confirmed" title="Approve USDC" hash={DEMO_HASH} explorerUrl="#" />
      <TxStatus
        status="failed"
        title="Swap 1.5 ETH for USDC"
        hash={DEMO_HASH}
        error="Price moved more than your slippage"
        explorerUrl="#"
      />
    </div>
  )
}
