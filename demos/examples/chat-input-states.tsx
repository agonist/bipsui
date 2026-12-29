"use client"

import { ChatInput } from "@/registry/bips/ui/chat-input"

export default function ChatInputStates() {
  return (
    <div className="w-full max-w-md space-y-4">
      <ChatInput onSend={() => {}} placeholder="Nothing typed yet" />
      <ChatInput onSend={() => {}} busy onStop={() => {}} placeholder="An answer is on its way" />
      <ChatInput onSend={() => {}} held defaultValue="Kept until the payment has gone through" />
      <ChatInput
        onSend={() => {}}
        defaultValue={"Pay these for me:\n- Rosa, 1150 for the rent\n- Theo, 20 for the cinema"}
      />
    </div>
  )
}
