"use client"

import * as React from "react"

import { PriceChart, type PricePoint } from "@/registry/bips/ui/price-chart"

// Half-hourly prices of a share over one trading day in Paris.
const OPEN = Date.UTC(2026, 11, 14, 8)
const PRICES = [
  612.4, 611.1, 608.3, 609.9, 606.2, 604.8, 605.5, 602.7, 603.9, 601.2, 603.3, 606.1, 604.4, 607.8, 609.2, 608.1, 610.6,
  609.4,
]
const DATA: PricePoint[] = PRICES.map((value, index) => ({ time: OPEN + index * 30 * 60_000, value }))
const YESTERDAY = 614.9

export default function PriceChartBaseline() {
  const [read, setRead] = React.useState<PricePoint | null>(null)
  const point = read ?? DATA[DATA.length - 1]

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <PriceChart
        label="Hermine SA, Paris"
        data={DATA}
        baseline={YESTERDAY}
        currency="EUR"
        locale="fr-FR"
        timeZone="Europe/Paris"
        plotClassName="h-36"
        onScrub={setRead}
      />
      <p className="mt-3 text-[0.8125rem] text-muted-foreground tabular-nums">
        12 shares: {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(12 * point.value)}
      </p>
    </div>
  )
}
