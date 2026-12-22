// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { NetworkSelect, type Network, type NetworkSelectProps } from "./network-select"

const NETWORKS: Network[] = [
  { id: 1, name: "Ethereum" },
  { id: 8453, name: "Base" },
  { id: 10, name: "Optimism" },
]

// jsdom doesn't scroll: the arrow keys bring the highlighted row into view.
Element.prototype.scrollIntoView = () => {}

type OnValueChange = NonNullable<NetworkSelectProps["onValueChange"]>

const trigger = () => screen.getByRole("button")
const option = (name: string) => screen.getByRole("option", { name: new RegExp(`^${name}`) })

/** A wallet whose requests the test settles by hand. */
function wallet() {
  const requests: { network: Network; resolve: () => void; reject: () => void }[] = []
  const onValueChange = vi.fn<OnValueChange>(
    (network) =>
      new Promise<void>((resolve, reject) => {
        requests.push({ network, resolve, reject: () => reject(new Error("Rejected")) })
      })
  )
  return { requests, onValueChange }
}

describe("NetworkSelect", () => {
  it("waits on the wallet, then closes", async () => {
    const user = userEvent.setup()
    const { requests, onValueChange } = wallet()
    render(<NetworkSelect networks={NETWORKS} value={1} onValueChange={onValueChange} />)
    await user.click(trigger())
    await user.click(option("Base"))
    expect(option("Base").textContent).toContain("Confirm in wallet")
    await act(async () => requests[0].resolve())
    expect(trigger().getAttribute("aria-expanded")).toBe("false")
  })

  it("says so when the wallet refuses, and stays open", async () => {
    const user = userEvent.setup()
    const { requests, onValueChange } = wallet()
    render(<NetworkSelect networks={NETWORKS} value={1} onValueChange={onValueChange} />)
    await user.click(trigger())
    await user.click(option("Base"))
    await act(async () => requests[0].reject())
    expect(screen.getByRole("alert").textContent).toContain("didn't switch")
    expect(trigger().getAttribute("aria-expanded")).toBe("true")
  })

  it("is done once the wallet is on the network, even if the request never answers", async () => {
    const user = userEvent.setup()
    const { requests, onValueChange } = wallet()
    const { rerender } = render(<NetworkSelect networks={NETWORKS} value={1} onValueChange={onValueChange} />)
    await user.click(trigger())
    await user.click(option("Base"))
    rerender(<NetworkSelect networks={NETWORKS} value={8453} onValueChange={onValueChange} />)
    expect(trigger().getAttribute("aria-expanded")).toBe("false")
    expect(document.activeElement).toBe(trigger())

    // Open again when the old request finally answers: it changes nothing.
    await user.click(trigger())
    await act(async () => requests[0].reject())
    expect(trigger().getAttribute("aria-expanded")).toBe("true")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("lets another pick replace the one that waits", async () => {
    const user = userEvent.setup()
    const { requests, onValueChange } = wallet()
    render(<NetworkSelect networks={NETWORKS} value={1} onValueChange={onValueChange} />)
    await user.click(trigger())
    await user.click(option("Base"))
    await user.click(option("Optimism"))
    expect(requests.map((request) => request.network.name)).toEqual(["Base", "Optimism"])
    await act(async () => requests[0].reject())
    expect(option("Optimism").textContent).toContain("Confirm in wallet")
    expect(screen.queryByRole("alert")).toBeNull()
    await act(async () => requests[1].resolve())
    expect(trigger().getAttribute("aria-expanded")).toBe("false")
  })
})
