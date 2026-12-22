// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { TokenSelect, type TokenOption, type TokenSelectProps } from "./token-select"

// No balances, so the list keeps this order.
const ETH: TokenOption = { symbol: "ETH", name: "Ether", decimals: 18 }
const USDC: TokenOption = {
  symbol: "USDC",
  name: "USD Coin",
  decimals: 6,
  address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
}
const WBTC: TokenOption = {
  symbol: "WBTC",
  name: "Wrapped Bitcoin",
  decimals: 8,
  address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
}
const TOKENS = [ETH, USDC, WBTC]

type OnValueChange = NonNullable<TokenSelectProps["onValueChange"]>

// As in swap-widget.test.tsx: Motion keeps the requestAnimationFrame it finds when it loads, so the
// fake clock goes in before the imports and stays for the whole file.
vi.hoisted(() => {
  vi.useFakeTimers()
})

// jsdom doesn't scroll: the arrow keys bring the highlighted row into view.
Element.prototype.scrollIntoView = () => {}

beforeEach(() => {
  // Testing Library ends every user-event call on a setTimeout(0), which it moves on only under
  // Jest's fake timers. Pointing it at Vitest's keeps user-event from waiting forever.
  vi.stubGlobal("jest", { advanceTimersByTime: vi.advanceTimersByTime })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderSelect(props: Partial<TokenSelectProps> = {}) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const onValueChange = vi.fn<OnValueChange>()
  render(<TokenSelect tokens={TOKENS} value={ETH} onValueChange={onValueChange} {...props} />)
  return { user, onValueChange }
}

/** Lets `ms` pass on the fake clock. */
async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

const trigger = () => screen.getByRole("button", { name: "Token: ETH" })
const option = (symbol: string) =>
  within(screen.getByRole("listbox", { name: "Tokens" })).getByRole("option", { name: new RegExp(`^${symbol}\\b`) })

describe("TokenSelect", () => {
  it("tells onValueChange whether the token was picked with the keyboard", async () => {
    const { user, onValueChange } = renderSelect()

    await user.click(trigger())
    await user.keyboard("{ArrowDown}{Enter}")
    expect(onValueChange.mock.calls).toEqual([[USDC, { keyboard: true }]])
    await wait(200)

    await user.click(trigger())
    await user.click(option("WBTC"))
    expect(onValueChange.mock.calls).toEqual([
      [USDC, { keyboard: true }],
      [WBTC, { keyboard: false }],
    ])
  })

  it("takes no clicks while the list fades out, so a double-click picks once", async () => {
    const { user, onValueChange } = renderSelect()

    await user.click(trigger())
    const row = option("USDC")
    await user.click(row)
    expect(onValueChange).toHaveBeenCalledTimes(1)

    // From its first frame, the closing list lets the pointer through.
    await wait(16)
    expect(screen.getByRole("dialog", { name: "Select a token" }).style.pointerEvents).toBe("none")
    await expect(user.click(row)).rejects.toThrow(/pointer-events: none/)
    expect(onValueChange).toHaveBeenCalledTimes(1)

    await wait(200)
    expect(screen.queryByRole("dialog")).toBe(null)
  })

  it("finds a pasted address that isn't 0x…, and reports the search for tokens looked up elsewhere", async () => {
    const BONK = { symbol: "BONK", name: "Bonk", decimals: 5, address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" }
    const onQueryChange = vi.fn<(query: string) => void>()
    const { user } = renderSelect({ tokens: [...TOKENS, BONK], onQueryChange })
    await user.click(trigger())
    await user.click(screen.getByRole("combobox"))
    await user.paste(BONK.address)
    expect(screen.getAllByRole("option")).toHaveLength(1)
    expect(onQueryChange.mock.calls).toEqual([[BONK.address]])
    await user.type(screen.getByRole("combobox"), "x")
    expect(screen.getByText("No tokens match “DezX…263x”")).toBeDefined()
  })

  it("shows placeholders, not No tokens match, while tokens load", async () => {
    const { user } = renderSelect({ tokens: [], value: null, loading: true })
    await user.click(screen.getByRole("button", { name: "Select token" }))
    expect(screen.queryByText("No tokens to show")).toBeNull()
    expect(screen.getByText("Loading tokens")).toBeDefined()
  })

  it("tells the same token apart on two networks", async () => {
    const onEthereum = { ...ETH, network: { id: 1, name: "Ethereum" } }
    const onBase = { ...ETH, network: { id: 8453, name: "Base" } }
    const { user, onValueChange } = renderSelect({ tokens: [onEthereum, onBase], value: onEthereum })
    await user.click(screen.getByRole("button", { name: "Token: ETH on Ethereum" }))
    expect(screen.getByRole("option", { name: /on Ethereum/ }).textContent).toContain("(selected)")
    await user.click(screen.getByRole("option", { name: /on Base/ }))
    expect(onValueChange).toHaveBeenCalledWith(onBase, { keyboard: false })
  })
})
