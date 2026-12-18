"use client"

import * as React from "react"

import { RollingNumber } from "@/registry/bips/ui/rolling-number"

import { DemoButton, DemoControls } from "../demo-controls"

const euros = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" })

export default function RollingNumberLocale() {
  const [balance, setBalance] = React.useState(1284.5)

  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-4">
      <div className="w-full rounded-3xl border bg-card p-5 text-card-foreground shadow-sm">
        <div className="text-sm text-muted-foreground">Girokonto</div>
        <div className="mt-2 text-4xl font-semibold tracking-tight">
          {/* German money uses a comma for decimals, so the component is told which mark that is. */}
          <RollingNumber value={balance} format={(value) => euros.format(Number(value))} decimalSeparator="," flash />
        </div>
      </div>
      <DemoControls>
        <DemoButton onClick={() => setBalance((value) => +(value + 120).toFixed(2))}>Receive 120 €</DemoButton>
        <DemoButton onClick={() => setBalance((value) => +(value - 38.5).toFixed(2))}>Pay 38,50 €</DemoButton>
      </DemoControls>
    </div>
  )
}
