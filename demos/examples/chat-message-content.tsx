"use client"

import { CashFlowChart } from "@/registry/bips/ui/cash-flow-chart"
import { ChatMessage } from "@/registry/bips/ui/chat-message"

export default function ChatMessageContent() {
  return (
    <div className="flex w-full max-w-md flex-col gap-4 rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <ChatMessage from="person">How has my year been going?</ChatMessage>
      <ChatMessage from="assistant">
        <CashFlowChart
          currency="EUR"
          locale="en-GB"
          months={[
            { month: "2026-07", in: "3240.00", out: "3904.18" },
            { month: "2026-08", in: "3618.50", out: "2446.02" },
            { month: "2026-09", in: "3240.00", out: "2790.77" },
            { month: "2026-10", in: "4180.00", out: "3121.64" },
            { month: "2026-11", in: "3264.50", out: "2688.09" },
          ]}
        />
      </ChatMessage>
      <ChatMessage from="assistant">
        Better since August: you have put money aside **every month** since then.
      </ChatMessage>
    </div>
  )
}
