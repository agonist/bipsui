"use client"

import * as React from "react"

import { filterOptions, type ChatCompletion } from "@/registry/bips/ui/chat-completions"
import { ChatInput, type ChatInputActions } from "@/registry/bips/ui/chat-input"
import { ChatMessage } from "@/registry/bips/ui/chat-message"
import { ChatSuggestions } from "@/registry/bips/ui/chat-suggestions"

/** Everything it can do. Each one writes an example, with the part to fill in selected. */
const COMMANDS = [
  {
    label: "Move money",
    options: [
      {
        id: "send",
        label: "Send money",
        description: "Send €20 to Theo",
        text: "Send €20 to Theo",
        blank: "€20 to Theo",
      },
      {
        id: "swap",
        label: "Swap one currency for another",
        description: "Swap €100 to dollars",
        text: "Swap €100 to dollars",
        blank: "€100 to dollars",
      },
    ],
  },
  {
    label: "Look things up",
    options: [
      { id: "balance", label: "Balance", description: "How much do I have?", text: "How much do I have?" },
      {
        id: "spending",
        label: "Spending",
        description: "What did I spend on food?",
        text: "What did I spend on food?",
        blank: "food",
      },
    ],
  },
]

const PEOPLE = [
  { name: "Theo Lind", handle: "@theo" },
  { name: "Rosa Vidal", handle: "@rosa" },
  { name: "Jo Lindqvist", handle: "@jolind" },
  { name: "Zoé Martin", handle: "@zoe" },
].map(({ name, handle }) => ({
  id: handle,
  label: name,
  description: handle,
  text: handle,
  icon: <Face name={name} />,
}))

const COMPLETIONS: ChatCompletion[] = [
  {
    trigger: "/",
    atStart: true,
    label: "Everything you can ask",
    button: { label: "Everything you can ask", icon: <Slash /> },
    empty: "Nothing like that. Ask for it in your own words.",
    options: (query) => filterOptions(COMMANDS, query),
  },
  // Yours would ask a server: `load: (query) => fetch(…)`.
  { trigger: "@", label: "People", options: (query) => filterOptions([{ options: PEOPLE }], query) },
]

export default function ChatCompletionsDemo() {
  const [said, setSaid] = React.useState("")
  const input = React.useRef<ChatInputActions>(null)
  return (
    // The list opens above the field: the room for it is there from the start.
    <div className="flex h-80 w-full max-w-md flex-col justify-end gap-4">
      {said && (
        <ChatMessage from="person" className="line-clamp-3 shrink-0">
          {said}
        </ChatMessage>
      )}
      <ChatSuggestions
        className="shrink-0"
        suggestions={[
          { label: "What can I ask?", text: "/" },
          { label: "Send to somebody", text: "Send €20 to @" },
        ]}
        onPick={(text) => (text === "/" ? input.current?.open("/") : input.current?.write(text))}
      />
      <ChatInput
        className="shrink-0"
        placeholder="Type / for ideas, or @ for people"
        completions={COMPLETIONS}
        actionsRef={input}
        onSend={setSaid}
      />
    </div>
  )
}

function Face({ name }: { name: string }) {
  return (
    <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
      {name[0]}
    </span>
  )
}

function Slash() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className="size-[18px]"
    >
      <path d="M15 5L9 19" />
    </svg>
  )
}
