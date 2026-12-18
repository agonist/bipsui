"use client"

import * as React from "react"

import { CodeInput } from "@/registry/bips/ui/code-input"

const RIGHT_CODE = "424242"

export default function CodeInputDemo() {
  const [round, setRound] = React.useState(0)

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card px-4 pt-5 pb-4 text-center text-card-foreground shadow-sm">
      <h3 className="text-base font-semibold">Check your phone</h3>
      <p className="mx-auto mt-1 mb-5 max-w-64 text-sm text-pretty text-muted-foreground">
        Enter the 6-digit code we sent to <span className="whitespace-nowrap text-foreground">+44 7700 900123</span>.
      </p>
      <CodeInput
        key={round}
        onComplete={async (code) => {
          await new Promise((resolve) => window.setTimeout(resolve, 700))
          if (code !== RIGHT_CODE) return false
          // Start over after a moment, so the demo can be tried again.
          window.setTimeout(() => setRound((value) => value + 1), 2000)
        }}
        onResend={() => new Promise((resolve) => window.setTimeout(resolve, 800))}
      />
      <p className="mt-4 text-xs text-muted-foreground">
        The code is <span className="font-mono">424242</span>. Anything else is wrong.
      </p>
    </div>
  )
}
