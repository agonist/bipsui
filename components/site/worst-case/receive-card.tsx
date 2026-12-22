"use client"

import { DEMO_ADDRESS } from "@/demos/tokens"
import { WORST_NAMES, WORST_NETWORKS, WORST_TOKENS } from "@/demos/worst-case"
import { parseUnits } from "@/registry/bips/lib/crypto-format"
import { ReceiveCard } from "@/registry/bips/ui/receive-card"

// The longest network name, with no logo, so the fallback disc stands in.
const CARDONA = WORST_NETWORKS[1]
// Base, with a logo URL that fails.
const BROKEN_BASE = WORST_NETWORKS[2]
// stETH: a logo URL that 404s. PT-sUSDE-27MAR2025: an 18-character symbol and no logo at all.
const STETH = WORST_TOKENS[2]
const PENDLE = WORST_TOKENS[0]

// A request for a whale amount, every one of the 18 decimals: a long link, so a dense code.
const WHALE_REQUEST = `ethereum:${PENDLE.address}@${BROKEN_BASE.id}/transfer?address=${DEMO_ADDRESS}&uint256=${parseUnits("48203113402.512345678901234567", PENDLE.decimals)}`

// A Cardano base address from CIP-19: 103 characters, the longest people paste.
const CARDANO =
  "addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x"

// The whale request with 600 bytes of calldata, 1,362 characters in all: past the 1,273 bytes a
// code with a logo holds, so a note stands in for the code.
const OVERSIZED_REQUEST = `${WHALE_REQUEST}&data=0x${"a9059cbb".repeat(150)}`

/**
 * Receive cards with the longest names, a dense payment link, a link too long for any code with
 * a logo, broken logos and a non-EVM address.
 */
export default function ReceiveCardWorstCase() {
  return (
    <div className="flex flex-col gap-6">
      <ReceiveCard address={DEMO_ADDRESS} name={WORST_NAMES[0]} network={CARDONA} token={STETH} />
      <ReceiveCard
        address={DEMO_ADDRESS}
        value={WHALE_REQUEST}
        name={WORST_NAMES[2]}
        network={BROKEN_BASE}
        token={PENDLE}
      />
      <ReceiveCard address={DEMO_ADDRESS} value={OVERSIZED_REQUEST} network={BROKEN_BASE} />
      <ReceiveCard address={CARDANO} />
    </div>
  )
}
