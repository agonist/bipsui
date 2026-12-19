"use client"

import type { ReactNode } from "react"

import { formatMoney } from "@/registry/bips/lib/payment-format"
import { AllocationBar, type Allocation } from "@/registry/bips/ui/allocation-bar"

// A whale wallet: two million in WBTC next to a wei of stETH, an 18-character symbol, a name
// that won't fit, a logo that 404s, a holding with no colour and one worth nothing.
const WHALE: Allocation[] = [
  { id: "wbtc", label: "WBTC", value: "2041418.4097", color: "#F09242", logo: "/logos/tokens/wbtc.svg" },
  {
    id: "pt-susde",
    label: "PT-sUSDE-27MAR2025",
    value: "1247.0208",
    color: "#1BE3C2",
  },
  { id: "shib", label: "SHIB", value: "668577.18", color: "#E42D04" },
  {
    id: "steth",
    label: "stETH",
    value: "0.0000000000000034012",
    logo: "https://example.com/tokens/steth-missing.png",
  },
  { id: "usdc-e", label: "USDC.e", value: "0", color: "#2775CA" },
  { id: "usdc", label: "USDC", value: "1", color: "#2775CA", logo: "/logos/tokens/usdc.svg" },
  {
    id: "lp",
    label: "Uniswap V3 LP: WETH/USDC 0.05% #812734 (out of range)",
    value: "18234.55",
  },
  { id: "degen", label: "DEGEN 🎩", value: "4.12" },
]

// 1,284 tokens: a handful of real ones and a long tail of airdrops worth cents.
const HUGE: Allocation[] = Array.from({ length: 1284 }, (_, index) => ({
  id: `token-${index}`,
  label: index < 4 ? ["ETH", "USDC", "WBTC", "LINK"][index] : `AIRDROP-${index}`,
  value: index < 4 ? ["8469.74", "1250.5", "4092.56", "1099.44"][index] : `0.0${(index % 9) + 1}`,
}))

// Three equal thirds: largest remainder has to pick who gets the last 0.1%.
const THIRDS: Allocation[] = [
  { id: "a", label: "Savings", value: "100" },
  { id: "b", label: "Checking", value: "100" },
  { id: "c", label: "Brokerage", value: "100" },
]

const ONE: Allocation[] = [
  { id: "eth", label: "ETH", value: "0.000000000000000001", color: "#627EEA", logo: "/logos/tokens/eth.svg" },
]

// A dollar total in the tens of billions: the total shortens, the rows too.
const TREASURY: Allocation[] = [
  { id: "t-bills", label: "T-bills", value: "41250000000" },
  { id: "usdc", label: "USDC reserves", value: "9871234567.89", color: "#2775CA" },
  { id: "cash", label: "Cash at banks", value: "312000000" },
]

const EUROS: Allocation[] = [
  { id: "livret", label: "Livret A", value: "22950" },
  { id: "pea", label: "PEA", value: "48123.5" },
  { id: "btc", label: "Bitcoin", value: "3210.07", color: "#F7931A" },
]

/** The allocation bar with realistic worst-case data, for /dev/worst-case. */
export default function AllocationBarWorstCase() {
  return (
    <div className="space-y-8">
      <Case title="Whale, dust, long names, broken logo, zero">
        <AllocationBar items={WHALE} maxSegments={8} minPercent={0} />
      </Case>
      <Case title="1,284 tokens">
        <AllocationBar items={HUGE} />
      </Case>
      <Case title="Equal thirds, no colours, no total">
        <AllocationBar items={THIRDS} showTotal={false} />
      </Case>
      <Case title="One wei of one token">
        <AllocationBar items={ONE} />
      </Case>
      <Case title="Billions, two decimals of percent">
        <AllocationBar items={TREASURY} percentDecimals={2} />
      </Case>
      <Case title="Euros in French">
        <AllocationBar
          items={EUROS}
          locale="fr-FR"
          label="Patrimoine"
          format={(value) => formatMoney(value, "EUR", { locale: "fr-FR" })}
        />
      </Case>
      <Case title="Nothing held">
        <AllocationBar items={[{ id: "dai", label: "DAI", value: "0" }]} />
      </Case>
    </div>
  )
}

function Case({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 font-mono text-[11px] text-muted-foreground">{title}</div>
      {children}
    </div>
  )
}
