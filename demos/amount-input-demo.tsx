"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { compareAmounts, formatAmount, isZeroAmount } from "@/registry/bips/lib/crypto-format"
import { AmountInput } from "@/registry/bips/ui/amount-input"
import { TokenSelect, type TokenOption } from "@/registry/bips/ui/token-select"

import { DEMO_TOKENS } from "./tokens"

export default function AmountInputDemo() {
  const [token, setToken] = React.useState<TokenOption>(DEMO_TOKENS[0])
  const [amount, setAmount] = React.useState("0.75")

  const hasAmount = amount !== "" && !isZeroAmount(amount)
  const tooMuch = hasAmount && token.balance !== undefined && compareAmounts(amount, token.balance) > 0
  const ready = hasAmount && !tooMuch

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <div className="flex items-center justify-between px-3 pt-1.5 pb-3">
        <h3 className="text-base font-semibold">Deposit</h3>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">4.2% APY</span>
      </div>
      <AmountInput token={token} value={amount} onValueChange={setAmount} label="You deposit">
        <TokenSelect
          tokens={DEMO_TOKENS}
          value={token}
          onValueChange={(next) => {
            setToken(next)
            // Another token has other decimals: start the amount over.
            setAmount("")
          }}
          align="end"
        />
      </AmountInput>
      <button
        type="button"
        disabled={!ready}
        onClick={() => setAmount("")}
        className={cn(
          "mt-2 h-14 w-full rounded-2xl px-4 text-base font-semibold",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none",
          ready
            ? "bg-primary text-primary-foreground hover:bg-primary/90"
            : tooMuch
              ? "bg-negative/10 text-negative"
              : "bg-muted text-muted-foreground"
        )}
      >
        {tooMuch
          ? `Not enough ${token.symbol}`
          : ready
            ? `Deposit ${formatAmount(amount)} ${token.symbol}`
            : "Enter an amount"}
      </button>
    </div>
  )
}
