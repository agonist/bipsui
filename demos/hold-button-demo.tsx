"use client"

import * as React from "react"

import { HoldButton } from "@/registry/bips/ui/hold-button"

import { DemoButton, DemoControls } from "./demo-controls"

export default function HoldButtonDemo() {
  const [fails, setFails] = React.useState(false)

  async function send() {
    await new Promise((resolve) => window.setTimeout(resolve, 1200))
    if (fails) {
      setFails(false)
      throw new Error("The bank said no")
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
          <span className="text-muted-foreground">To Jo Lindqvist</span>
          <span className="text-xl font-semibold tracking-tight tabular-nums">€500.00</span>
        </div>
        <HoldButton onConfirm={send} doneLabel="Sent">
          Hold to send €500
        </HoldButton>
      </div>
      <DemoControls>
        <DemoButton pressed={fails} onClick={() => setFails(!fails)}>
          Fail the next one
        </DemoButton>
      </DemoControls>
    </div>
  )
}
