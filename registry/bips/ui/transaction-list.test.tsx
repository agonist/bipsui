// @vitest-environment jsdom
import * as React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, onTestFinished, vi } from "vitest"

import { TransactionList, type Transaction } from "./transaction-list"

const ZONE = "Europe/Paris"

function payment(id: string, date: string): Transaction {
  return { id, title: id, amount: "-4.50", currency: "EUR", date }
}

const COFFEE = payment("Coffee", "2026-12-17T08:00:00Z")
const LUNCH = payment("Lunch", "2026-12-17T12:00:00Z")
const BOOKS = payment("Books", "2026-12-18T10:00:00Z")
const TAXI = payment("Taxi", "2026-12-18T11:00:00Z")

/** Until the test ends, the browser answers that the person asked for reduced motion. */
function preferReducedMotion() {
  const spy = vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      }) as MediaQueryList
  )
  onTestFinished(() => spy.mockRestore())
}

/** Whether a row starts from its entering style (collapsed and see-through) rather than in place. */
function entering(container: HTMLElement, id: string) {
  const row = container.querySelector<HTMLElement>(`[data-transaction="${id}"]`)
  return row?.style.height === "0px"
}

describe("TransactionList", () => {
  it("grows a brand-new day in as one block, its row already in place inside it", () => {
    const { container, rerender } = render(<TransactionList transactions={[COFFEE]} timeZone={ZONE} />)
    rerender(<TransactionList transactions={[COFFEE, BOOKS]} timeZone={ZONE} />)

    const day = container.querySelector<HTMLElement>('[data-transaction="Books"]')?.closest("ul")?.parentElement
    expect(day?.style.height).toBe("0px")
    expect(entering(container, "Books")).toBe(false)
  })

  it("grows a new row into a day already on screen, even one that arrived new itself", () => {
    const { container, rerender } = render(<TransactionList transactions={[COFFEE]} timeZone={ZONE} />)
    rerender(<TransactionList transactions={[COFFEE, LUNCH]} timeZone={ZONE} />)
    expect(entering(container, "Lunch")).toBe(true)

    rerender(<TransactionList transactions={[COFFEE, LUNCH, BOOKS]} timeZone={ZONE} />)
    rerender(<TransactionList transactions={[COFFEE, LUNCH, BOOKS, TAXI]} timeZone={ZONE} />)
    expect(entering(container, "Taxi")).toBe(true)
  })

  it("pulses the Show more spinner instead of turning it under reduced motion", () => {
    preferReducedMotion()
    render(
      <TransactionList transactions={[COFFEE]} timeZone={ZONE} hasMore onLoadMore={() => new Promise<void>(() => {})} />
    )

    fireEvent.click(screen.getByRole("button", { name: /show more/i }))
    const spinner = screen.getByRole("button").querySelector("svg")
    expect(spinner?.getAttribute("class")).toContain("animate-pulse")
    expect(spinner?.getAttribute("class")).not.toContain("animate-spin")
  })

  it("keeps a date without a time on its own day, whatever the time zone", () => {
    const { rerender } = render(
      <TransactionList transactions={[payment("Rent", "2026-03-01")]} timeZone="America/Los_Angeles" />
    )
    expect(screen.getByRole("heading").textContent).toContain("Sun, Mar 1")
    rerender(<TransactionList transactions={[payment("Rent", "2026-03-01")]} timeZone="Pacific/Kiritimati" />)
    expect(screen.getByRole("heading").textContent).toContain("Sun, Mar 1")
  })

  it("puts a date without a time and a moment on that day under one heading", () => {
    const rows = [payment("Rent", "2026-03-01"), payment("Dinner", "2026-03-02T03:00:00Z")]
    render(<TransactionList transactions={rows} timeZone="America/Los_Angeles" />)
    expect(screen.getAllByRole("heading")).toHaveLength(1)
  })

  it("shows a dash for an amount it can't read, and no total for that day", () => {
    render(<TransactionList transactions={[{ ...COFFEE, amount: "4,50 EUR" }, LUNCH, BOOKS]} timeZone={ZONE} />)
    expect(screen.getByText("–")).toBeTruthy()
    const [books, coffee] = screen.getAllByRole("heading").map((heading) => heading.textContent)
    expect(books).toContain("4.50")
    expect(coffee).not.toContain("4.50")
  })

  it("shows a token with its own decimals, and totals a day of it", () => {
    const eth = { ...BOOKS, currency: "ETH", amount: "-0.0042" }
    render(<TransactionList transactions={[eth, { ...TAXI, currency: "ETH", amount: "1.5" }]} timeZone={ZONE} />)
    expect(screen.getByText("-0.0042 ETH")).toBeTruthy()
    expect(screen.getByText("+1.5 ETH")).toBeTruthy()
    expect(screen.getByRole("heading").textContent).toContain("+1.4958 ETH")
  })

  it("keeps a transaction whose date can't be read, at the end", () => {
    render(<TransactionList transactions={[payment("Mystery", "soon"), COFFEE]} timeZone={ZONE} />)
    expect(screen.getAllByRole("heading").map((heading) => heading.textContent)[1]).toBe("No date")
    expect(screen.getByText("Mystery")).toBeTruthy()
  })

  it("says when older transactions couldn't be loaded, until the next try", async () => {
    let fail = true
    const onLoadMore = () => (fail ? Promise.reject(new Error("offline")) : Promise.resolve())
    const { container } = render(
      <TransactionList transactions={[COFFEE]} timeZone={ZONE} hasMore onLoadMore={onLoadMore} />
    )
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /show more/i })))
    expect(container.querySelector("p")?.textContent).toBe("Couldn't load older transactions. Try again.")
    fail = false
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /show more/i })))
    expect(container.querySelector("p")).toBeNull()
  })

  it("gives its ref and attributes to the root in every state", () => {
    const ref = React.createRef<HTMLDivElement>()
    const { rerender } = render(<TransactionList ref={ref} id="statement" transactions={[]} loading />)
    expect(ref.current?.id).toBe("statement")
    rerender(<TransactionList ref={ref} id="statement" transactions={[]} />)
    expect(ref.current?.id).toBe("statement")
    expect(ref.current?.textContent).toBe("No transactions yet.")
    rerender(<TransactionList ref={ref} id="statement" transactions={[COFFEE]} />)
    expect(ref.current?.id).toBe("statement")
  })

  it("shows money that stays yours without a sign, and leaves it out of the day's total", () => {
    const saved = { ...LUNCH, id: "Saved", title: "Saved", amount: "200", internal: true }
    render(<TransactionList transactions={[COFFEE, saved]} timeZone={ZONE} />)
    expect(screen.getByText("€200.00")).toBeDefined()
    expect(screen.queryByText("+€200.00")).toBeNull()
    // The coffee's own line and the day's total.
    expect(screen.getAllByText("-€4.50")).toHaveLength(2)
  })
})
