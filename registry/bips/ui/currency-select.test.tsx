// @vitest-environment jsdom
import * as React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { CurrencyIcon, CurrencySelect, type CurrencySelectProps } from "./currency-select"

const MANY = ["USD", "EUR", "GBP", "JPY", "CHF", "PLN", "SEK", "BRL", "INR"]

// jsdom doesn't scroll: the arrow keys bring the highlighted row into view.
Element.prototype.scrollIntoView = () => {}

type OnValueChange = NonNullable<CurrencySelectProps["onValueChange"]>

const trigger = () => screen.getByRole("button")
const codes = () => screen.queryAllByRole("option").map((option) => option.textContent?.match(/[A-Z]{3}/)?.[0])

function setup(props: Partial<CurrencySelectProps> = {}) {
  const user = userEvent.setup()
  const onValueChange = vi.fn<OnValueChange>()
  render(<CurrencySelect currencies={MANY} value="EUR" onValueChange={onValueChange} {...props} />)
  return { user, onValueChange }
}

describe("CurrencySelect", () => {
  it("names the control and what it holds", () => {
    setup({ "aria-label": "You send in" })
    expect(trigger().getAttribute("aria-label")).toBe("You send in: Euro")
    expect(trigger().textContent).toContain("EUR")
  })

  it.each([
    ["franc", "CHF"],
    ["£", "GBP"],
    ["jpy", "JPY"],
    ["poland", "PLN"],
  ])("finds %s", async (query, code) => {
    const { user } = setup()
    await user.click(trigger())
    await user.type(screen.getByRole("combobox"), query)
    expect(codes()[0]).toBe(code)
  })

  it("says when nothing matches", async () => {
    const { user } = setup()
    await user.click(trigger())
    await user.type(screen.getByRole("combobox"), "zzz")
    expect(screen.getByText("No currency matches “zzz”")).toBeTruthy()
  })

  it("picks with the keyboard and gives the focus back", async () => {
    const { user, onValueChange } = setup()
    trigger().focus()
    await user.keyboard("{Enter}")
    await user.keyboard("pol{Enter}")
    expect(onValueChange).toHaveBeenCalledWith("PLN", { keyboard: true })
    expect(document.activeElement).toBe(trigger())
  })

  it("closes on Escape without picking", async () => {
    const { user, onValueChange } = setup()
    await user.click(trigger())
    await user.keyboard("{ArrowDown}{Escape}")
    expect(trigger().getAttribute("aria-expanded")).toBe("false")
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it("has no search box for a few currencies: letters jump instead", async () => {
    const { user, onValueChange } = setup({ currencies: ["USD", "EUR", "GBP"] })
    await user.click(trigger())
    expect(screen.queryByRole("combobox")).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("listbox"))
    await user.keyboard("g{Enter}")
    expect(onValueChange).toHaveBeenCalledWith("GBP", { keyboard: true })
  })

  it("lists recent ones first, once", async () => {
    const { user } = setup({ recent: ["PLN", "GBP"] })
    await user.click(trigger())
    expect(codes().slice(0, 2)).toEqual(["PLN", "GBP"])
    expect(codes()).toHaveLength(MANY.length)
  })

  it("shows balances in their own currency", async () => {
    const { user } = setup({ currencies: [{ code: "EUR", balance: "1250.5" }, "USD"] })
    await user.click(trigger())
    expect(screen.getByRole("option", { name: /EUR/ }).textContent).toContain("€1,250.50")
  })

  it("hands over the button through ref, and passes its props on", () => {
    const ref = React.createRef<HTMLButtonElement>()
    render(<CurrencySelect ref={ref} currencies={MANY} id="currency" disabled />)
    expect(ref.current).toBe(trigger())
    expect(ref.current?.id).toBe("currency")
    expect(ref.current?.disabled).toBe(true)
    expect(ref.current?.textContent).toBe("Currency")
  })
})

describe("CurrencyIcon", () => {
  it("falls back to the symbol when the image doesn't load", () => {
    const { container } = render(<CurrencyIcon currency="EUR" src="/missing.svg" />)
    fireEvent.error(container.querySelector("img")!)
    expect(container.textContent).toBe("€")
  })
})
