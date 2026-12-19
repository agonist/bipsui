"use client"

import type { Token } from "@/registry/bips/ui/token-icon"
import { VestingSchedule } from "@/registry/bips/ui/vesting-schedule"

// A fixed moment, so the server and the browser render the same thing. Each schedule moves on from it.
const NOW = new Date("2026-12-18T12:00:00Z")

const PENDLE: Token = {
  symbol: "PT-sUSDE-27MAR2025",
  name: "Pendle Principal Token sUSDe 27MAR2025",
  decimals: 18,
  color: "#1BE3C2",
  // A logo URL that 404s.
  logo: "https://example.com/tokens/pt-susde-missing.png",
}
const SHIB: Token = { symbol: "SHIB", name: "Shiba Inu", decimals: 18, color: "#E42D04" }
const USDC: Token = { symbol: "USDC", name: "USD Coin", decimals: 6, color: "#2775CA" }
const WBTC: Token = { symbol: "WBTC", name: "Wrapped Bitcoin", decimals: 8, color: "#F09242" }
const ARB: Token = { symbol: "ARB", name: "Arbitrum", decimals: 18, color: "#28A0F0" }

const claim = () => new Promise<void>((resolve) => window.setTimeout(resolve, 1400))

/** Vesting Schedule with the grants real contracts hold. Each one is a regression check. */
export default function VestingScheduleWorstCase() {
  return (
    <div className="space-y-10">
      {/* An 18-character symbol, a broken logo, a whale amount and daily steps for ten years: 3,652 steps, no segments. */}
      <VestingSchedule
        token={PENDLE}
        total="48203113402.512345678901234567"
        claimed="1284000000.000000000000000001"
        start="2024-03-27T00:00:00Z"
        end="2034-03-27T00:00:00Z"
        unlock={{ every: "day" }}
        now={NOW}
        onClaim={claim}
      />
      {/* Linear, live, a 12-digit total: the claimable amount shrinks to fit and ticks every second. */}
      <VestingSchedule
        token={SHIB}
        total="999999999999.999999999999999999"
        claimed="0"
        start="2025-06-01T00:00:00Z"
        cliff="2025-12-01T00:00:00Z"
        end="2027-06-01T00:00:00Z"
        now={NOW}
        onClaim={claim}
      />
      {/* One wei over a year: it rounds down to nothing until the very end. */}
      <VestingSchedule
        token={ARB}
        total="0.000000000000000001"
        start="2026-06-01T00:00:00Z"
        end="2027-06-01T00:00:00Z"
        now={NOW}
        onClaim={claim}
      />
      {/* A grant of nothing. */}
      <VestingSchedule
        token={ARB}
        total="0"
        start="2026-01-01T00:00:00Z"
        end="2028-01-01T00:00:00Z"
        unlock={{ every: "month" }}
        now={NOW}
        onClaim={claim}
      />
      {/* More claimed than has vested (a contract that pays out early, or stale data): nothing to claim, never negative. */}
      <VestingSchedule
        token={ARB}
        total="48000"
        claimed="20000"
        start="2025-10-01T00:00:00Z"
        cliff="2026-10-01T00:00:00Z"
        end="2029-10-01T00:00:00Z"
        unlock={{ every: "month" }}
        now={NOW}
        onClaim={claim}
      />
      {/* The cliff is the end: everything at once, two years out. The cliff label sits at the right edge. */}
      <VestingSchedule
        token={USDC}
        total="1250000.5"
        start="2026-12-01T00:00:00Z"
        cliff="2028-12-01T00:00:00Z"
        end="2028-12-01T00:00:00Z"
        now={NOW}
        onClaim={claim}
      />
      {/* The end before the start (bad data): everything vests at the start. */}
      <VestingSchedule
        token={ARB}
        total="1000"
        start="2026-12-01T00:00:00Z"
        end="2025-12-01T00:00:00Z"
        now={NOW}
        onClaim={claim}
      />
      {/* Starts in twelve days. */}
      <VestingSchedule
        token={ARB}
        total="1000"
        start="2026-12-30T12:00:00Z"
        end="2027-12-30T12:00:00Z"
        now={NOW}
        onClaim={claim}
      />
      {/* The next step is under six hours away: the countdown ticks every second. German, Tokyo time. */}
      <VestingSchedule
        token={WBTC}
        total="0.5"
        claimed="0.0625"
        start="2025-09-18T17:47:00Z"
        end="2027-09-18T17:47:00Z"
        unlock={{ every: "quarter" }}
        fractionDigits={8}
        locale="de-DE"
        timeZone="Asia/Tokyo"
        now={NOW}
        onClaim={claim}
      />
      {/* Fully vested, everything claimed. */}
      <VestingSchedule
        token={ARB}
        total="48000"
        claimed="48000"
        start="2021-03-16T00:00:00Z"
        cliff="2022-03-16T00:00:00Z"
        end="2025-03-16T00:00:00Z"
        unlock={{ every: "month" }}
        now={NOW}
        onClaim={claim}
      />
      {/* Read-only: no onClaim, no button. */}
      <VestingSchedule
        token={ARB}
        total="48000"
        start="2025-03-16T00:00:00Z"
        end="2029-03-16T00:00:00Z"
        unlock={{ every: "week" }}
        now={NOW}
      />
      {/* Still loading. */}
      <VestingSchedule
        token={ARB}
        total="48000"
        start="2025-03-16T00:00:00Z"
        cliff="2026-03-16T00:00:00Z"
        end="2029-03-16T00:00:00Z"
        loading
        onClaim={claim}
      />
    </div>
  )
}
