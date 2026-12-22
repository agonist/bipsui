"use client"

import * as React from "react"

import { TokenBalances, type TokenBalance } from "@/registry/bips/ui/token-balances"
import { WalletAddress } from "@/registry/bips/ui/wallet-address"

import { DEMO_ADDRESS, DEMO_TOKENS } from "./tokens"
import { useInView } from "./use-in-view"

const CHANGES: Record<string, number> = {
  ETH: 1.81,
  USDC: 0.01,
  WBTC: 0.17,
  LINK: 0.29,
  UNI: -2.4,
  ARB: 3.12,
  PEPE: -1.08,
}

const WALLET: TokenBalance[] = [
  ...DEMO_TOKENS.filter((token) => token.balance !== undefined).map((token) => ({
    ...token,
    balance: token.balance ?? "0",
    change24h: CHANGES[token.symbol],
  })),
  {
    symbol: "ARB",
    name: "Arbitrum",
    decimals: 18,
    logo: "/logos/tokens/arb.svg",
    color: "#28A0F0",
    usdPrice: 0.92,
    balance: "0.41",
    change24h: 3.12,
  },
  // What lands in every wallet sooner or later: an airdrop that wants you to visit a site.
  { symbol: "VISIT-CLAIM.XYZ", name: "Claim your reward", decimals: 18, balance: "8000" },
]

export default function TokenBalancesDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [wallet, setWallet] = React.useState(WALLET)

  // Prices move a little every few seconds, so the total rolls.
  React.useEffect(() => {
    if (!inView) return
    const timer = window.setInterval(() => {
      setWallet((tokens) =>
        tokens.map((token) =>
          token.usdPrice === undefined || token.symbol === "USDC"
            ? token
            : { ...token, usdPrice: token.usdPrice * (1 + (Math.random() - 0.5) * 0.004) }
        )
      )
    }, 2500)
    return () => window.clearInterval(timer)
  }, [inView])

  return (
    <div ref={ref} className="w-full max-w-sm rounded-[1.75rem] border bg-card p-3 text-card-foreground shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Wallet</h3>
        <WalletAddress address={DEMO_ADDRESS} name="mara.eth" />
      </div>
      <TokenBalances tokens={wallet} onTokenClick={() => {}} />
    </div>
  )
}
