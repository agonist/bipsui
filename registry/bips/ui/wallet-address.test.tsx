// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { WalletAddress } from "./wallet-address"

const ADDRESS = "0x8a3f1e7c29B04D6C5e0A91bf7d24C6E3A5F0B19d"

describe("WalletAddress", () => {
  it("copies the full address, after an onClick of the app's own", async () => {
    const user = userEvent.setup()
    const onClick = vi.fn<() => void>()
    render(<WalletAddress address={ADDRESS} onClick={onClick} />)
    await user.click(screen.getByRole("button"))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(await navigator.clipboard.readText()).toBe(ADDRESS)
    expect(screen.getByText("Address copied")).toBeDefined()
  })

  it("doesn't copy when that onClick prevents it", async () => {
    const user = userEvent.setup()
    await navigator.clipboard.writeText("before")
    render(<WalletAddress address={ADDRESS} onClick={(event) => event.preventDefault()} />)
    await user.click(screen.getByRole("button"))
    expect(await navigator.clipboard.readText()).toBe("before")
  })

  it("forgets the copy when the account changes", async () => {
    const user = userEvent.setup()
    const { rerender } = render(<WalletAddress address={ADDRESS} />)
    await user.click(screen.getByRole("button"))
    rerender(<WalletAddress address="0x4C1d7F0A92bE6358d1C04a97e2f35b8D6097A3E2" />)
    expect(screen.queryByText("Address copied")).toBeNull()
  })
})
