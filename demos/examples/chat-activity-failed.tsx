"use client"

import * as React from "react"

import { ChatActivity } from "@/registry/bips/ui/chat-activity"

export default function ChatActivityFailed() {
  const [trying, setTrying] = React.useState(false)
  React.useEffect(() => {
    if (!trying) return
    const timer = window.setTimeout(() => setTrying(false), 1200)
    return () => window.clearTimeout(timer)
  }, [trying])

  return (
    <div className="min-h-32 w-full max-w-sm space-y-4 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <ChatActivity state="failed">Your card's limit couldn't be looked up just now.</ChatActivity>
      <ChatActivity state={trying ? "running" : "failed"} onRetry={() => setTrying(true)}>
        {trying ? "Trying again" : "The assistant couldn't answer. Check your connection."}
      </ChatActivity>
    </div>
  )
}
