"use client"

import { WalletPage, type WalletToken } from "@/registry/bips/pages/wallet-page"

import { DEMO_NETWORKS, DEMO_TOKENS } from "../tokens"

const [ETHEREUM, BASE, ARBITRUM] = DEMO_NETWORKS

const CHANGES: Record<string, number> = { ETH: 1.81, USDC: 0.01, WBTC: 0.17, LINK: 0.29, UNI: -2.4, ARB: 3.12 }

const ARB = {
  symbol: "ARB",
  name: "Arbitrum",
  decimals: 18,
  logo: "/logos/tokens/arb.svg",
  color: "#28A0F0",
  usdPrice: 0.92,
}

/** A demo token with another balance. */
function hold(symbol: string, balance: string, reserve?: string): WalletToken {
  const token = symbol === "ARB" ? ARB : DEMO_TOKENS.find((option) => option.symbol === symbol)!
  return { ...token, balance, reserve, change24h: CHANGES[symbol] }
}

const WALLET: Record<number, WalletToken[]> = {
  [BASE.id]: [
    hold("ETH", "2.481937402", "0.0002"),
    hold("USDC", "1250.5"),
    hold("LINK", "48.2"),
    hold("WBTC", "0.0421"),
    hold("UNI", "61.75"),
    // An airdrop nobody asked for: no price, so it stays behind "Show 1 small balance".
    { symbol: "CLAIM-NOW", name: "Claim your reward", decimals: 18, balance: "8000" },
  ],
  [ETHEREUM.id]: [hold("ETH", "0.318", "0.002"), hold("WBTC", "0.0105"), hold("USDC", "0")],
  [ARBITRUM.id]: [hold("ARB", "1840.25"), hold("USDC", "312.8"), hold("ETH", "0.0441", "0.0002")],
}

export default function WalletPageDemo() {
  return <WalletPage networks={[BASE, ETHEREUM, ARBITRUM]} tokens={WALLET} />
}
