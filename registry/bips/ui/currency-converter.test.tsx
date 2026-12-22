// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  CurrencyConverter,
  type Conversion,
  type ConversionQuote,
  type CurrencyConverterProps,
} from "./currency-converter"

type GetQuote = CurrencyConverterProps["getQuote"]

Element.prototype.scrollIntoView = () => {}

const send = () => screen.getByRole<HTMLInputElement>("textbox", { name: "You send" })
const receive = () => screen.getByRole<HTMLInputElement>("textbox", { name: "They get" })
const type = (field: HTMLInputElement, value: string) => fireEvent.change(field, { target: { value } })
const wait = (ms = 300) => act(() => vi.advanceTimersByTimeAsync(ms))
/** What stands next to a word of the breakdown. */
const row = (label: string) => screen.getByText(new RegExp(`^${label}`)).nextElementSibling?.textContent

const QUOTE: ConversionQuote = { rate: "0.8", fee: "2" }

function setup(props: Partial<CurrencyConverterProps> = {}) {
  const getQuote = vi.fn<GetQuote>(async () => QUOTE)
  const onChange = vi.fn<(conversion: Conversion) => void>()
  const view = render(
    <CurrencyConverter currencies={["USD", "EUR", "JPY"]} getQuote={getQuote} onChange={onChange} {...props} />
  )
  return { getQuote, onChange, ...view, last: () => onChange.mock.calls.at(-1)?.[0] }
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-22T10:00:00Z") })
})
afterEach(() => {
  vi.useRealTimers()
})

describe("CurrencyConverter", () => {
  it("takes the fee off, converts the rest and shows how", async () => {
    const { getQuote, last } = setup()
    type(send(), "1000")
    await wait()
    expect(getQuote).toHaveBeenCalledWith({ from: "USD", to: "EUR", amount: "1000", side: "send" })
    expect(receive().value).toBe("798.40")
    expect(row("Fee")).toBe("$2.00")
    expect(row("Converted")).toBe("$998.00")
    expect(row("Rate")).toBe("1 USD = 0.8 EUR")
    expect(last()).toEqual({ from: "USD", to: "EUR", sent: "1000", received: "798.40", quote: QUOTE })
  })

  it("works the cost out from what they should get, fee included", async () => {
    const { getQuote, last } = setup()
    type(receive(), "100")
    await wait()
    expect(getQuote).toHaveBeenCalledWith({ from: "USD", to: "EUR", amount: "100", side: "receive" })
    expect(send().value).toBe("127.00")
    expect(last()?.sent).toBe("127.00")
  })

  it("asks once typing pauses, not on every key", async () => {
    const { getQuote } = setup()
    type(send(), "1")
    await wait(100)
    type(send(), "12")
    await wait(100)
    type(send(), "120")
    await wait()
    expect(getQuote).toHaveBeenCalledTimes(1)
  })

  it("follows the typing at the last rate, but offers no quote for it yet", async () => {
    const { last } = setup()
    type(send(), "1000")
    await wait()
    type(send(), "102")
    expect(receive().value).toBe("80.00")
    expect(last()?.quote).toBeNull()
  })

  it("ignores an answer that comes after the amount has changed", async () => {
    const answers: ((quote: ConversionQuote) => void)[] = []
    setup({ getQuote: () => new Promise((resolve) => answers.push(resolve)) })
    type(send(), "10")
    await wait()
    type(send(), "100")
    await wait()
    await act(async () => answers[1]({ rate: "2" }))
    await act(async () => answers[0]({ rate: "9" }))
    expect(receive().value).toBe("200.00")
  })

  it("switches the two currencies, and cuts the decimals the new one doesn't have", async () => {
    const { last } = setup({ defaultTo: "JPY", defaultAmount: "12.50" })
    await wait()
    fireEvent.click(screen.getByRole("button", { name: "Switch to sending JPY" }))
    await wait()
    expect(last()).toMatchObject({ from: "JPY", to: "USD", sent: "12" })
  })

  it("switches when the other side's currency is picked", async () => {
    const { last } = setup({ defaultAmount: "10" })
    fireEvent.click(screen.getByRole("button", { name: "You send in: US Dollar" }))
    fireEvent.click(screen.getByRole("option", { name: /EUR/ }))
    expect(last()).toMatchObject({ from: "EUR", to: "USD" })
  })

  it("counts down, then asks for a new rate", async () => {
    const getQuote = vi.fn<GetQuote>(async () => ({ rate: "0.8", expiresAt: Date.now() + 30_000 }))
    setup({ getQuote, defaultAmount: "10" })
    await wait()
    expect(screen.getByText(/held for/).parentElement?.textContent).toBe("Rate held for 0:30")
    await wait(10_000)
    expect(screen.getByText(/held for/).parentElement?.textContent).toBe("Rate held for 0:20")
    await wait(21_000)
    expect(getQuote).toHaveBeenCalledTimes(2)
  })

  it("doesn't loop on quotes that arrive expired", async () => {
    const getQuote = vi.fn<GetQuote>(async () => ({ rate: "0.8", expiresAt: Date.now() - 1000 }))
    setup({ getQuote, defaultAmount: "10" })
    await wait(4000)
    expect(getQuote).toHaveBeenCalledTimes(1)
  })

  it("says when there is no rate, and tries again", async () => {
    const getQuote = vi.fn<GetQuote>().mockRejectedValueOnce(new Error("Down")).mockResolvedValue(QUOTE)
    setup({ getQuote, defaultAmount: "10" })
    await wait()
    expect(screen.getAllByText("Couldn't get a rate.")).toHaveLength(2)
    expect(receive().value).toBe("")
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    await wait()
    expect(receive().value).toBe("6.40")
  })

  it("treats a rate that isn't one as no rate", async () => {
    setup({ getQuote: async () => ({ rate: "0" }), defaultAmount: "10" })
    await wait()
    expect(screen.getAllByText("Couldn't get a rate.")).toHaveLength(2)
  })

  it("never shows less than nothing when the fee is more than the amount", async () => {
    setup({ defaultAmount: "1", onContinue: () => {} })
    await wait()
    expect(receive().value).toBe("0.00")
    expect(row("Converted")).toBe("$0.00")
    expect(screen.getByRole("button", { name: "Too little to convert" }).getAttribute("aria-disabled")).toBe("true")
  })

  it("caps what is sent at the balance", async () => {
    const onContinue = vi.fn<(conversion: Conversion) => void>()
    setup({ currencies: [{ code: "USD", balance: "50" }, "EUR"], defaultAmount: "60", onContinue })
    await wait()
    const button = screen.getByRole("button", { name: "Not enough USD" })
    fireEvent.click(button)
    expect(onContinue).not.toHaveBeenCalled()
  })

  it("goes on only with a price for exactly these amounts", async () => {
    const onContinue = vi.fn<(conversion: Conversion) => void>()
    setup({ defaultAmount: "10", onContinue })
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    expect(onContinue).not.toHaveBeenCalled()
    await wait()
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    expect(onContinue).toHaveBeenCalledWith({ from: "USD", to: "EUR", sent: "10", received: "6.40", quote: QUOTE })
  })

  it("reads out the amount that wasn't typed", async () => {
    setup({ defaultAmount: "10" })
    expect(screen.getByRole("status").textContent).toBe("")
    await wait()
    expect(screen.getByRole("status").textContent).toBe("They get €6.40")
  })

  it("handles an amount left at its decimal mark", async () => {
    const { getQuote } = setup()
    type(send(), "12")
    await wait()
    type(send(), "12.")
    await wait()
    expect(receive().value).toBe("8.00")
    expect(getQuote).toHaveBeenCalledTimes(1)
  })
})
