"use client"

import { ReceiveCard } from "@/registry/bips/ui/receive-card"

import { DEMO_ADDRESS } from "../tokens"

export default function ReceiveCardBare() {
  return <ReceiveCard address={DEMO_ADDRESS} />
}
