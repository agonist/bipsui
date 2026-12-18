"use client"

import * as React from "react"

import { formatFiat, formatPercent } from "@/registry/bips/lib/crypto-format"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { TokenIcon } from "@/registry/bips/ui/token-icon"

import { useInView } from "./use-in-view"

const OPEN = 3412.55

export default function RollingNumberDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [price, setPrice] = React.useState(OPEN)

  React.useEffect(() => {
    if (!inView) return
    const interval = window.setInterval(() => {
      setPrice((current) => Math.max(1, +(current * (1 + (Math.random() - 0.48) * 0.004)).toFixed(2)))
    }, 1600)
    return () => window.clearInterval(interval)
  }, [inView])

  const change = ((price - OPEN) / OPEN) * 100

  return (
    <div ref={ref} className="w-full max-w-xs rounded-3xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2.5">
        <TokenIcon token={{ symbol: "ETH", logo: "/logos/tokens/eth.svg", color: "#627EEA" }} size={28} />
        <div className="text-sm font-medium">Ether</div>
        <div className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">ETH / USD</div>
      </div>
      <div className="mt-4 text-4xl font-semibold tracking-tight">
        <RollingNumber value={price} format={(value) => formatFiat(Number(value))} flash />
      </div>
      <div className={change >= 0 ? "mt-1 text-sm text-positive" : "mt-1 text-sm text-negative"}>
        <RollingNumber value={change} format={(value) => formatPercent(Number(value))} /> today
      </div>
    </div>
  )
}
