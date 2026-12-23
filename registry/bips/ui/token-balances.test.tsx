// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { TokenBalances, type TokenBalance } from "./token-balances"

const token = (symbol: string, balance: string, usdPrice?: number, change24h?: number): TokenBalance => ({
  symbol,
  name: symbol,
  decimals: 18,
  balance,
  usdPrice,
  change24h,
})
const rows = () => screen.queryAllByRole("listitem")

describe("TokenBalances", () => {
  it("totals the wallet and says how it moved", () => {
    render(<TokenBalances tokens={[token("ETH", "1", 3000, 50), token("USDC", "1000", 1, 0)]} />)
    expect(screen.getByText("$4,000.00")).toBeDefined()
    expect(screen.getByText(/\+\$1,000\.00 \(\+33\.33%\)/)).toBeDefined()
  })

  it("says nothing about 24 hours when no token does", () => {
    render(<TokenBalances tokens={[token("ETH", "1", 3000)]} />)
    expect(screen.queryByText(/in 24h/)).toBeNull()
  })

  it("leaves the total out when the page already says it", () => {
    const tokens = [token("ETH", "1", 3000, 50), token("USDC", "1000", 1, 0), token("SPAM", "5")]
    render(<TokenBalances tokens={tokens} showTotal={false} />)
    expect(screen.queryByText(/The total leaves out/)).toBeNull()
    expect(screen.queryByText("Total balance")).toBeNull()
    expect(screen.queryByText("$4,000.00")).toBeNull()
    expect(screen.queryByText(/in 24h/)).toBeNull()
    expect(rows()).toHaveLength(2)
  })

  it("lists the larger ones a page at a time, and opens the small ones in a dialog", async () => {
    const user = userEvent.setup()
    const onTokenClick = vi.fn<(token: TokenBalance) => void>()
    const large = Array.from({ length: 20 }, (_, index) => token(`L${index}`, "100", 1))
    const small = Array.from({ length: 3 }, (_, index) => token(`S${index}`, "0.1", 1))
    render(<TokenBalances tokens={[...large, ...small]} onTokenClick={onTokenClick} />)
    expect(rows()).toHaveLength(8)

    await user.click(screen.getByRole("button", { name: "Show 12 more" }))
    expect(rows()).toHaveLength(20)
    await user.click(screen.getByRole("button", { name: "3 small balances" }))
    const dialog = within(screen.getByRole("dialog", { name: "3 small balances" }))
    expect(dialog.getAllByRole("listitem")).toHaveLength(3)

    // One of them opens like any other, and the dialog makes room for it.
    await user.click(dialog.getByRole("button", { name: /S1/ }))
    expect(onTokenClick).toHaveBeenCalledWith(small[1])
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("keeps its rows when one balance can't be read, and reads one with an exponent", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    render(<TokenBalances tokens={[token("ETH", "1", 3000), token("ODD", "n/a", 1), token("DUST", "1e-7", 5e7)]} />)
    expect(screen.getByText("$3,005.00")).toBeDefined()
    expect(screen.getByRole("button", { name: "1 small balance" })).toBeDefined()
    expect(error).not.toHaveBeenCalled()
  })

  it("lists the same token on two networks", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const eth = token("ETH", "1", 3000)
    render(
      <TokenBalances
        tokens={[
          { ...eth, network: { id: 1, name: "Ethereum" } },
          { ...eth, network: { id: 8453, name: "Base" } },
        ]}
      />
    )
    expect(rows().map((row) => row.textContent)).toEqual([
      expect.stringContaining("on Ethereum"),
      expect.stringContaining("on Base"),
    ])
    expect(error).not.toHaveBeenCalled()
  })
})
