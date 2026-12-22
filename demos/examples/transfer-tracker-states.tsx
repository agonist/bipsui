"use client"

import { TransferTracker } from "@/registry/bips/ui/transfer-tracker"

export default function TransferTrackerStates() {
  return (
    <div className="w-full max-w-sm divide-y rounded-3xl border bg-card px-5 text-card-foreground shadow-sm">
      <div className="py-5">
        <TransferTracker
          aria-label="Transfer to Amara Okafor"
          locale="en-GB"
          timeZone="Europe/Paris"
          done={2}
          problem={{
            tone: "error",
            message: "The account number doesn't exist. Your €80.00 comes back by Wednesday.",
          }}
          steps={[
            { id: "sent", title: "You sent €80.00", time: "2026-12-11T16:40:00Z" },
            { id: "received", title: "We received it", time: "2026-12-11T16:41:00Z" },
            { id: "paid", title: "Paid out to Amara" },
          ]}
        />
      </div>
      <div className="py-5">
        <TransferTracker
          aria-label="Transfer to Jo Lindqvist"
          locale="en-GB"
          timeZone="Europe/Paris"
          done={2}
          steps={[
            { id: "sent", title: "You sent €25.00", time: "2026-12-09T08:02:00Z" },
            { id: "arrived", title: "Jo has it", description: "Instant transfer", time: "2026-12-09T08:02:00Z" },
          ]}
        />
      </div>
    </div>
  )
}
