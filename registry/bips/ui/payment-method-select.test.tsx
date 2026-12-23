// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { PaymentMethodSelect, type PaymentMethod } from "./payment-method-select"

const METHODS: PaymentMethod[] = [
  { id: "visa", brand: "visa", last4: "4242", expiry: { month: 12, year: 2026 } },
  { id: "old", brand: "mastercard", last4: "5454", expiry: { month: 11, year: 2026 } },
  { id: "bank", label: "Everyday account", last4: "3000", description: "Takes 2 to 3 days" },
  { id: "wallet", label: "Balance", unavailable: "Only €3.20 left" },
]

const radio = (name: string | RegExp) => screen.getByRole<HTMLInputElement>("radio", { name })

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 22), toFake: ["Date"] })
})
afterEach(() => {
  vi.useRealTimers()
})

describe("PaymentMethodSelect", () => {
  it("is a named group of radio buttons", () => {
    render(<PaymentMethodSelect methods={METHODS} />)
    expect(screen.getByRole("group", { name: "Pay with" })).toBeTruthy()
    expect(screen.getAllByRole("radio")).toHaveLength(4)
    expect(radio(/Visa/).labels?.[0].textContent).toContain("ending in 4242")
  })

  it("keeps its own pick, and tells about it", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<(id: string) => void>()
    render(<PaymentMethodSelect methods={METHODS} defaultValue="visa" onValueChange={onValueChange} />)
    expect(radio(/Visa/).checked).toBe(true)
    await user.click(radio(/Everyday/))
    expect(onValueChange).toHaveBeenCalledWith("bank")
    expect(radio(/Everyday/).checked).toBe(true)
  })

  it("leaves the pick to the app when controlled", async () => {
    const user = userEvent.setup()
    render(<PaymentMethodSelect methods={METHODS} value="visa" />)
    await user.click(radio(/Everyday/))
    expect(radio(/Visa/).checked).toBe(true)
  })

  it("takes a card until the end of its month, and switches it off after", async () => {
    const user = userEvent.setup()
    const onUpdate = vi.fn<(method: PaymentMethod) => void>()
    render(<PaymentMethodSelect methods={METHODS} defaultValue="old" onUpdate={onUpdate} />)
    expect(radio(/Visa/).disabled).toBe(false)
    expect(screen.getByText("Expires 12/26")).toBeTruthy()
    expect(radio(/Mastercard/).disabled).toBe(true)
    expect(radio(/Mastercard/).checked).toBe(false)
    expect(screen.getByText("Expired 11/26")).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Update Mastercard ending in 5454" }))
    expect(onUpdate).toHaveBeenCalledWith(METHODS[1])
  })

  it("says why a method can't be used", () => {
    render(<PaymentMethodSelect methods={METHODS} />)
    expect(radio(/Balance.*Only €3.20 left/).disabled).toBe(true)
  })

  it("shows the picked method's details, in room kept for all of them", async () => {
    const user = userEvent.setup()
    render(
      <PaymentMethodSelect
        methods={METHODS}
        defaultValue="visa"
        details={(method) => (method.id === "bank" ? "Your bank will ask you to confirm." : null)}
      />
    )
    // There from the start, and out of the way until its method is picked.
    const note = screen.getByText<HTMLFieldSetElement>(/Your bank/)
    expect(note.disabled).toBe(true)
    await user.click(radio(/Everyday/))
    expect(note.disabled).toBe(false)
  })

  it("moves with the arrow keys, past what can't be picked", async () => {
    const user = userEvent.setup()
    render(<PaymentMethodSelect methods={METHODS} defaultValue="visa" />)
    await user.tab()
    await user.keyboard("{ArrowDown}")
    expect(radio(/Everyday/).checked).toBe(true)
  })

  it("submits the picked id with a form", () => {
    const { container } = render(
      <form>
        <PaymentMethodSelect methods={METHODS} name="method" defaultValue="bank" />
      </form>
    )
    expect(new FormData(container.querySelector("form")!).get("method")).toBe("bank")
  })

  it("offers to add one", async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn<() => void>()
    render(<PaymentMethodSelect methods={[]} onAdd={onAdd} />)
    await user.click(screen.getByRole("button", { name: "Add a payment method" }))
    expect(onAdd).toHaveBeenCalledTimes(1)
  })
})
