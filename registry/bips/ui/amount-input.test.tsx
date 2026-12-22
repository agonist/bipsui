// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AmountInput, type AmountInputProps, type AmountToken } from "@/registry/bips/ui/amount-input"

// ETH pays the network fee, so Max keeps a reserve back.
const ETH: AmountToken = {
  symbol: "ETH",
  name: "Ether",
  decimals: 18,
  usdPrice: 3412.55,
  balance: "2.48199",
  reserve: "0.002",
}
const USDC: AmountToken = { symbol: "USDC", name: "USD Coin", decimals: 6, usdPrice: 1, balance: "1250.5" }

afterEach(() => {
  vi.useRealTimers()
})

function setup(props: Partial<AmountInputProps> = {}, options: Parameters<typeof userEvent.setup>[0] = {}) {
  const token = props.token ?? USDC
  const onValueChange = vi.fn<(value: string) => void>()
  const user = userEvent.setup(options)
  const view = render(<AmountInput token={token} onValueChange={onValueChange} {...props} />)
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: `Amount of ${token.symbol}` })
  return {
    user,
    onValueChange,
    input,
    view,
    /** The line under the amount (USD value, warning or error), which the field points to with aria-describedby. */
    message: () => document.getElementById(input.getAttribute("aria-describedby") ?? "")?.textContent,
  }
}

describe("AmountInput", () => {
  it("never takes more decimals than the token has, cutting typed and pasted ones without rounding", async () => {
    const { user, input, onValueChange } = setup() // USDC: 6 decimals
    await user.type(input, "0.9999999")
    expect(input.value).toBe("0.999999")
    expect(onValueChange.mock.lastCall?.[0]).toBe("0.999999")

    await user.clear(input)
    await user.paste("2.12345678")
    expect(input.value).toBe("2.123456")
    expect(onValueChange.mock.calls.some(([value]) => /\.\d{7}/.test(value))).toBe(false)
  })

  it("keeps one decimal mark, reads a comma as one, and drops leading zeros", async () => {
    const { user, input } = setup()
    await user.type(input, "007")
    expect(input.value).toBe("7")

    await user.clear(input)
    await user.type(input, "1,5.,2")
    expect(input.value).toBe("1.52")

    await user.clear(input)
    await user.type(input, ",5")
    expect(input.value).toBe("0.5")
  })

  it("refuses letters, signs and exponents without reporting a change", async () => {
    const { user, input, onValueChange } = setup()
    await user.type(input, "-1a2e3+")
    expect(input.value).toBe("123")
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual(["1", "12", "123"])
  })

  it("reads pasted amounts the way people copy them, and a lone comma as a decimal mark", async () => {
    const { user, input } = setup()
    const pastes: Record<string, string> = {
      "1,234.56": "1234.56",
      "1.234,56": "1234.56",
      "1 234,56": "1234.56",
      "1,234,567": "1234567",
      "CHF 1'234.50": "1234.50",
      $12: "12",
      "2.5 ETH": "2.5",
      // Read as 1.234, never as a thousand times more.
      "1,234": "1.234",
    }
    const read: Record<string, string> = {}
    for (const pasted of Object.keys(pastes)) {
      await user.clear(input)
      await user.paste(pasted)
      read[pasted] = input.value
    }
    expect(read).toEqual(pastes)
  })

  it("pastes into the middle of an amount and leaves the caret after what was pasted", async () => {
    // The caret moves on the next frame. Only frames are faked: Testing Library waits on a real setTimeout(0).
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] })
    const { user, input } = setup({ defaultValue: "15" }, { advanceTimers: vi.advanceTimersByTime })
    await user.click(input)
    input.setSelectionRange(1, 1)
    await user.paste("0,5")
    expect(input.value).toBe("10.55")

    vi.advanceTimersToNextFrame()
    expect(input.selectionStart).toBe(4)
    expect(input.selectionEnd).toBe(4)
  })

  it("shows what the amount is worth in USD, and nothing for zero", async () => {
    const { user, input, message } = setup({ token: ETH })
    await user.type(input, "2")
    expect(message()).toBe("$6,825.10")

    await user.clear(input)
    await user.type(input, "0.000001")
    expect(message()).toBe("<$0.01")

    await user.clear(input)
    await user.type(input, "0.00")
    expect(message()).toBe("")
  })

  it("fills the balance less the reserve with Max, as an exact string", async () => {
    const { user, input, onValueChange, view } = setup({ token: ETH })
    // The balance reads cut to 4 decimals: 2.48199 is not rounded up to 2.4820.
    expect(screen.getByText("2.4819").parentElement?.textContent).toBe("Balance 2.4819")
    const max = screen.getByRole("button", { name: "Max" })
    expect(max.getAttribute("title")).toBe("Keeps 0.002 ETH for network fees")

    await user.click(max)
    expect(input.value).toBe("2.47999")
    expect(onValueChange).toHaveBeenLastCalledWith("2.47999")
    view.unmount()

    // Without a reserve, every last wei of an 18-decimal balance.
    const dust = setup({ token: { ...ETH, reserve: undefined, balance: "1.000000000000000001" } })
    await dust.user.click(screen.getByRole("button", { name: "Max" }))
    expect(dust.input.value).toBe("1.000000000000000001")
  })

  it("warns when an amount eats into the reserve, and says Not enough above the balance", async () => {
    const { user, input, message } = setup({ token: ETH })
    await user.type(input, "2.48")
    expect(message()).toBe("Leaves less than 0.002 ETH for fees")
    expect(input.getAttribute("aria-invalid")).toBeNull()

    await user.type(input, "3")
    expect(input.value).toBe("2.483")
    expect(message()).toBe("Not enough ETH")
    expect(input.getAttribute("aria-invalid")).toBe("true")
  })

  it("shows the app's error in place of the USD value and marks the field invalid", () => {
    const { input, message } = setup({ defaultValue: "5", error: "Minimum deposit is 10 USDC" })
    expect(message()).toBe("Minimum deposit is 10 USDC")
    expect(screen.queryByText("$5.00")).toBeNull()
    expect(input.getAttribute("aria-invalid")).toBe("true")
  })

  it("with value, shows what the parent passes and reports edits through onValueChange", async () => {
    const { user, input, onValueChange, view } = setup({ value: "1" })
    await user.type(input, "2")
    expect(onValueChange).toHaveBeenLastCalledWith("12")
    expect(input.value).toBe("1")

    await user.click(screen.getByRole("button", { name: "Max" }))
    expect(onValueChange).toHaveBeenLastCalledWith("1250.5")
    expect(input.value).toBe("1")

    view.rerender(<AmountInput token={USDC} value="" onValueChange={onValueChange} />)
    expect(input.value).toBe("")
  })

  it("with defaultValue, starts from it and keeps its own state", async () => {
    const { user, input, onValueChange } = setup({ defaultValue: "0.5" })
    expect(input.value).toBe("0.5")
    await user.type(input, "1")
    expect(input.value).toBe("0.51")
    expect(onValueChange).toHaveBeenLastCalledWith("0.51")
  })

  it("hides Max at a zero balance and disables it when the reserve takes everything", () => {
    const { view } = setup({ token: { ...ETH, balance: "0" } })
    expect(screen.queryByRole("button", { name: "Max" })).toBeNull()
    view.unmount()

    setup({ token: { ...ETH, balance: "0.001" } })
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Max" }).disabled).toBe(true)
  })
})
