"use client"

import * as React from "react"

import {
  ClosePositionDialog,
  PositionCard,
  type Position,
  type PositionCardProps,
} from "@/registry/bips/ui/position-card"

const LONG: Position = {
  market: "ETH-PERP",
  side: "long",
  leverage: 10,
  size: "1.25",
  baseSymbol: "ETH",
  entryPrice: "3351.20",
  markPrice: "3412.55",
  margin: "418.90",
  liquidationPrice: "3049.60",
}

const CASES: (PositionCardProps & { key: string })[] = [
  // A market name as long as they get, tiny prices and a size in the billions, 0.4% from liquidation.
  {
    key: "memecoin",
    position: {
      market: "1000000MOG-PERP (isolated, USDC-margined)",
      side: "short",
      leverage: 50,
      size: "48203113402.512345678901234567",
      baseSymbol: "1000000MOG",
      entryPrice: "0.0000184",
      markPrice: "0.0000187",
      margin: "17739.45",
      liquidationPrice: "0.00001878",
      funding: "-12.4",
    },
  },
  // A whale, in profit by nine figures.
  {
    key: "whale",
    position: {
      ...LONG,
      market: "BTC-PERP",
      baseSymbol: "BTC",
      size: "12840.5",
      entryPrice: "61204.10",
      markPrice: "97210.40",
      margin: "78590114.25",
      liquidationPrice: "56012.00",
      funding: "-1204113.22",
    },
  },
  // Past its liquidation price: the feed got ahead of the engine.
  { key: "gone", position: { ...LONG, markPrice: "3040.00" } },
  // Not a cent made or lost, and a loss of a fraction of a cent.
  { key: "flat", position: { ...LONG, markPrice: "3351.20" } },
  { key: "dust", position: { ...LONG, size: "0.0001", markPrice: "3351.10", margin: "0.03" } },
  // No margin known yet.
  { key: "no-margin", position: { ...LONG, margin: "0", leverage: 1.1 } },
  // Another locale and currency.
  { key: "de", position: { ...LONG, funding: "3.20" }, currency: "EUR", locale: "de-DE" },
]

export default function PositionCardWorstCase() {
  const [closing, setClosing] = React.useState<PositionCardProps | null>(null)
  return (
    <div className="divide-y">
      {CASES.map(({ key, ...props }) => (
        <div key={key} className="py-6 first:pt-0">
          <PositionCard onClose={() => setClosing(props)} {...props} />
        </div>
      ))}
      <ClosePositionDialog
        position={closing?.position ?? null}
        currency={closing?.currency}
        locale={closing?.locale}
        onDismiss={() => setClosing(null)}
        onConfirm={refuse}
      />
    </div>
  )
}

async function refuse() {
  await new Promise((resolve) => window.setTimeout(resolve, 600))
  throw new Error("The engine is busy")
}
