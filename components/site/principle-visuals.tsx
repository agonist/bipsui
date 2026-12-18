"use client"

import * as React from "react"

import { useInView } from "@/demos/use-in-view"
import { formatAmount } from "@/registry/bips/lib/crypto-format"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"

// In units of 0.0001 ETH: whole numbers, so the total stays exact.
const START = 24819
const DEPOSITS = [125, 40, 311, 87, 200]

/** A balance that keeps receiving small deposits, to show the digits rolling. */
export function GrowingBalance() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [step, setStep] = React.useState(0)

  React.useEffect(() => {
    if (!inView) return
    const interval = window.setInterval(() => setStep((current) => current + 1), 2200)
    return () => window.clearInterval(interval)
  }, [inView])

  let units = START
  for (let index = 0; index < step; index += 1) units += DEPOSITS[index % DEPOSITS.length]
  const balance = `${Math.floor(units / 10000)}.${String(units % 10000).padStart(4, "0")}`

  return (
    <div ref={ref} className="w-full max-w-56 rounded-2xl border bg-card px-4 py-3 shadow-sm">
      <div className="text-xs text-muted-foreground">Balance</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">
        <RollingNumber
          value={balance}
          format={(value) => `${formatAmount(value, { maximumFractionDigits: 4, minimumFractionDigits: 4 })} ETH`}
        />
      </div>
    </div>
  )
}
