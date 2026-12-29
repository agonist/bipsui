// @vitest-environment jsdom
import * as React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { PaymentCard, type PaymentCardProps } from "./payment-card"

afterEach(() => {
  Reflect.deleteProperty(navigator, "clipboard")
})

const NUMBER = "4242424242424242"
type OnCopy = NonNullable<PaymentCardProps["onCopy"]>

describe("PaymentCard", () => {
  it("names the card by its network and last four digits", () => {
    const { rerender } = render(<PaymentCard number={NUMBER} label="Travel" />)
    expect(screen.getByRole("group", { name: "Travel Visa ending in 4242" })).toBeTruthy()
    rerender(<PaymentCard number={NUMBER} frozen />)
    expect(screen.getByRole("group", { name: "Visa ending in 4242, frozen" })).toBeTruthy()
  })

  it("doesn't guess a network from the last four digits alone", () => {
    const { rerender } = render(<PaymentCard number="4242" />)
    expect(screen.getByRole("group", { name: "Card ending in 4242" })).toBeTruthy()
    rerender(<PaymentCard number="4242" brand="mastercard" />)
    expect(screen.getByRole("group", { name: "Mastercard ending in 4242" })).toBeTruthy()
  })

  it("shows the app's own logo in place of the network's", () => {
    const { rerender } = render(<PaymentCard number="4242" />)
    expect(screen.getByRole("img", { name: "Card" })).toBeTruthy()
    rerender(<PaymentCard number="4242" logo={<svg role="img" aria-label="Acme" />} />)
    expect(screen.getByRole("img", { name: "Acme" })).toBeTruthy()
    expect(screen.queryByRole("img", { name: "Card" })).toBeNull()
  })

  it("keeps the details out of the page until they are revealed", () => {
    const { container, rerender } = render(<PaymentCard number={NUMBER} expiry="12/28" cvc="123" />)
    expect(container.innerHTML).not.toContain(NUMBER)
    expect(container.innerHTML).not.toContain("12/28")
    expect(container.innerHTML).not.toContain("123")
    rerender(<PaymentCard number={NUMBER} expiry="12/28" cvc="123" revealed />)
    expect(screen.getByRole("button", { name: `Card number ${NUMBER}, copy` })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Security code 123, copy" })).toBeTruthy()
  })

  it("copies the digits without spaces, and says so", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve())
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    const onCopy = vi.fn<OnCopy>()
    render(<PaymentCard number={NUMBER} revealed onCopy={onCopy} />)
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /^Card number/ })))
    expect(writeText).toHaveBeenCalledWith(NUMBER)
    expect(onCopy).toHaveBeenCalledWith("number", NUMBER)
    expect(screen.getAllByText("Card number copied").length).toBeGreaterThan(0)
  })

  it("gives its root the ref, attributes and pointer handlers of the app", () => {
    const ref = React.createRef<HTMLDivElement>()
    const onPointerMove = vi.fn<() => void>()
    render(<PaymentCard ref={ref} id="card" number={NUMBER} onPointerMove={onPointerMove} />)
    expect(ref.current?.id).toBe("card")
    fireEvent.pointerMove(screen.getByRole("group"))
    expect(onPointerMove).toHaveBeenCalledTimes(1)
  })
})
