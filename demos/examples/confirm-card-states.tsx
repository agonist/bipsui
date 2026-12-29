"use client"

import { ConfirmCard } from "@/registry/bips/ui/confirm-card"

const QUESTION = "Send €20.00 to Theo Lind?"
const DETAILS = [{ label: "To", value: "IE29 … 5678" }]

export default function ConfirmCardStates() {
  return (
    <div className="w-full max-w-sm space-y-4">
      <ConfirmCard question={QUESTION} details={DETAILS} state="running" runningLabel="Sending" />
      <ConfirmCard
        question={QUESTION}
        details={DETAILS}
        state="done"
        outcome="Sent at 14:02"
        action={
          <a
            href="#receipt"
            className="rounded-md font-medium underline underline-offset-4 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Receipt
          </a>
        }
      />
      <ConfirmCard
        question={QUESTION}
        details={DETAILS}
        state="failed"
        outcome="Your bank said no. Nothing was sent."
      />
      <ConfirmCard question={QUESTION} details={DETAILS} state="unknown" />
      <ConfirmCard question={QUESTION} details={DETAILS} state="replaced" />
    </div>
  )
}
