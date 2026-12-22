"use client"

import { TransferTracker, type TransferTrackerProps } from "@/registry/bips/ui/transfer-tracker"

const CASES: (TransferTrackerProps & { key: string })[] = [
  {
    key: "long",
    done: 2,
    problem: {
      message:
        "Bartholomew's bank asked for the source of these funds. Send a payslip or a contract by 21 December or the money goes back to Checking.",
      action: <button className="h-9 rounded-full bg-primary px-4 text-primary-foreground">Send a document</button>,
    },
    steps: [
      { id: "a", title: "You sent €98,765,432,109.87 from the shared household account", time: "2026-12-14T09:12:00Z" },
      {
        id: "b",
        title: "Received",
        description: "Reference 7f3a9c1e5b2d8046aa91c3e7f05b6d82",
        time: "2026-12-14T09:12:00Z",
      },
      {
        id: "c",
        title: "Checked by Bartholomew Fitzgerald-Montgomery's bank",
        time: "Usually two to three working days",
      },
      { id: "d", title: "Paid out", time: "2026-12-21" },
    ],
  },
  {
    key: "not-started",
    done: 0,
    steps: [
      { id: "a", title: "Waiting for your transfer" },
      { id: "b", title: "Done" },
    ],
  },
  { key: "one", done: 1, steps: [{ id: "a", title: "Paid", time: "2026-12-14T09:12:00Z" }] },
  // More done than there are steps, and a date that isn't one.
  {
    key: "odd",
    done: 9,
    steps: [
      { id: "a", title: "Sent", time: "2026-13-45" },
      { id: "b", title: "Arrived", time: "" },
    ],
  },
]

export default function TransferTrackerWorstCase() {
  return (
    <div className="divide-y">
      {CASES.map(({ key, ...props }) => (
        <div key={key} className="py-6 first:pt-0">
          <TransferTracker timeZone="Europe/Paris" {...props} />
        </div>
      ))}
    </div>
  )
}
