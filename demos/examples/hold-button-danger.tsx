"use client"

import { HoldButton } from "@/registry/bips/ui/hold-button"

const wait = () => new Promise((resolve) => window.setTimeout(resolve, 900))

export default function HoldButtonDanger() {
  return (
    <div className="w-full max-w-sm space-y-3 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <HoldButton tone="danger" duration={2000} onConfirm={wait} pendingLabel="Closing" doneLabel="Account closed">
        Hold to close this account
      </HoldButton>
      <HoldButton onConfirm={() => {}} disabled>
        Hold to send €0
      </HoldButton>
    </div>
  )
}
