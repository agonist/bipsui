"use client"

import * as React from "react"

import { ChatSuggestions } from "@/registry/bips/ui/chat-suggestions"

const IDEAS = [
  "Send 20 to Theo",
  { label: "Food this month", text: "How much did I spend on food this month?" },
  "Swap half my ETH",
  "Freeze my card",
]

export default function ChatSuggestionsDemo() {
  const [said, setSaid] = React.useState<string>()
  return (
    <div className="w-full max-w-sm space-y-4">
      <p className="text-xl leading-7 font-semibold tracking-tight">Hi Mara, what do you need?</p>
      <ChatSuggestions suggestions={IDEAS} onPick={setSaid} />
      <p aria-live="polite" className="min-h-5 text-sm leading-5 text-muted-foreground">
        {said && `Sends “${said}”`}
      </p>
    </div>
  )
}
