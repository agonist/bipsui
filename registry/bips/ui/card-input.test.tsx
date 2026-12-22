// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CardInput, type CardDetails } from "@/registry/bips/ui/card-input"

// Expiry checks read the viewer's month. Pin it to June 2026, so 12/28 stays ahead and 05/26 behind.
beforeEach(() => {
  vi.setSystemTime(new Date(2026, 5, 15))
})
afterEach(() => {
  vi.useRealTimers()
})

function setup(props: React.ComponentProps<typeof CardInput> = {}) {
  const onChange = vi.fn<(card: CardDetails) => void>()
  const onComplete = vi.fn<(card: CardDetails) => void>()
  const user = userEvent.setup()
  render(<CardInput onChange={onChange} onComplete={onComplete} {...props} />)
  const number = screen.getByRole<HTMLInputElement>("textbox", { name: "Card number" })
  return {
    user,
    onChange,
    onComplete,
    number,
    expiry: screen.getByRole<HTMLInputElement>("textbox", { name: "Expiry date" }),
    cvc: screen.getByRole<HTMLInputElement>("textbox", { name: "Security code" }),
    /** The card as onChange last reported it. */
    card: () => onChange.mock.lastCall?.[0],
    /** The line under the field that every part points to with aria-describedby. */
    message: () => document.getElementById(number.getAttribute("aria-describedby") ?? "")?.textContent,
  }
}

describe("CardInput", () => {
  it("groups the number the way the card prints it: 4-4-4-4, and 4-6-5 for American Express", async () => {
    const { user, number } = setup()
    await user.type(number, "42424242424")
    expect(number.value).toBe("4242 4242 424")

    await user.clear(number)
    await user.type(number, "378282246310005")
    expect(number.value).toBe("3782 822463 10005")
  })

  it("shows the brand as soon as the first digits settle it, and the accepted networks until then", async () => {
    const { user, number } = setup({ brands: ["visa", "mastercard", "maestro"] })
    expect(screen.getByRole("img", { name: "Accepted: Visa, Mastercard, Maestro" })).toBeTruthy()

    // "5" starts both Mastercard and Maestro numbers.
    await user.type(number, "5")
    expect(screen.queryByRole("img", { name: "Mastercard" })).toBeNull()
    expect(screen.getByRole("img", { name: "Accepted: Visa, Mastercard, Maestro" })).toBeTruthy()

    await user.type(number, "1")
    expect(screen.getByRole("img", { name: "Mastercard" })).toBeTruthy()
    expect(screen.queryByRole("img", { name: /^Accepted/ })).toBeNull()
  })

  it("moves on to the expiry date, then the security code, as each part is complete", async () => {
    const { user, number, expiry, cvc } = setup()
    await user.type(number, "4242424242424242")
    expect(document.activeElement).toBe(expiry)

    await user.keyboard("1228")
    expect(expiry.value).toBe("12 / 28")
    expect(document.activeElement).toBe(cvc)

    await user.keyboard("123")
    expect(cvc.value).toBe("123")
  })

  it("goes back a part with Backspace or ← at its start, and on with → at its end", async () => {
    const { user, number, expiry } = setup()
    await user.type(number, "4242424242424242")
    expect(document.activeElement).toBe(expiry)

    await user.keyboard("{Backspace}")
    expect(document.activeElement).toBe(number)
    expect(number.value).toBe("4242 4242 4242 4242")
    await user.keyboard("{Backspace}")
    expect(number.value).toBe("4242 4242 4242 424")

    await user.keyboard("{ArrowRight}")
    expect(document.activeElement).toBe(expiry)
    await user.keyboard("{ArrowLeft}")
    expect(document.activeElement).toBe(number)
  })

  it("keeps the caret where you type as the spaces move, and Backspace on a space deletes the digit before it", async () => {
    const { user, number } = setup()
    await user.type(number, "12345678")
    expect(number.value).toBe("1234 5678")

    number.setSelectionRange(2, 2)
    await user.keyboard("9")
    expect(number.value).toBe("1293 4567 8")
    expect(number.selectionStart).toBe(3)

    // Right after the first space: the space alone would only come back.
    number.setSelectionRange(5, 5)
    await user.keyboard("{Backspace}")
    expect(number.value).toBe("1294 5678")
    expect(number.selectionStart).toBe(3)
  })

  it("says at once when a 16-digit number fails the Luhn check, and does not move on", async () => {
    const { user, number, message } = setup()
    await user.type(number, "4242424242424241")
    expect(message()).toBe("Your card number is invalid.")
    expect(number.getAttribute("aria-invalid")).toBe("true")
    expect(document.activeElement).toBe(number)
  })

  it("waits until a part is left before calling it incomplete", async () => {
    const { user, number, message } = setup()
    await user.type(number, "42424242")
    expect(message()).toBe("")
    expect(number.getAttribute("aria-invalid")).toBeNull()

    await user.tab()
    expect(message()).toBe("Your card number is incomplete.")
    expect(number.getAttribute("aria-invalid")).toBe("true")
  })

  it("refuses a month that can't exist and reports a past or too distant expiry at once", async () => {
    const { user, expiry, message } = setup()
    await user.type(expiry, "13")
    expect(expiry.value).toBe("1")
    await user.clear(expiry)
    await user.type(expiry, "00")
    expect(expiry.value).toBe("0")

    // A first digit that can't start a month is read as 0X.
    await user.clear(expiry)
    await user.type(expiry, "4")
    expect(expiry.value).toBe("04 / ")

    await user.clear(expiry)
    await user.type(expiry, "0526")
    expect(message()).toBe("Your card has expired.")
    expect(expiry.getAttribute("aria-invalid")).toBe("true")

    await user.clear(expiry)
    await user.type(expiry, "1250")
    expect(message()).toBe("Your card's expiry year is invalid.")
  })

  it("reports the card on every edit, complete only once every part checks out", async () => {
    const { user, number, onChange, onComplete, card } = setup()
    await user.type(number, "4242424242424242")
    expect(card()).toMatchObject({ number: "4242424242424242", brand: "visa", cvc: "", complete: false })

    await user.keyboard("1228")
    expect(card()).toMatchObject({ expiry: { month: 12, year: 2028 }, complete: false })

    await user.keyboard("12")
    expect(card()?.complete).toBe(false)
    expect(onComplete).not.toHaveBeenCalled()

    await user.keyboard("3")
    expect(card()).toMatchObject({
      number: "4242424242424242",
      brand: "visa",
      expiry: { month: 12, year: 2028 },
      cvc: "123",
      complete: true,
    })
    expect(card()?.error).toBeUndefined()
    expect(onChange.mock.calls.slice(0, -1).some(([earlier]) => earlier.complete)).toBe(false)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.lastCall?.[0]).toMatchObject({ number: "4242424242424242", complete: true })
  })

  it("takes a pasted number with spaces, and reads a pasted expiry such as 1/28 as written", async () => {
    const { user, number, expiry, cvc, card } = setup()
    await user.click(number)
    await user.paste("4242 4242 4242 4242")
    expect(number.value).toBe("4242 4242 4242 4242")
    expect(card()?.number).toBe("4242424242424242")
    expect(document.activeElement).toBe(expiry)

    // Digit by digit, "128" would read as 12 / 8.
    await user.paste("1/28")
    expect(expiry.value).toBe("01 / 28")
    expect(card()?.expiry).toEqual({ month: 1, year: 2028 })
    expect(document.activeElement).toBe(cvc)
  })

  it("reads 1 then a slash as January, as written on paper", async () => {
    const { user, number, expiry } = setup()
    await user.type(number, "4242424242424242")
    await user.keyboard("1/28")
    expect(expiry.value).toBe("01 / 28")
  })

  it("starts from an expiry written with a one-digit month and a four-digit year", () => {
    const { expiry } = setup({ defaultValue: { expiry: "1/2028" } })
    expect(expiry.value).toBe("01 / 28")
  })

  it("takes a 4-digit security code for American Express, and trims it to 3 when the number turns into a Visa", async () => {
    const { user, number, cvc } = setup()
    await user.type(number, "378282246310005")
    await user.type(cvc, "12345")
    expect(cvc.value).toBe("1234")
    expect(screen.getByRole("textbox", { name: "Security code", description: /^4 digits on the front/ })).toBe(cvc)

    await user.clear(number)
    await user.type(number, "4242424242424242")
    expect(cvc.value).toBe("123")
    expect(screen.getByRole("textbox", { name: "Security code", description: /^3 digits on the back/ })).toBe(cvc)
    await user.type(cvc, "4")
    expect(cvc.value).toBe("123")
  })

  it("refuses a network outside brands, and shows the app's own error when the field has none", async () => {
    const { user, number, message } = setup({ brands: ["visa", "mastercard"], error: "Your card was declined." })
    expect(message()).toBe("Your card was declined.")

    await user.type(number, "37")
    expect(message()).toBe("We don't take American Express cards.")
    expect(number.getAttribute("aria-invalid")).toBe("true")

    // A whole number of the wrong network keeps the focus: the number is what has to change.
    await user.type(number, "8282246310005")
    expect(document.activeElement).toBe(number)
  })

  it("waits for a UnionPay or Maestro number to run past 16 digits before calling it wrong or moving on", async () => {
    const { user, number, message } = setup()
    // 16 digits that fail the check, on a brand whose numbers run to 19.
    await user.type(number, "6212345678901234")
    expect(message()).toBe("")
    expect(document.activeElement).toBe(number)
    await user.tab()
    expect(message()).toBe("Your card number is invalid.")
  })

  it("with brands, refuses a full number of no network it knows", async () => {
    // Starts with 9 and passes the checksum.
    const { user, number, message, card } = setup({ brands: ["visa"] })
    await user.type(number, "9999999999999995")
    expect(card()?.brand).toBeUndefined()
    expect(message()).toBe("We don't take this card.")
    expect(card()?.complete).toBe(false)
  })

  it("names the number Card number and the group by the label", () => {
    setup({ label: "Payment details" })
    expect(screen.getByRole("group", { name: "Payment details" })).toBeTruthy()
    expect(screen.getByRole("textbox", { name: "Card number" })).toBeTruthy()
  })

  it("submits digits with a form, and starts over when the form is reset", async () => {
    const user = userEvent.setup()
    const { container } = render(
      <form>
        <CardInput name="card" defaultValue={{ number: "4242" }} />
        <button type="reset">Reset</button>
      </form>
    )
    const data = () => Object.fromEntries(new FormData(container.querySelector("form") as HTMLFormElement))
    const number = screen.getByRole<HTMLInputElement>("textbox", { name: "Card number" })
    await user.click(number)
    await user.keyboard("{End}4242424242420428123")
    expect(data()).toEqual({ "card-number": "4242424242424242", "card-expiry": "04/28", "card-cvc": "123" })
    await user.click(screen.getByRole("button", { name: "Reset" }))
    expect(number.value).toBe("4242")
    expect(data()).toEqual({ "card-number": "4242", "card-expiry": "", "card-cvc": "" })
  })

  it("can be required, focused on mount, and focused by its app", () => {
    const inputRef = React.createRef<HTMLInputElement>()
    const ref = React.createRef<HTMLDivElement>()
    // oxlint-disable-next-line jsx-a11y/no-autofocus -- the prop under test
    render(<CardInput required autoFocus inputRef={inputRef} ref={ref} data-testid="card" />)
    const number = screen.getByRole<HTMLInputElement>("textbox", { name: "Card number" })
    expect(document.activeElement).toBe(number)
    expect(inputRef.current).toBe(number)
    expect(number.required).toBe(true)
    expect(ref.current).toBe(screen.getByTestId("card"))
  })
})
