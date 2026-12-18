"use client"

import * as React from "react"

import { compareAmounts, isZeroAmount } from "@/registry/bips/lib/crypto-format"
import { AmountInput } from "@/registry/bips/ui/amount-input"
import { ApproveButton } from "@/registry/bips/ui/approve-button"

import { DemoButton, DemoControls } from "./demo-controls"
import { DEMO_TOKENS } from "./tokens"

const USDC = DEMO_TOKENS[1]

/** Stands in for the wallet and the chain: a prompt to confirm, then a block to wait for. */
function pretend(failNext: React.RefObject<boolean>, onRejected: () => void) {
  return async ({ submitted }: { submitted: () => void }) => {
    await wait(1100)
    if (failNext.current) {
      failNext.current = false
      onRejected()
      throw new Error("User rejected the request")
    }
    submitted()
    await wait(1600)
  }
}

export default function ApproveButtonDemo() {
  const [amount, setAmount] = React.useState("500")
  const [allowance, setAllowance] = React.useState("0")
  const failNext = React.useRef(false)
  const [armed, setArmed] = React.useState(false)
  const disarm = () => setArmed(false)

  const hasAmount = amount !== "" && !isZeroAmount(amount)
  const tooMuch = hasAmount && compareAmounts(amount, USDC.balance ?? "0") > 0

  return (
    <div className="w-full max-w-sm space-y-3">
      <div className="rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
        <div className="flex items-center justify-between px-3 pt-1.5 pb-3">
          <h3 className="text-base font-semibold">Supply USDC</h3>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">5.1% APY</span>
        </div>
        <AmountInput token={USDC} value={amount} onValueChange={setAmount} label="You supply" />
        <ApproveButton
          className="mt-3 px-1 pb-1"
          token={USDC}
          amount={amount}
          allowance={allowance}
          actionLabel="Supply"
          doneLabel="Supplied"
          disabled={!hasAmount || tooMuch}
          disabledLabel={tooMuch ? "Not enough USDC" : "Enter an amount"}
          onApprove={async (step) => {
            await pretend(failNext, disarm)(step)
            setAllowance(amount)
          }}
          onAction={async (step) => {
            await pretend(failNext, disarm)(step)
            setAllowance("0")
            setAmount("")
          }}
        />
      </div>
      <DemoControls>
        <DemoButton
          pressed={armed}
          onClick={() => {
            failNext.current = !failNext.current
            setArmed(failNext.current)
          }}
        >
          Reject the next step
        </DemoButton>
      </DemoControls>
    </div>
  )
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}
