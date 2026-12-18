"use client"

import * as React from "react"

import { TxStatus, type TxState } from "@/registry/bips/ui/tx-status"

import { DemoButton, DemoControls } from "./demo-controls"
import { DEMO_HASH } from "./tokens"
import { useInView } from "./use-in-view"

const REQUIRED = 12

export default function TxStatusDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true })
  const [run, setRun] = React.useState(0)
  const [outcome, setOutcome] = React.useState<"confirmed" | "failed">("confirmed")
  const [status, setStatus] = React.useState<TxState>("pending")
  const [confirmations, setConfirmations] = React.useState(0)

  React.useEffect(() => {
    if (!inView) return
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
  }, [run, outcome, inView])

  function replay(next: "confirmed" | "failed") {
    setStatus("pending")
    setConfirmations(0)
    setOutcome(next)
    setRun((value) => value + 1)
  }

  return (
    <div ref={ref} className="flex w-full max-w-sm flex-col items-center gap-4">
      <TxStatus
        status={status}
        title="Swap 1.5 ETH for 5,103.42 USDC"
        hash={DEMO_HASH}
        confirmations={confirmations}
        requiredConfirmations={REQUIRED}
        error="Price moved more than your slippage"
        explorerUrl="#"
      />
      <DemoControls>
        <DemoButton onClick={() => replay("confirmed")}>Replay</DemoButton>
        <DemoButton onClick={() => replay("failed")}>Simulate a failure</DemoButton>
      </DemoControls>
    </div>
  )
}
