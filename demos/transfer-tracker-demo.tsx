"use client"

import * as React from "react"

import { TransferTracker, type TransferStep } from "@/registry/bips/ui/transfer-tracker"

import { DemoButton, DemoControls } from "./demo-controls"
import { useInView } from "./use-in-view"

const STEPS: TransferStep[] = [
  { id: "sent", title: "You sent €500.00", description: "From Checking ·· 2208", time: "2026-12-14T09:12:00Z" },
  { id: "received", title: "We received your euros", time: "2026-12-14T09:14:00Z" },
  { id: "converted", title: "Converted to £417.44", description: "At €1 = £0.8391", time: "2026-12-14T09:15:00Z" },
  { id: "paid", title: "On its way to Jo's bank", description: "Usually within two hours", time: "Today" },
  { id: "arrived", title: "Jo Lindqvist has £417.44", time: "2026-12-14" },
]

const START = 2

export default function TransferTrackerDemo() {
  const [ref, seen] = useInView<HTMLDivElement>({ once: true })
  const [done, setDone] = React.useState(START)
  const [held, setHeld] = React.useState(false)

  // One step completes by itself, a moment after the tracker comes into view.
  React.useEffect(() => {
    if (!seen) return
    const timer = window.setTimeout(() => setDone((count) => Math.max(count, START + 1)), 1800)
    return () => window.clearTimeout(timer)
  }, [seen])

  return (
    <div ref={ref} className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        <TransferTracker
          steps={STEPS}
          done={done}
          timeZone="Europe/London"
          locale="en-GB"
          problem={
            held && done < STEPS.length
              ? {
                  message: "Jo's bank wants to know what this payment is for.",
                  action: (
                    <button
                      type="button"
                      onClick={() => setHeld(false)}
                      className="h-9 touch-manipulation rounded-full bg-primary px-4 text-[0.8125rem] font-semibold text-primary-foreground transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
                    >
                      Say what it&apos;s for
                    </button>
                  ),
                }
              : undefined
          }
        />
      </div>
      <DemoControls>
        <DemoButton
          onClick={() => {
            setHeld(false)
            setDone(done === STEPS.length ? START : done + 1)
          }}
        >
          {done === STEPS.length ? "Start over" : "Next step"}
        </DemoButton>
        <DemoButton pressed={held} onClick={() => setHeld(!held)}>
          Hold it up
        </DemoButton>
      </DemoControls>
    </div>
  )
}
