"use client"

import { ChatActivity } from "@/registry/bips/ui/chat-activity"
import { ChatInput } from "@/registry/bips/ui/chat-input"
import { ChatMessage } from "@/registry/bips/ui/chat-message"
import { ChatThread } from "@/registry/bips/ui/chat-thread"
import { ConfirmCard } from "@/registry/bips/ui/confirm-card"

export default function ChatThreadHistory() {
  return (
    <div className="flex h-96 w-full max-w-md flex-col rounded-[1.75rem] border bg-card text-card-foreground shadow-sm">
      <ChatThread label="Yesterday">
        <ChatMessage from="person">Did my salary come in?</ChatMessage>
        <ChatActivity state="done">Looked through your payments</ChatActivity>
        <ChatMessage from="assistant">Yes, **€3,240.00** from Northwind on Friday at 7:30.</ChatMessage>
        <ChatMessage from="person">Put 300 of it aside</ChatMessage>
        <ConfirmCard
          question="Move €300.00 to Savings?"
          details={[
            { label: "From", value: "Current account" },
            { label: "Savings after", value: "€4,812.50" },
          ]}
          state="done"
          outcome="Moved yesterday at 18:20"
        />
        <ChatMessage from="assistant">Done. That's your sixth month in a row.</ChatMessage>
      </ChatThread>
      <ChatInput className="m-3 mt-0 w-auto" onSend={() => {}} />
    </div>
  )
}
