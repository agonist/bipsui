// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { ApproveButton, type ApproveButtonProps } from "./approve-button"

const PROPS: ApproveButtonProps = {
  token: { symbol: "USDC" },
  amount: "5",
  allowance: "10",
  onApprove: async () => {},
  onAction: async () => {},
  actionLabel: "Supply",
}

async function approve(props: Partial<ApproveButtonProps>) {
  const view = render(<ApproveButton {...PROPS} amount="100" allowance="0" {...props} />)
  await act(async () => fireEvent.click(screen.getByRole("button")))
  return view
}
const buttonName = () => screen.getByRole("button").getAttribute("aria-label")

describe("ApproveButton", () => {
  it("swaps the label in place when typing changes it, instead of sliding a new one in", () => {
    const { rerender } = render(<ApproveButton {...PROPS} />)
    const button = screen.getByRole("button", { name: "Supply" })
    const label = button.firstElementChild

    // Typing past the allowance: the button now asks for the approval first.
    rerender(<ApproveButton {...PROPS} amount="50" />)

    expect(button.getAttribute("aria-label")).toBe("Approve USDC")
    // The same label element, with nothing entering or leaving beside it.
    expect(button.children).toHaveLength(1)
    expect(button.firstElementChild).toBe(label)
    expect(button.textContent).toBe("Approve USDC")
  })

  it("opens the action before the app has read the new allowance back", async () => {
    const { rerender } = await approve({})
    expect(buttonName()).toBe("Supply")
    // Being read again, then as approved: still the action.
    rerender(<ApproveButton {...PROPS} amount="100" allowance={undefined} />)
    expect(buttonName()).toBe("Supply")
    rerender(<ApproveButton {...PROPS} amount="100" allowance="100" />)
    expect(buttonName()).toBe("Supply")
  })

  it("asks again when the wallet approved less than asked", async () => {
    const { rerender } = await approve({})
    rerender(<ApproveButton {...PROPS} amount="100" allowance="50" />)
    expect(buttonName()).toBe("Approve USDC")
  })

  it("never carries an approval over to another token", async () => {
    const onAction = vi.fn<ApproveButtonProps["onAction"]>(async () => {})
    const { rerender } = await approve({ onAction })
    rerender(<ApproveButton {...PROPS} token={{ symbol: "DAI" }} amount="100" allowance="0" onAction={onAction} />)
    expect(buttonName()).toBe("Approve DAI")
    await act(async () => fireEvent.click(screen.getByRole("button")))
    expect(onAction).not.toHaveBeenCalled()

    // Two tokens can share a symbol. The address tells them apart.
    rerender(<ApproveButton {...PROPS} token={{ symbol: "DAI", address: "0xB" }} amount="100" allowance="0" />)
    expect(buttonName()).toBe("Approve DAI")
  })

  it("says which step failed, for the token it failed for", async () => {
    const { rerender } = await approve({ onApprove: async () => Promise.reject(new Error("rejected")) })
    expect(screen.getByRole("status").textContent).toBe("The approval didn't go through.")
    rerender(<ApproveButton {...PROPS} token={{ symbol: "DAI" }} amount="100" allowance="0" />)
    expect(screen.getByRole("status").textContent).toBe("")
  })
})
