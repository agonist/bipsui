"use client"

import * as React from "react"

import { ChatMessage } from "@/registry/bips/ui/chat-message"
import { ChatSuggestions } from "@/registry/bips/ui/chat-suggestions"

const FACES = { Theo: "#9A5BD6", Jo: "#0F9D8F", Rosa: "#C2410C" }

export default function ChatSuggestionsAnswers() {
  const [who, setWho] = React.useState<string>()
  return (
    <div className="flex min-h-56 w-full max-w-md flex-col gap-3 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <ChatMessage from="person">Send 20</ChatMessage>
      <ChatMessage from="assistant">Who is it for?</ChatMessage>
      {who ? (
        <ChatMessage from="person">{who}</ChatMessage>
      ) : (
        <ChatSuggestions
          label="Answers"
          suggestions={Object.entries(FACES).map(([label, colour]) => ({
            label,
            icon: <span className="rounded-full" style={{ backgroundColor: colour }} />,
          }))}
          onPick={setWho}
        />
      )}
    </div>
  )
}
