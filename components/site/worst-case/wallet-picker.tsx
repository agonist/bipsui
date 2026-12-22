"use client"

import { WalletPicker, type WalletOption } from "@/registry/bips/ui/wallet-picker"

const WALLETS: WalletOption[] = [
  {
    id: "long",
    name: "Crypto.com DeFi Wallet (Browser Extension)",
    description: "Works with Ledger and Trezor over USB, and with your phone over WalletConnect",
    detected: true,
  },
  // The icon's server is down.
  { id: "broken", name: "Trust Wallet", icon: "/logos/wallets/missing.svg", color: "#0500FF" },
  { id: "short", name: "Ω", color: "#444" },
  { id: "arabic", name: "محفظة الراجحي", color: "#1B7F5C", detected: true },
  { id: "emoji", name: "🐸 Frog", color: "#3D9A3D" },
  { id: "install", name: "Zerion", color: "#2962EF", installUrl: "https://example.com" },
  {
    id: "long-install",
    name: "Safe{Wallet} for organisations",
    description: "Several people sign",
    installUrl: "https://example.com",
  },
]

const outcomes: Record<string, () => unknown> = {
  long: () => Object.assign(new Error("Pending"), { code: -32002 }),
  broken: () => Object.assign(new Error("Rejected"), { code: 4001 }),
}

export default function WalletPickerWorstCase() {
  return (
    <WalletPicker
      wallets={WALLETS}
      recent="arabic"
      onConnect={async ({ id }) => {
        await new Promise((resolve) => window.setTimeout(resolve, 800))
        if (outcomes[id]) throw outcomes[id]()
      }}
    >
      By connecting a wallet you agree to the terms of service and the privacy policy.
    </WalletPicker>
  )
}
