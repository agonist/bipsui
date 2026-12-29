"use client"

import * as React from "react"

import { useAgent, type AgentAction, type AgentLookup, type AgentModel } from "@/registry/bips/lib/agent"
import { ChatActivity } from "@/registry/bips/ui/chat-activity"
import { ChatInput } from "@/registry/bips/ui/chat-input"
import { ChatMessage } from "@/registry/bips/ui/chat-message"
import { ChatSuggestions } from "@/registry/bips/ui/chat-suggestions"
import { ChatThread } from "@/registry/bips/ui/chat-thread"
import { ConfirmCard } from "@/registry/bips/ui/confirm-card"

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

interface Subscription {
  name: string
  price: string
}

const START: Subscription[] = [
  { name: "Spotify", price: "€11.99" },
  { name: "Le Monde", price: "€9.99" },
  { name: "Gym", price: "€39.00" },
]

export default function AgentDemo() {
  const [subscriptions, setSubscriptions] = React.useState(START)

  // Reads something: it runs by itself.
  const list: AgentLookup = {
    kind: "lookup",
    label: "Looking for subscriptions",
    doneLabel: "Looked for subscriptions",
    run: () =>
      wait(800).then(() => subscriptions.map(({ name, price }) => `- **${name}**, ${price} a month`).join("\n")),
  }

  // Changes something: it is checked here, then waits for a yes.
  const cancel: AgentAction<Subscription, string> = {
    kind: "action",
    check: (input) => {
      const { name } = input as { name?: string }
      const plan = subscriptions.find((one) => one.name.toLowerCase() === name?.toLowerCase())
      const choices = subscriptions.map((one) => `Cancel ${one.name}`)
      return plan ? { ok: true, plan } : { ok: false, problem: "Which one do you want to cancel?", choices }
    },
    run: async ({ name }) => {
      await wait(1000)
      setSubscriptions((all) => all.filter((one) => one.name !== name))
      return "Cancelled just now"
    },
    describe: ({ name, price }) => `${name} won't take money again. That's **${price} a month** back.`,
  }

  const agent = useAgent<Subscription, string>({ model, tools: { list, cancel } })
  const last = agent.items[agent.items.length - 1]
  const choices = last?.type === "assistant" && last.choices

  return (
    <div className="flex h-[30rem] w-full max-w-md flex-col rounded-[1.75rem] border bg-card text-card-foreground shadow-sm">
      <ChatThread
        empty={
          <ChatSuggestions
            className="mt-auto"
            suggestions={["Which subscriptions do I have?", "Cancel Spotify", "Cancel one of them"]}
            onPick={agent.send}
          />
        }
      >
        {agent.items.map((item) => {
          if (item.type === "person" || item.type === "assistant") {
            return (
              <ChatMessage key={item.id} from={item.type} writing={item.writing}>
                {item.text}
              </ChatMessage>
            )
          }
          if (item.type === "action") {
            return (
              <ConfirmCard
                key={item.id}
                question={`Cancel ${item.plan.name}?`}
                details={[{ label: "You save", value: `${item.plan.price} a month` }]}
                state={item.state}
                outcome={item.receipt ?? item.error}
                yesLabel="Yes, cancel it"
                noLabel="No, keep it"
                runningLabel="Cancelling"
                onYes={() => agent.approve(item.id)}
                onNo={() => agent.decline(item.id)}
              />
            )
          }
          if (item.type === "lookup") {
            return (
              <ChatActivity key={item.id} state={item.state}>
                {item.label}
              </ChatActivity>
            )
          }
          return null
        })}
        {agent.quiet && <ChatMessage from="assistant" writing />}
        {choices && <ChatSuggestions label="Answers" suggestions={choices} onPick={agent.send} />}
      </ChatThread>
      <ChatInput
        className="m-3 mt-0 w-auto"
        onSend={agent.send}
        busy={agent.status === "thinking"}
        onStop={agent.stop}
        held={agent.status === "running"}
      />
    </div>
  )
}

/** Stands in for a language model. In an app this is `remoteModel("/api/chat")`. */
const model: AgentModel = async function* (turns) {
  await wait(700)
  const last = turns[turns.length - 1]
  if (last.from === "tools") {
    const { text } = last.results[0]
    yield { type: "text", text: text.startsWith("The person said no") ? "Fine, it stays as it is." : text }
  } else if (last.from === "person" && /cancel|stop/i.test(last.text)) {
    const name = /spotify|le monde|gym/i.exec(last.text)?.[0]
    yield { type: "call", call: { id: `call-${turns.length}`, name: "cancel", input: { name } } }
  } else yield { type: "call", call: { id: `call-${turns.length}`, name: "list", input: {} } }
  yield { type: "end" }
}
