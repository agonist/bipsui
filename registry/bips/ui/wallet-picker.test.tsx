// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { WalletPicker, type WalletOption, type WalletPickerProps } from "./wallet-picker"

const WALLETS: WalletOption[] = [
  { id: "phantom", name: "Phantom", installUrl: "https://phantom.com" },
  { id: "coinbase", name: "Coinbase" },
  { id: "metamask", name: "MetaMask", detected: true },
  { id: "rabby", name: "Rabby", detected: true },
]

type OnConnect = WalletPickerProps["onConnect"]

/** A connect that settles when the test says so, one per call. */
function deferred() {
  const calls: { resolve: () => void; reject: (error: unknown) => void; signal: AbortSignal }[] = []
  const onConnect = vi.fn<OnConnect>(
    (_, { signal }) => new Promise<void>((resolve, reject) => calls.push({ resolve, reject, signal }))
  )
  return { calls, onConnect }
}

function renderPicker(props: Partial<WalletPickerProps> = {}) {
  const user = userEvent.setup()
  const { calls, onConnect } = deferred()
  const result = render(<WalletPicker wallets={WALLETS} onConnect={onConnect} {...props} />)
  return { user, calls, onConnect, ...result }
}

const row = (name: string) =>
  screen.getAllByRole("listitem").find((item) => item.textContent?.includes(name)) as HTMLElement
const button = (name: string) => within(row(name)).getByRole("button")
const names = () => screen.getAllByRole("listitem").map((item) => item.querySelector(".font-medium")?.textContent)
const status = () => screen.getByRole("status").textContent

describe("WalletPicker", () => {
  it("puts the recent wallet first, then the ones in this browser, then the rest as given", () => {
    renderPicker({ recent: "rabby" })
    expect(names()).toEqual(["Rabby", "MetaMask", "Phantom", "Coinbase"])
    expect(row("Rabby").textContent).toContain("Recent")
    expect(row("MetaMask").textContent).toContain("Detected")
  })

  it("links to a wallet that isn't installed", () => {
    renderPicker()
    const link = within(row("Phantom")).getByRole("link")
    expect(link.getAttribute("href")).toBe("https://phantom.com")
    expect(link.getAttribute("rel")).toContain("noreferrer")
  })

  it("connects a wallet that is installed even when it has an install link", async () => {
    const { user, onConnect } = renderPicker({ wallets: [{ ...WALLETS[0], detected: true }] })
    await user.click(button("Phantom"))
    expect(onConnect).toHaveBeenCalledTimes(1)
  })

  it("waits on the wallet's own row, then shows it connected", async () => {
    const { user, calls, onConnect } = renderPicker()
    await user.click(button("MetaMask"))
    expect(onConnect.mock.calls[0][0].id).toBe("metamask")
    expect(row("MetaMask").textContent).toContain("Approve in MetaMask")
    expect(button("MetaMask").getAttribute("aria-busy")).toBe("true")
    await act(async () => calls[0].resolve())
    expect(status()).toBe("Connected to MetaMask")
  })

  it("doesn't queue a second request behind the first", async () => {
    const { user, onConnect } = renderPicker()
    await user.click(button("MetaMask"))
    await user.click(button("MetaMask"))
    expect(onConnect).toHaveBeenCalledTimes(1)
  })

  it.each([
    [Object.assign(new Error("x"), { code: 4001 }), "You closed the request."],
    [Object.assign(new Error("x"), { code: -32002 }), "Open MetaMask: a request is already waiting there."],
    [new Error("x"), "MetaMask didn't answer."],
    ["nope", "MetaMask didn't answer."],
  ])("says why it failed: %s", async (error, message) => {
    const { user, calls } = renderPicker()
    await user.click(button("MetaMask"))
    await act(async () => calls[0].reject(error))
    expect(status()).toBe(message)
  })

  it("can be tried again after a refusal", async () => {
    const { user, calls, onConnect } = renderPicker()
    await user.click(button("MetaMask"))
    await act(async () => calls[0].reject({ code: 4001 }))
    await user.click(button("MetaMask"))
    expect(onConnect).toHaveBeenCalledTimes(2)
    expect(status()).toBe("Approve in MetaMask")
  })

  it("lets go of the first wallet when another is picked, and ignores its late answer", async () => {
    const { user, calls } = renderPicker()
    await user.click(button("MetaMask"))
    await user.click(button("Rabby"))
    expect(calls[0].signal.aborted).toBe(true)
    await act(async () => calls[0].resolve())
    expect(status()).toBe("Approve in Rabby")
  })

  it("aborts when it goes away", async () => {
    const { user, calls, unmount } = renderPicker()
    await user.click(button("MetaMask"))
    unmount()
    expect(calls[0].signal.aborted).toBe(true)
  })
})
