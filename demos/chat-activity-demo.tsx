"use client"

import * as React from "react"

import { ChatActivity } from "@/registry/bips/ui/chat-activity"

import { DemoButton, DemoControls } from "./demo-controls"
import { useInView } from "./use-in-view"

const STEPS = [
  { doing: "Looking up Theo", done: "Found Theo in your contacts" },
  { doing: "Checking your balance", done: "Checked your balance" },
  { doing: "Comparing 3 exchange rates", done: "Compared 3 exchange rates" },
]

export default function ChatActivityDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true })
  const [step, setStep] = React.useState(0)

  React.useEffect(() => {
    if (!inView || step >= STEPS.length) return
    const timer = window.setTimeout(() => setStep(step + 1), 1400)
    return () => window.clearTimeout(timer)
  }, [inView, step])

  return (
    <div ref={ref} className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="min-h-32 w-full space-y-2.5 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        {STEPS.slice(0, step + 1).map(({ doing, done }, index) => (
          <ChatActivity key={doing} state={index < step ? "done" : "running"}>
            {index < step ? done : doing}
          </ChatActivity>
        ))}
      </div>
      <DemoControls>
        <DemoButton onClick={() => setStep(0)}>Play again</DemoButton>
      </DemoControls>
    </div>
  )
}
