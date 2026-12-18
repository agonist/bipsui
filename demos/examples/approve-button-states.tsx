"use client"

import { ApproveButton } from "@/registry/bips/ui/approve-button"

const USDC = { symbol: "USDC" }

// Stands in for the wallet and the chain: sent, then confirmed a moment later.
async function pretend({ submitted }: { submitted: () => void }) {
  await new Promise((resolve) => window.setTimeout(resolve, 900))
  submitted()
  await new Promise((resolve) => window.setTimeout(resolve, 1400))
}

export default function ApproveButtonStates() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div className="space-y-2">
        <p className="px-1 text-xs text-muted-foreground">The allowance already covers 200 USDC</p>
        <ApproveButton
          token={USDC}
          amount="200"
          allowance="1000"
          onApprove={pretend}
          onAction={pretend}
          actionLabel="Supply"
        />
      </div>
      <div className="space-y-2">
        <p className="px-1 text-xs text-muted-foreground">No amount entered yet</p>
        <ApproveButton
          token={USDC}
          amount=""
          allowance="0"
          onApprove={pretend}
          onAction={pretend}
          actionLabel="Supply"
          disabled
          disabledLabel="Enter an amount"
        />
      </div>
    </div>
  )
}
