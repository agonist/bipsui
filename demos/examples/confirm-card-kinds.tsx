"use client"

import * as React from "react"

import { ConfirmCard, type ConfirmCardProps, type ConfirmState } from "@/registry/bips/ui/confirm-card"

const wait = () => new Promise((resolve) => window.setTimeout(resolve, 1000))

/** A card that remembers its own answer. In a chat, the conversation does. */
function Ask({ outcome, ...props }: ConfirmCardProps) {
  const [state, setState] = React.useState<ConfirmState>("waiting")
  return (
    <ConfirmCard
      {...props}
      state={state}
      outcome={state === "done" ? outcome : undefined}
      onYes={() => {
        setState("running")
        void wait().then(() => setState("done"))
      }}
      onNo={() => setState("declined")}
    />
  )
}

export default function ConfirmCardKinds() {
  return (
    <div className="w-full max-w-sm space-y-4">
      <Ask
        question="Swap 0.42 ETH for 1,433.27 USDC?"
        details={[
          { label: "Rate", value: "1 ETH = 3,412.55 USDC" },
          { label: "Network fee", value: "$0.04" },
        ]}
        yesLabel="Yes, swap"
        runningLabel="Swapping"
        outcome="Swapped just now"
      />
      <Ask
        question="Send €900.00 to Jo Lindqvist?"
        details={[{ label: "To", value: "SE45 … 0041" }]}
        warning="You haven't paid Jo before. Check it's really them."
        yesLabel="Yes, send"
        runningLabel="Sending"
        outcome="Sent just now"
      />
      <Ask
        tone="danger"
        question="Close your savings account?"
        details={[{ label: "€412.50 goes to", value: "Current account" }]}
        yesLabel="Yes, close it"
        runningLabel="Closing"
        outcome="Closed"
      />
    </div>
  )
}
