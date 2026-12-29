"use client"

import * as React from "react"

import { IDEAS, LOCALE, useBank, type Plan } from "@/demos/bank"
import { useInView } from "@/demos/use-in-view"
import { ChatActivity } from "@/registry/bips/ui/chat-activity"
import { ChatInput } from "@/registry/bips/ui/chat-input"
import { ChatMessage } from "@/registry/bips/ui/chat-message"
import { ChatSuggestions } from "@/registry/bips/ui/chat-suggestions"
import { ChatThread } from "@/registry/bips/ui/chat-thread"
import { ConfirmCard } from "@/registry/bips/ui/confirm-card"
import { TransactionList } from "@/registry/bips/ui/transaction-list"

export default function ChatThreadDemo() {
  const { items, status, quiet, send, approve, decline, stop, retry } = useBank()
  const [ref, inView] = useInView<HTMLDivElement>({ once: true })

  // The demo opens with a question of its own.
  React.useEffect(() => {
    if (!inView) return
    const timer = window.setTimeout(() => send(IDEAS[0].label), 700)
    return () => window.clearTimeout(timer)
  }, [inView, send])

  const used = new Set(items.flatMap((item) => ("tool" in item ? [item.tool] : [])))
  const ideas = IDEAS.filter((idea) => !used.has(idea.tool)).map((idea) => idea.label)
  const last = items[items.length - 1]
  const choices = last?.type === "assistant" && !last.writing ? last.choices : undefined

  return (
    <div
      ref={ref}
      className="flex h-[35rem] w-full max-w-md flex-col rounded-[1.75rem] border bg-card text-card-foreground shadow-sm"
    >
      <ChatThread
        empty={
          <div className="mt-auto space-y-4">
            <p className="text-xl leading-7 font-semibold tracking-tight text-balance">Hi Mara, what do you need?</p>
            <ChatSuggestions suggestions={ideas} onPick={send} />
          </div>
        }
      >
        {items.map((item) => {
          switch (item.type) {
            case "person":
            case "assistant":
              return (
                <ChatMessage key={item.id} from={item.type} writing={item.writing}>
                  {item.text}
                </ChatMessage>
              )
            case "lookup":
              return (
                <ChatActivity key={item.id} state={item.state}>
                  {item.label}
                </ChatActivity>
              )
            case "view":
              return (
                <ChatMessage key={item.id} from="assistant">
                  <TransactionList
                    className="-mx-2 w-auto"
                    transactions={item.view}
                    locale={LOCALE}
                    dayTotals={false}
                  />
                </ChatMessage>
              )
            case "action":
              return (
                <ConfirmCard
                  key={item.id}
                  {...item.plan.card}
                  icon={<Picture of={item.plan.picture} />}
                  state={item.state}
                  outcome={item.receipt?.outcome ?? item.error}
                  onYes={() => approve(item.id)}
                  onNo={() => decline(item.id)}
                />
              )
            case "problem":
              return (
                <ChatActivity key={item.id} state={item.state} onRetry={retry}>
                  {item.text}
                </ChatActivity>
              )
          }
        })}
        {quiet && <ChatMessage from="assistant" writing />}
        {status === "idle" && items.length > 0 && (choices ?? ideas).length > 0 && (
          <ChatSuggestions className="mt-1" suggestions={choices ?? ideas.slice(0, 3)} onPick={send} />
        )}
      </ChatThread>
      <ChatInput
        className="m-3 mt-0 w-auto"
        onSend={send}
        busy={status === "thinking"}
        onStop={stop}
        held={status === "running"}
      />
    </div>
  )
}

const COLOURS = { theo: "#9A5BD6", jo: "#0F9D8F", rent: "#64748B" }

function Picture({ of }: { of: Plan["picture"] }) {
  if (of === "swap") {
    return (
      <span className="flex items-center">
        {/* oxlint-disable-next-line nextjs/no-img-element -- A small static logo */}
        <img src="/logos/tokens/eth.svg" alt="" className="size-9 rounded-full" />
        {/* oxlint-disable-next-line nextjs/no-img-element -- A small static logo */}
        <img src="/logos/tokens/usdc.svg" alt="" className="-ms-2.5 size-9 rounded-full ring-2 ring-card" />
      </span>
    )
  }
  if (of === "card")
    return <span className="block h-8 w-[50px] rounded-md bg-gradient-to-br from-foreground/70 to-foreground" />
  return (
    <span
      className="grid size-11 place-items-center rounded-full text-base font-semibold text-white"
      style={{ backgroundColor: COLOURS[of] }}
    >
      {{ theo: "T", jo: "J", rent: "R" }[of]}
    </span>
  )
}
