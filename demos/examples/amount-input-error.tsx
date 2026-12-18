"use client"

import * as React from "react"

import { compareAmounts } from "@/registry/bips/lib/crypto-format"
import { AmountInput } from "@/registry/bips/ui/amount-input"

import { DEMO_TOKENS } from "../tokens"

const USDC = DEMO_TOKENS[1]
// The vault lets only part of the deposit out today.
const WITHDRAWABLE = "320"

export default function AmountInputError() {
  const [amount, setAmount] = React.useState("500")
  const tooMuch = amount !== "" && compareAmounts(amount, WITHDRAWABLE) > 0

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <AmountInput
        token={USDC}
        value={amount}
        onValueChange={setAmount}
        label="You withdraw"
        balance={WITHDRAWABLE}
        balanceLabel="Withdrawable"
        error={tooMuch ? `Only ${WITHDRAWABLE} USDC can leave the vault today` : undefined}
      />
    </div>
  )
}
