"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { formatAmount, isZeroAmount } from "@/registry/bips/lib/crypto-format"
import { AmountInput } from "@/registry/bips/ui/amount-input"
import { HealthFactor } from "@/registry/bips/ui/health-factor"

import { DEMO_TOKENS } from "./tokens"

const USDC = DEMO_TOKENS[1]

// 2.5 ETH at $3,120 backs the loan. As on Aave: borrow up to 80% of it, liquidation past 82.5%.
const COLLATERAL_USD = 2.5 * 3120
const MAX_LTV = 0.8
const LIQUIDATION_THRESHOLD = 0.825

type Mode = "borrow" | "repay"

function healthFactor(debt: number) {
  return debt <= 0 ? Infinity : (COLLATERAL_USD * LIQUIDATION_THRESHOLD) / debt
}

/** Whole micro-dollars, so the numbers in the demo stay exact enough to compare. */
function usdc(value: number) {
  return Math.max(Number(value.toFixed(6)), 0)
}

export default function HealthFactorDemo() {
  const [mode, setMode] = React.useState<Mode>("borrow")
  const [debt, setDebt] = React.useState(2100)
  const [amount, setAmount] = React.useState("600")

  const limit = mode === "borrow" ? usdc(COLLATERAL_USD * MAX_LTV - debt) : usdc(debt)
  const entered = amount !== "" && !isZeroAmount(amount) ? Number(amount) : 0
  const tooMuch = entered > limit
  const nextDebt = usdc(mode === "borrow" ? debt + entered : debt - entered)
  const ready = entered > 0 && !tooMuch
  const problem = tooMuch ? (mode === "borrow" ? "More than you can borrow" : "More than you owe") : undefined

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5 pb-2">
        <div className="flex rounded-full bg-muted p-0.5 text-sm font-medium">
          {(["borrow", "repay"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => {
                setMode(option)
                setAmount("")
              }}
              className={cn(
                "rounded-full px-3.5 py-1.5 capitalize transition-colors duration-150",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                mode === option ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option}
            </button>
          ))}
        </div>
        <span className="px-1 text-xs text-muted-foreground tabular-nums">
          Debt {formatAmount(debt, { maximumFractionDigits: 2 })} USDC
        </span>
      </div>
      <AmountInput
        token={USDC}
        value={amount}
        onValueChange={setAmount}
        label={mode === "borrow" ? "You borrow" : "You repay"}
        balance={String(limit)}
        balanceLabel={mode === "borrow" ? "Available" : "Debt"}
        error={problem}
      />
      <div className="px-4 pt-4 pb-3">
        <HealthFactor value={healthFactor(debt)} next={entered > 0 ? healthFactor(nextDebt) : undefined} />
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={() => {
          setDebt(nextDebt)
          setAmount("")
        }}
        className={cn(
          "h-14 w-full rounded-2xl px-4 text-base font-semibold",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none",
          ready
            ? "bg-primary text-primary-foreground hover:bg-primary/90"
            : problem
              ? "bg-negative/10 text-negative"
              : "bg-muted text-muted-foreground"
        )}
      >
        {problem ??
          (ready
            ? `${mode === "borrow" ? "Borrow" : "Repay"} ${formatAmount(amount)} USDC`
            : mode === "repay" && debt === 0
              ? "Nothing to repay"
              : "Enter an amount")}
      </button>
    </div>
  )
}
