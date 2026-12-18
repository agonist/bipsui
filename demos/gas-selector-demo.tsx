"use client"

import * as React from "react"

import { GasSelector, type GasOption } from "@/registry/bips/ui/gas-selector"

import { useInView } from "./use-in-view"

const ETH_USD = 3412.55
const GAS_UNITS = 152_000

function optionsFor(baseGwei: number): GasOption[] {
  const speeds = [
    { id: "slow", label: "Slow", tip: 0.6, eta: "~2 min" },
    { id: "standard", label: "Standard", tip: 1, eta: "~30 sec" },
    { id: "fast", label: "Fast", tip: 1.5, eta: "~12 sec" },
  ]
  return speeds.map(({ id, label, tip, eta }) => {
    const gwei = baseGwei * tip
    return { id, label, eta, gwei, feeUsd: +((gwei * GAS_UNITS * ETH_USD) / 1e9).toFixed(2) }
  })
}

export default function GasSelectorDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [speed, setSpeed] = React.useState("standard")
  const [baseGwei, setBaseGwei] = React.useState(4.2)

  React.useEffect(() => {
    if (!inView) return
    const interval = window.setInterval(() => {
      setBaseGwei((current) => Math.min(9, Math.max(2, +(current + (Math.random() - 0.5) * 0.8).toFixed(1))))
    }, 2400)
    return () => window.clearInterval(interval)
  }, [inView])

  return (
    <div ref={ref} className="w-full max-w-md">
      <div className="mb-2 flex items-center justify-between px-1 text-sm">
        <span className="font-medium">Network fee</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-positive opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-1.5 rounded-full bg-positive" />
          </span>
          Live
        </span>
      </div>
      <GasSelector options={optionsFor(baseGwei)} value={speed} onValueChange={setSpeed} />
    </div>
  )
}
