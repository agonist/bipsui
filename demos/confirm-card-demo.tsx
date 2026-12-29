"use client"

import * as React from "react"

import { ConfirmCard, type ConfirmState } from "@/registry/bips/ui/confirm-card"

import { DemoButton, DemoControls } from "./demo-controls"

export default function ConfirmCardDemo() {
  const [state, setState] = React.useState<ConfirmState>("waiting")
  const [fails, setFails] = React.useState(false)

  async function send() {
    setState("running")
    await new Promise((resolve) => window.setTimeout(resolve, 1300))
    setState(fails ? "failed" : "done")
    setFails(false)
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <ConfirmCard
        icon={
          <span className="grid size-11 place-items-center rounded-full bg-[#9A5BD6] text-base font-semibold text-white">
            T
          </span>
        }
        question="Send €20.00 to Theo Lind?"
        details={[
          { label: "To", value: "IE29 … 5678" },
          { label: "Arrives", value: "In seconds" },
          { label: "You keep", value: "€3,771.16" },
        ]}
        state={state}
        yesLabel="Yes, send"
        runningLabel="Sending"
        outcome={state === "done" ? "Sent just now" : undefined}
        onYes={send}
        onNo={() => setState("declined")}
      />
      <DemoControls>
        <DemoButton pressed={fails} onClick={() => setFails(!fails)}>
          Fail the next one
        </DemoButton>
        <DemoButton onClick={() => setState("waiting")}>Ask again</DemoButton>
      </DemoControls>
    </div>
  )
}
