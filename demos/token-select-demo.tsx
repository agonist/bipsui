"use client"

import * as React from "react"

import { TokenSelect, type TokenOption } from "@/registry/bips/ui/token-select"

import { DEMO_TOKENS } from "./tokens"

export default function TokenSelectDemo() {
  const [token, setToken] = React.useState<TokenOption | null>(DEMO_TOKENS[0])
  const [other, setOther] = React.useState<TokenOption | null>(null)

  return (
    <div className="flex min-h-[31rem] items-start gap-3 pt-6">
      <TokenSelect tokens={DEMO_TOKENS} value={token} onValueChange={setToken} />
      <TokenSelect tokens={DEMO_TOKENS} value={other} onValueChange={setOther} align="end" />
    </div>
  )
}
