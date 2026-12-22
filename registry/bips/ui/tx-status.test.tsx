// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { TxStatus } from "./tx-status"

const said = () => screen.getByRole("status").textContent

describe("TxStatus", () => {
  it("fades the spinner out, still turning, as the first confirmation brings in the ring", async () => {
    const { container, rerender } = render(<TxStatus status="pending" title="Swap 1.5 ETH" />)
    const rings = () => container.querySelectorAll("svg[data-ring]")
    const spinner = () => container.querySelector("svg.animate-spin")
    expect(rings()).toHaveLength(1)
    expect(spinner()).not.toBeNull()

    rerender(<TxStatus status="pending" title="Swap 1.5 ETH" confirmations={1} />)
    // Both are there during the hand-off, and the leaving spinner keeps turning.
    expect(rings()).toHaveLength(2)
    expect(spinner()).not.toBeNull()

    await waitFor(() => expect(spinner()).toBeNull())
    expect(rings()).toHaveLength(1)
  })

  it("says each stage once, not every confirmation", () => {
    const { rerender } = render(<TxStatus status="pending" title="Swap" />)
    expect(said()).toBe("Waiting for the network")
    rerender(<TxStatus status="pending" title="Swap" confirmations={1} />)
    expect(said()).toBe("Confirming")
    rerender(<TxStatus status="pending" title="Swap" confirmations={2} />)
    expect(said()).toBe("Confirming")
    rerender(<TxStatus status="failed" title="Swap" error="Slippage was too low." />)
    expect(said()).toBe("Slippage was too low.")
  })
})
