"use client"

import * as React from "react"

import { TxStatus, type TxState } from "@/registry/bips/ui/tx-status"

import { DEMO_HASH } from "./tokens"

const REQUIRED = 12

export default function TxStatusDemo() {
  const [run, setRun] = React.useState(0)
  const [outcome, setOutcome] = React.useState<"confirmed" | "failed">("confirmed")
  const [status, setStatus] = React.useState<TxState>("pending")
  const [confirmations, setConfirmations] = React.useState(0)

  React.useEffect(() => {
    let count = 0
    const timers: number[] = []
    timers.push(
      window.setTimeout(() => {
        const interval = window.setInterval(() => {
          count += outcome === "failed" ? 1 : 2
          if (outcome === "failed" && count >= 3) {
            window.clearInterval(interval)
            setStatus("failed")
            return
          }
          setConfirmations(Math.min(count, REQUIRED))
          if (count >= REQUIRED) {
            window.clearInterval(interval)
            timers.push(window.setTimeout(() => setStatus("confirmed"), 350))
          }
        }, 420)
        timers.push(interval)
      }, 1400)
    )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [run, outcome])

  function replay(next: "confirmed" | "failed") {
    setStatus("pending")
    setConfirmations(0)
    setOutcome(next)
    setRun((value) => value + 1)
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <TxStatus
        status={status}
        title="Swap 1.5 ETH for 5,103.42 USDC"
        hash={DEMO_HASH}
        confirmations={confirmations}
        requiredConfirmations={REQUIRED}
        error="Price moved more than your slippage"
        explorerUrl="#"
      />
      <div className="flex gap-2">
        <DemoButton onClick={() => replay("confirmed")}>Replay</DemoButton>
        <DemoButton onClick={() => replay("failed")}>Simulate a failure</DemoButton>
      </div>
    </div>
  )
}

function DemoButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-8 rounded-full border bg-card px-3.5 text-xs font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]"
    >
      {children}
    </button>
  )
}
