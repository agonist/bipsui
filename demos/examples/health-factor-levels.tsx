"use client"

import { HealthFactor } from "@/registry/bips/ui/health-factor"

export default function HealthFactorLevels() {
  return (
    <div className="w-full max-w-sm space-y-5 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm">
      <HealthFactor value={Infinity} label="Savings" />
      <HealthFactor value={4.12} label="ETH loan" />
      <HealthFactor value={1.64} label="WBTC loan" />
      <HealthFactor value={1.04} label="LINK loan" />
    </div>
  )
}
