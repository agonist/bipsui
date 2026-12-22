"use client"

import * as React from "react"

import { WalletPicker, type WalletOption } from "@/registry/bips/ui/wallet-picker"

import { DemoButton, DemoControls } from "./demo-controls"
import { DEMO_WALLETS } from "./wallets"

export default function WalletPickerDemo() {
  const [round, setRound] = React.useState(0)
  const [refuses, setRefuses] = React.useState(false)

  async function connect(_: WalletOption, { signal }: { signal: AbortSignal }) {
    await new Promise((resolve) => window.setTimeout(resolve, 1600))
    if (signal.aborted) return
    if (refuses) {
      setRefuses(false)
      // What a wallet answers when its window is closed.
      throw Object.assign(new Error("User rejected the request."), { code: 4001 })
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-2 pt-4 text-card-foreground shadow-sm">
        <h3 className="px-3 pb-2 text-base font-semibold">Connect a wallet</h3>
        <WalletPicker key={round} wallets={DEMO_WALLETS} recent="io.rabby" onConnect={connect}>
          <p className="pb-2">
            New to wallets?{" "}
            <a
              href="https://ethereum.org/en/wallets/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Learn what one does
            </a>
          </p>
        </WalletPicker>
      </div>
      <DemoControls>
        <DemoButton pressed={refuses} onClick={() => setRefuses(!refuses)}>
          Refuse the next request
        </DemoButton>
        <DemoButton onClick={() => setRound(round + 1)}>Disconnect</DemoButton>
      </DemoControls>
    </div>
  )
}
