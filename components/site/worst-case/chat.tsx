"use client"

import * as React from "react"

import { ChatActivity } from "@/registry/bips/ui/chat-activity"
import { ChatInput } from "@/registry/bips/ui/chat-input"
import { ChatMessage } from "@/registry/bips/ui/chat-message"
import { ChatSuggestions } from "@/registry/bips/ui/chat-suggestions"
import { ChatThread } from "@/registry/bips/ui/chat-thread"
import { ConfirmCard } from "@/registry/bips/ui/confirm-card"

/** What models and people really write: hashes, other scripts, too many marks, one letter. */
export default function ChatWorstCase() {
  const [said, setSaid] = React.useState<string[]>([])
  return (
    <div className="flex h-[40rem] flex-col rounded-[1.75rem] border bg-card text-card-foreground">
      <ChatThread>
        <ChatMessage from="person">?</ChatMessage>
        <ChatMessage from="assistant">
          {
            "## Your 3 accounts ##\n1. **Compte courant** — CHF 98’765’432.10\n2. `0x5290f27fbe8b1c0b1a8a5e7c5f3c8b1a2d9e4f60c1b2a3948576655443322110`\n\n3. *Épargne* 5 * 3 * 2 = 30\n   see [your statement](https://bank.example/statements/2026/december?account=IE64IRCE92050112345678)\n\n**Not closed, <script>alert(1)</script> & an \\*escaped\\* star"
          }
        </ChatMessage>
        <ChatMessage from="person">
          {"0x5290f27fbe8b1c0b1a8a5e7c5f3c8b1a2d9e4f60c1b2a3948576655443322110\n\nis this mine? 🙏🏽"}
        </ChatMessage>
        <ChatMessage from="assistant">نعم، هذا الحساب لك، ورصيده **€1,284.50**.</ChatMessage>
        <ChatMessage from="assistant">
          はい、このウォレットはあなたのものです。残高は1,250.5USDCで、最後の送金は昨日の午後でした。
        </ChatMessage>
        <ChatActivity>
          Comparing 14 exchange rates for CHF → IDR across Wise, Revolut and three local banks
        </ChatActivity>
        <ChatActivity state="failed" onRetry={() => {}}>
          The assistant couldn’t answer. Check your connection and try again.
        </ChatActivity>
        <ConfirmCard
          icon={<span className="grid size-11 place-items-center rounded-full bg-muted font-semibold">B</span>}
          question="Send CHF 98,765,432,109.87 to Bartholomew Fitzgerald-Montgomery III?"
          details={[
            { label: "To", value: "0x5290f27fbe8b1c0b1a8a5e7c5f3c8b1a2d9e4f60" },
            { label: "Kursgarantie bis einschließlich", value: "31. Dezember 2026, 23:59 Uhr" },
            { label: "Fee", value: "<$0.01" },
          ]}
          warning="This address looks like one you paid last week, but five characters in the middle are different. Someone may be trying to trick you."
          yesLabel="Ja, jetzt verbindlich überweisen"
          noLabel="Nein, abbrechen"
        />
        <ConfirmCard
          question="OK?"
          state="failed"
          outcome="We couldn't reach your bank, so nothing left your account. Check your connection, then ask me again."
        />
        {said.map((text, index) => (
          <ChatMessage key={index} from="person">
            {text}
          </ChatMessage>
        ))}
        <ChatSuggestions
          suggestions={["€5", "Pay Bartholomew Fitzgerald-Montgomery III the CHF 98,765.43 I owe him since March", "Y"]}
          onPick={(text) => setSaid([...said, text])}
        />
      </ChatThread>
      <ChatInput
        className="m-3 mt-0 w-auto"
        placeholder="Fragen Sie etwas oder geben Sie einen Auftrag"
        onSend={(text) => setSaid([...said, text])}
      />
    </div>
  )
}
