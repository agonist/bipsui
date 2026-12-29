"use client"

import * as React from "react"

import { ChatInput } from "@/registry/bips/ui/chat-input"
import { ChatMessage } from "@/registry/bips/ui/chat-message"

export default function ChatInputDemo() {
  const [said, setSaid] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  function send(text: string) {
    setSaid(text)
    setBusy(true)
    timer.current = window.setTimeout(() => setBusy(false), 2500)
  }

  function stop() {
    window.clearTimeout(timer.current)
    setBusy(false)
  }

  return (
    <div className="flex h-52 w-full max-w-md flex-col justify-end gap-4">
      {said && (
        <ChatMessage from="person" className="line-clamp-3 shrink-0">
          {said}
        </ChatMessage>
      )}
      <ChatInput
        className="shrink-0"
        defaultValue="Send 20 to Theo, and freeze my old card"
        onSend={send}
        busy={busy}
        onStop={stop}
      />
    </div>
  )
}
