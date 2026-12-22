"use client"

import { HoldButton } from "@/registry/bips/ui/hold-button"

const wait = () => new Promise((resolve) => window.setTimeout(resolve, 900))
const refuse = () => wait().then(() => Promise.reject(new Error("No")))

export default function HoldButtonWorstCase() {
  return (
    <div className="space-y-4">
      <HoldButton onConfirm={wait} againLabel="Press again to send, or press and hold until the button is full">
        Hold to send CHF 98,765,432,109.87 to Bartholomew Fitzgerald-Montgomery
      </HoldButton>
      <HoldButton
        onConfirm={refuse}
        tone="danger"
        errorMessage="We couldn't reach your bank, so nothing left your account. Check your connection and try again."
      >
        Halten, um das Konto endgültig zu schließen
      </HoldButton>
      <HoldButton onConfirm={wait} disabled>
        Hold
      </HoldButton>
      {/* No promise: done at once. */}
      <HoldButton onConfirm={() => {}}>OK</HoldButton>
    </div>
  )
}
