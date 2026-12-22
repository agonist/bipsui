// @vitest-environment jsdom
import * as React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { MoneyInput, type MoneyInputProps } from "./money-input"

type OnValueChange = NonNullable<MoneyInputProps["onValueChange"]>

const field = () => screen.getByRole<HTMLInputElement>("textbox")

function described() {
  return document.getElementById(field().getAttribute("aria-describedby") ?? "")?.textContent
}

function setup(props: MoneyInputProps = {}) {
  const user = userEvent.setup()
  const onValueChange = vi.fn<OnValueChange>()
  const view = render(<MoneyInput onValueChange={onValueChange} {...props} />)
  return { user, onValueChange, ...view, last: () => onValueChange.mock.calls.at(-1)?.[0] }
}

describe("MoneyInput", () => {
  it("groups the digits as they are typed and gives back a plain decimal", async () => {
    const { user, last } = setup()
    await user.type(field(), "1234567.89")
    expect(field().value).toBe("1,234,567.89")
    expect(last()).toBe("1234567.89")
  })

  it("writes and reads the marks of the locale", async () => {
    const { user, last } = setup({ locale: "de-DE", currency: "EUR" })
    await user.type(field(), "1234,5")
    expect(field().value).toBe("1.234,5")
    expect(last()).toBe("1234.5")
  })

  it("takes the other decimal mark, which may be the only one on the keypad", async () => {
    const { user, last } = setup({ locale: "de-DE", currency: "EUR" })
    await user.type(field(), "12.5")
    expect(field().value).toBe("12,5")
    expect(last()).toBe("12.5")
  })

  it("reads a typed grouping comma as grouping once a third digit follows", async () => {
    const { user, last } = setup()
    await user.type(field(), "1,000")
    expect(field().value).toBe("1,000")
    expect(last()).toBe("1000")
  })

  it("stops at the currency's decimals", async () => {
    const { user, last } = setup()
    await user.type(field(), "1.239")
    expect(last()).toBe("1.23")
  })

  it("has no decimals for yen", async () => {
    const { user, last } = setup({ currency: "JPY" })
    await user.type(field(), "12.5")
    expect(last()).toBe("125")
    expect(field().inputMode).toBe("numeric")
  })

  it("reads digits of other scripts", async () => {
    const { user, last } = setup()
    await user.type(field(), "١٢")
    expect(last()).toBe("12")
  })

  it("writes one set of digits, in locales that print their own too", () => {
    setup({
      locale: "ar-EG",
      currency: "EGP",
      defaultValue: "3000",
      balance: "2140.50",
      max: "2500",
      quickAmounts: ["500"],
    })
    expect(field().value).toBe("3,000")
    expect(document.body.textContent).toMatch(/2,140\.50/)
    expect(document.body.textContent).not.toMatch(/[٠-٩]/)
  })

  it("reads a pasted amount in another country's format, and leaves out what isn't one", async () => {
    const { user, last, onValueChange } = setup()
    await user.click(field())
    await user.paste("1.234,56 €")
    expect(last()).toBe("1234.56")
    onValueChange.mockClear()
    await user.paste("hello")
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it("says at once when there isn't enough, and fills in the balance on request", async () => {
    const { user, last } = setup({ balance: "1250.00" })
    await user.type(field(), "1251")
    expect(described()).toBe("More than you have")
    expect(field().getAttribute("aria-invalid")).toBe("true")
    await user.click(screen.getByRole("button", { name: /Balance \$1,250.00/ }))
    expect(last()).toBe("1250")
    expect(described()).toBe("")
  })

  it("waits until the field is left to say an amount is too small", async () => {
    const { user } = setup({ min: "10" })
    await user.type(field(), "5")
    expect(described()).toBe("")
    await user.tab()
    expect(described()).toBe("The least is $10.00")
  })

  it("points at a description only when there is one", () => {
    const { rerender } = setup()
    expect(field().hasAttribute("aria-describedby")).toBe(false)
    rerender(<MoneyInput hint="Arrives today" />)
    expect(described()).toBe("Arrives today")
  })

  it("drops a decimal mark left at the end", async () => {
    const { user, last } = setup()
    await user.type(field(), "12.")
    expect(last()).toBe("12.")
    await user.tab()
    expect(last()).toBe("12")
  })

  it("offers quick amounts, without cents that say nothing", async () => {
    const { user, last } = setup({ quickAmounts: ["20", "12.50"] })
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["$20", "$12.50"])
    await user.click(screen.getByRole("button", { name: "$20" }))
    expect(last()).toBe("20")
    expect(screen.getByRole("button", { name: "$20" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("submits a plain decimal with a form, and goes back on reset", async () => {
    const user = userEvent.setup()
    const { container } = render(
      <form>
        <MoneyInput name="amount" defaultValue="5" locale="de-DE" />
      </form>
    )
    const form = container.querySelector("form")!
    await user.clear(field())
    await user.type(field(), "1234,5")
    expect(new FormData(form).get("amount")).toBe("1234.5")
    fireEvent.reset(form)
    await vi.waitFor(() => expect(field().value).toBe("5"))
  })

  it("hands over the input through ref, and passes its props on", () => {
    const ref = React.createRef<HTMLInputElement>()
    render(<MoneyInput ref={ref} label="You send" data-testid="amount" required />)
    expect(ref.current).toBe(screen.getByLabelText("You send"))
    expect(ref.current?.dataset.testid).toBe("amount")
    expect(ref.current?.required).toBe(true)
  })
})
