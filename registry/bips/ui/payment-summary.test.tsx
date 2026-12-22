// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PaymentSummary, totalOf, type PaymentLine } from "./payment-summary"

const line = (id: string, amount: string, more: Partial<PaymentLine> = {}): PaymentLine => ({
  id,
  label: id,
  amount,
  ...more,
})

/** Each line as its label and its amount, the total last or before what is included in it. */
function rows(container: HTMLElement) {
  return Array.from(container.querySelectorAll("dt")).map((dt) => [
    dt.textContent,
    // The rolling digits are hidden from screen readers; the text next to them is what is read.
    (dt.nextElementSibling?.querySelector(".sr-only") ?? dt.nextElementSibling)?.textContent?.replace(/\s/g, " "),
  ])
}

describe("totalOf", () => {
  it("adds without a float's error", () => {
    expect(totalOf([line("a", "0.10"), line("b", "0.20")], "EUR")).toBe("0.30")
    expect(totalOf([line("a", "90071992547409931234.56"), line("b", "0.07")], "CHF")).toBe("90071992547409931234.63")
  })

  it("takes discounts off and leaves included lines out", () => {
    expect(totalOf([line("a", "30.25"), line("b", "-5"), line("vat", "4.21", { included: true })], "EUR")).toBe("25.25")
  })

  it("adds what is shown: digits past the currency's own are cut first", () => {
    expect(totalOf([line("a", "1.999"), line("b", "1.999")], "EUR")).toBe("3.98")
    expect(totalOf([line("a", "338.9")], "JPY")).toBe("338")
  })

  it("is zero for no lines", () => {
    expect(Number(totalOf([], "USD"))).toBe(0)
  })
})

describe("PaymentSummary", () => {
  it("lists the lines, then the total, then what it includes", () => {
    const { container } = render(
      <PaymentSummary
        currency="EUR"
        lines={[
          line("Oil", "23.80"),
          line("Delivery", "0"),
          line("WELCOME5", "-5.00"),
          line("VAT", "3.13", { included: true }),
        ]}
      />
    )
    expect(rows(container)).toEqual([
      ["Oil", "€23.80"],
      ["Delivery", "Free"],
      ["WELCOME5", "-€5.00"],
      ["Total", "€18.80"],
      ["VAT", "€3.13"],
    ])
  })

  it("follows the lines as they change", () => {
    const { container, rerender } = render(<PaymentSummary currency="USD" lines={[line("a", "10")]} />)
    rerender(<PaymentSummary currency="USD" lines={[line("a", "10"), line("b", "2.5")]} />)
    expect(rows(container).at(-1)).toEqual(["Total", "$12.50"])
  })

  it("keeps a place for a promo code between the lines and the total", () => {
    render(
      <PaymentSummary currency="USD" lines={[line("a", "10")]}>
        <input aria-label="Promo code" />
      </PaymentSummary>
    )
    const field = screen.getByLabelText("Promo code")
    expect(field.compareDocumentPosition(screen.getByText("Total"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
