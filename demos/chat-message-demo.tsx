"use client"

import * as React from "react"

import { ChatMessage } from "@/registry/bips/ui/chat-message"

import { DemoButton, DemoControls } from "./demo-controls"
import { useInView } from "./use-in-view"

const ANSWER = `You spent **€412.60** on going out in December. Three places make up most of it:

- **Le Servan**, €148.00 for four
- **Bar Brutal**, €96.50 over two evenings
- **Cinéma Rex**, €54.00

That's **€60 more** than in November. Do you want a limit for January?`

export default function ChatMessageDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true })
  const [length, setLength] = React.useState(0)
  const [run, setRun] = React.useState(0)

  // Uneven bursts, as they come from a language model.
  React.useEffect(() => {
    if (!inView) return
    let at = 0
    let timer = window.setTimeout(function burst() {
      at += [9, 4, 31, 7, 16][at % 5]
      setLength(at)
      if (at < ANSWER.length) timer = window.setTimeout(burst, [40, 160, 30, 90][at % 4])
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [inView, run])

  return (
    <div ref={ref} className="flex w-full max-w-md flex-col items-center gap-4">
      <div className="flex min-h-[21rem] w-full flex-col gap-4 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        <ChatMessage from="person">Where did my money go last month?</ChatMessage>
        <ChatMessage key={run} from="assistant" writing={length < ANSWER.length}>
          {ANSWER.slice(0, length)}
        </ChatMessage>
      </div>
      <DemoControls>
        <DemoButton
          onClick={() => {
            setLength(0)
            setRun(run + 1)
          }}
        >
          Write it again
        </DemoButton>
      </DemoControls>
    </div>
  )
}
