"use client"

import { DEMO_ADDRESS } from "@/demos/tokens"
import { AddressInput, type KnownAddress } from "@/registry/bips/ui/address-input"

const KNOWN: KnownAddress[] = [
  { name: "Aleksandra Wiśniewska-Kowalczyk (Ledger Nano X, cold storage)", address: DEMO_ADDRESS },
  { name: "Jo", address: "0x4C1d7F0A92bE6358d1C04a97e2f35b8D6097A3E2" },
  { name: "Coinbase deposit address for Ethereum and Base", address: "0xF27b05c6E13984AD50Ce7162Fb98D30a4e61C58B" },
]

const never = () => new Promise<string>(() => {})

export default function AddressInputWorstCase() {
  return (
    <div className="space-y-6">
      {/* Long names in the chips. */}
      <AddressInput known={KNOWN} />
      {/* The known one with the long name, and its imitation. */}
      <AddressInput known={KNOWN} defaultValue={DEMO_ADDRESS} />
      <AddressInput known={KNOWN} defaultValue="0x8a3F77C2D1A05be94FD2b6637Ce1480a9152b19D" />
      {/* A subdomain as long as real ones get, still being looked up, and one nobody has. */}
      <AddressInput defaultValue="treasury.operations.steakhouse-financial.eth" resolveName={never} />
      <AddressInput defaultValue="treasury.operations.steakhouse-financial.eth" resolveName={async () => null} />
      {/* A transaction hash instead of an address: 66 characters. */}
      <AddressInput defaultValue="0x5a1c8f0e7b3d92c46e8fa07d15bb3c9e2f4d6a8091c3e5b7d9f1a2c4e6b80d93" />
      {/* Copied out of a chat, one character short. */}
      <AddressInput defaultValue={DEMO_ADDRESS.slice(0, -1)} />
      <AddressInput
        label="Recipient on Arbitrum One (not Ethereum mainnet)"
        defaultValue={DEMO_ADDRESS}
        self={DEMO_ADDRESS}
        error="This address belongs to a sanctioned entity and can't receive transfers from this app."
      />
      <AddressInput defaultValue={DEMO_ADDRESS} disabled />
    </div>
  )
}
