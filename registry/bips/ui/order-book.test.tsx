// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { groupLevels, OrderBook, type OrderBookLevel, type OrderBookProps } from "./order-book"

type OnPriceClick = NonNullable<OrderBookProps["onPriceClick"]>
type OnTickSizeChange = NonNullable<OrderBookProps["onTickSizeChange"]>

const ASKS: OrderBookLevel[] = [
  { price: "3412.30", size: "0.5" },
  { price: "3412.10", size: "1.25" },
  { price: "3412.20", size: "2" },
]
const BIDS: OrderBookLevel[] = [
  { price: "3411.90", size: "3" },
  { price: "3412.00", size: "0.75" },
  { price: "3411.95", size: "0.1" },
]

// One market: changing the symbols starts the book afresh.
const ETH_USDC = { baseSymbol: "ETH", quoteSymbol: "USDC" }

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

function renderBook(props: Partial<OrderBookProps> = {}) {
  const user = userEvent.setup()
  const result = render(<OrderBook bids={BIDS} asks={ASKS} {...ETH_USDC} {...props} />)
  return { user, ...result }
}

/** A cell's text as seen: without the units and commas only screen readers hear. */
function shown(cell: Element) {
  return Array.from(cell.childNodes)
    .filter((node) => !(node instanceof Element && node.classList.contains("sr-only")))
    .map((node) => node.textContent)
    .join("")
}

/** Each row of a side, top to bottom, as its price, size and total. */
function rows(side: "Asks" | "Bids") {
  return within(screen.getByRole("list", { name: side }))
    .getAllByRole("listitem")
    .map((item) => {
      const row = item.querySelector("button") ?? item
      return Array.from(row.children)
        .filter((cell) => !cell.hasAttribute("aria-hidden"))
        .map(shown)
    })
}

function prices(side: "Asks" | "Bids") {
  return rows(side).map(([price]) => price)
}

function buttons(side: "Asks" | "Bids") {
  return within(screen.getByRole("list", { name: side })).getAllByRole("button")
}

function without(levels: OrderBookLevel[], ...gone: string[]) {
  return levels.filter((level) => !gone.includes(level.price))
}

/** The focused price button's text, or nothing when the focus is anywhere else. */
function focused() {
  return document.activeElement?.closest("[data-price-button]")?.textContent ?? ""
}

/** The scale of each depth bar on a side, top to bottom. */
function bars(side: "Asks" | "Bids") {
  return Array.from(
    screen.getByRole("list", { name: side }).querySelectorAll<HTMLElement>("[data-depth-bar]"),
    (bar) => bar.style.transform
  )
}

function sideOf(container: HTMLElement, side: "ask" | "bid") {
  const element = container.querySelector(`[data-side="${side}"]`)
  if (!element) throw new Error(`No ${side} side`)
  return element
}

function startsWithSpread(element: Element | null) {
  // The word and the value are kept together by a no-break space.
  return element?.textContent?.replace(/\s+/g, " ").startsWith("Spread ") ?? false
}

/** The spread beside the last price, as read: "Spread 0.10 (0.0029%)". */
function spread() {
  const element = screen.getByText(
    (_, candidate) =>
      candidate?.tagName === "SPAN" && startsWithSpread(candidate) && !startsWithSpread(candidate.parentElement)
  )
  return element.textContent?.replace(/\s+/g, " ")
}

/** The last price, with its trend for screen readers: "Last price 3,412.10, up". */
const last = () => screen.getByText("Last price").parentElement as HTMLElement

const picker = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Group prices by" })

describe("groupLevels", () => {
  const levels: OrderBookLevel[] = [
    { price: "3412.37", size: "0.1" },
    { price: "3412.99", size: "0.2" },
    { price: "3413", size: "1" },
  ]

  it("rounds bids down to the step, best first, with the step's decimals", () => {
    expect(groupLevels(levels, "bid", "0.5")).toEqual([
      { price: "3413.0", size: "1" },
      { price: "3412.5", size: "0.2" },
      { price: "3412.0", size: "0.1" },
    ])
    expect(groupLevels(levels, "bid", "10")).toEqual([{ price: "3410", size: "1.3" }])
  })

  it("rounds asks up to the step, and a price on the step stays put", () => {
    expect(groupLevels(levels, "ask", "0.5")).toEqual([
      { price: "3412.5", size: "0.1" },
      // 0.2 + 1, added exactly.
      { price: "3413.0", size: "1.2" },
    ])
    expect(groupLevels(levels, "ask", "10")).toEqual([{ price: "3420", size: "1.3" }])
  })

  it("cuts extra price digits the right way for each side", () => {
    const level = [{ price: "3412.3799", size: "1" }]
    expect(groupLevels(level, "bid", "0.01")).toEqual([{ price: "3412.37", size: "1" }])
    expect(groupLevels(level, "ask", "0.01")).toEqual([{ price: "3412.38", size: "1" }])
  })

  it("adds sizes as decimals, never as floats", () => {
    const dust = [
      { price: "1.5", size: "0.1" },
      { price: "1.5", size: "0.2" },
      { price: "1.25", size: "0.000000000000000001" },
    ]
    // 0.1 + 0.2 is 0.30000000000000004 in floating point.
    expect(groupLevels(dust, "bid", "1")).toEqual([{ price: "1", size: "0.300000000000000001" }])
  })

  it("without a step, merges equal prices and keeps the book's own decimals", () => {
    expect(
      groupLevels(
        [
          { price: "3412.1", size: "1" },
          { price: "3412.10000000", size: "2" },
          { price: "3411.95", size: "0.5" },
        ],
        "bid"
      )
    ).toEqual([
      { price: "3412.10", size: "3" },
      { price: "3411.95", size: "0.5" },
    ])
  })

  it("leaves out levels a feed can't mean: zero sizes, no price, not a number", () => {
    expect(
      groupLevels(
        [
          { price: "3412", size: "0" },
          { price: "0", size: "1" },
          { price: "abc", size: "1" },
          { price: "3411", size: "-2" },
          { price: "3410", size: "1" },
        ],
        "bid"
      )
    ).toEqual([{ price: "3410", size: "1" }])
  })

  it("leaves out a bid that would round down to a price of 0", () => {
    const belowOneStep = [
      { price: "0.9711", size: "1" },
      { price: "0.0001", size: "5" },
    ]
    expect(groupLevels(belowOneStep, "bid", "0.1")).toEqual([{ price: "0.9", size: "1" }])
  })
})

describe("OrderBook", () => {
  it("puts asks above with the lowest nearest the spread, and bids below with the highest first", () => {
    renderBook()
    expect(prices("Asks")).toEqual(["3,412.30", "3,412.20", "3,412.10"])
    expect(prices("Bids")).toEqual(["3,412.00", "3,411.95", "3,411.90"])
  })

  it("adds up each side's total from the spread outward, exactly", () => {
    renderBook()
    expect(rows("Asks")).toEqual([
      ["3,412.30", "0.50", "3.75"],
      ["3,412.20", "2.00", "3.25"],
      ["3,412.10", "1.25", "1.25"],
    ])
    expect(rows("Bids")).toEqual([
      ["3,412.00", "0.75", "0.75"],
      ["3,411.95", "0.10", "0.85"],
      ["3,411.90", "3.00", "3.85"],
    ])
  })

  it("reads each row as one sentence, with the units", () => {
    renderBook()
    const [best] = within(screen.getByRole("list", { name: "Bids" })).getAllByRole("listitem")
    expect(best.textContent).toBe("3,412.00 USDC,0.75 ETH,total 0.75 ETH")
  })

  it("shortens whale sizes and keeps dust from reading as zero", () => {
    render(
      <OrderBook
        bids={[
          { price: "1", size: "1284000000.5" },
          { price: "0.9", size: "0.00001" },
        ]}
        asks={[]}
      />
    )
    expect(rows("Bids")).toEqual([
      ["1.0", "1.28B", "1.28B"],
      ["0.9", "<0.0001", "1.28B"],
    ])
  })

  it("groups by the step picked, bids down and asks up, without a control prop", async () => {
    const { user } = renderBook({ tickSizes: ["0.01", "0.1", "1", "10"] })
    expect(picker().value).toBe("0.01")

    await user.selectOptions(picker(), "10")
    expect(rows("Asks")).toEqual([["3,420", "3.75", "3.75"]])
    expect(rows("Bids")).toEqual([["3,410", "3.85", "3.85"]])

    await user.selectOptions(picker(), "0.1")
    expect(prices("Asks")).toEqual(["3,412.3", "3,412.2", "3,412.1"])
    expect(rows("Bids")).toEqual([
      ["3,412.0", "0.75", "0.75"],
      ["3,411.9", "3.10", "3.85"],
    ])
  })

  it("asks before changing a controlled step", async () => {
    const onTickSizeChange = vi.fn<OnTickSizeChange>()
    const { user, rerender } = renderBook({ tickSizes: ["1", "10"], tickSize: "1", onTickSizeChange })

    await user.selectOptions(picker(), "10")
    expect(onTickSizeChange).toHaveBeenCalledWith("10")
    expect(prices("Asks")).toEqual(["3,413"])

    rerender(
      <OrderBook bids={BIDS} asks={ASKS} tickSizes={["1", "10"]} tickSize="10" onTickSizeChange={onTickSizeChange} />
    )
    expect(prices("Asks")).toEqual(["3,420"])
  })

  it("starts on a default step missing from the list, and adds it to the picker", () => {
    renderBook({ tickSizes: ["0.01", "1"], defaultTickSize: "0.1" })
    expect(picker().value).toBe("0.1")
    expect(Array.from(picker().options, (option) => option.value)).toEqual(["0.01", "1", "0.1"])
    expect(prices("Bids")).toEqual(["3,412.0", "3,411.9"])
  })

  it("has no picker with fewer than two steps", () => {
    renderBook({ tickSizes: ["0.01"] })
    expect(screen.queryByRole("combobox")).toBeNull()
  })

  it("works out the spread before grouping, and its percent of the mid price", async () => {
    const { user } = renderBook({ lastPrice: "3412.05", tickSizes: ["0.01", "10"] })

    // 0.10 ÷ 3,412.05 is 0.00293…%.
    expect(spread()).toBe("Spread 0.10 (0.0029%)")
    await user.selectOptions(picker(), "10")
    expect(spread()).toBe("Spread 0.10 (0.0029%)")
  })

  it("shows a wide spread with two decimals, and none when a side is empty", () => {
    const { rerender } = render(
      <OrderBook bids={[{ price: "90", size: "1" }]} asks={[{ price: "112.5", size: "1" }]} lastPrice="100" />
    )
    // 22.5 of a mid price of 101.25.
    expect(spread()).toBe("Spread 22.5 (22.22%)")

    rerender(<OrderBook bids={[]} asks={[{ price: "112.5", size: "1" }]} lastPrice="100" />)
    expect(spread()).toBe("Spread –")
  })

  it("scales each depth bar by its total against the deeper side", () => {
    render(
      <OrderBook
        asks={[
          { price: "101", size: "1" },
          { price: "102", size: "1" },
        ]}
        bids={[
          { price: "99", size: "1" },
          { price: "98", size: "3" },
        ]}
      />
    )
    // Asks reach 2, bids 4: the bids' far end is the full bar.
    expect(bars("Asks")).toEqual(["scaleX(0.5)", "scaleX(0.25)"])
    expect(bars("Bids")).toEqual(["scaleX(0.25)", "scaleX(1)"])
  })

  it("makes rows buttons that pass the price as shown, and its side", async () => {
    const onPriceClick = vi.fn<OnPriceClick>()
    const { user } = renderBook({ onPriceClick, tickSizes: ["0.01", "10"] })

    await user.click(within(screen.getByRole("list", { name: "Asks" })).getAllByRole("button")[1])
    expect(onPriceClick).toHaveBeenLastCalledWith("3412.20", "ask")

    await user.selectOptions(picker(), "10")
    await user.click(within(screen.getByRole("list", { name: "Bids" })).getByRole("button"))
    expect(onPriceClick).toHaveBeenLastCalledWith("3410", "bid")
  })

  it("moves between rows with the arrow keys, across the spread", async () => {
    const onPriceClick = vi.fn<OnPriceClick>()
    const { user } = renderBook({ onPriceClick })
    const askButtons = within(screen.getByRole("list", { name: "Asks" })).getAllByRole("button")
    const bidButtons = within(screen.getByRole("list", { name: "Bids" })).getAllByRole("button")

    askButtons[2].focus()
    await user.keyboard("{ArrowDown}")
    expect(document.activeElement).toBe(bidButtons[0])
    await user.keyboard("{ArrowUp}{ArrowUp}")
    expect(document.activeElement).toBe(askButtons[1])
    await user.keyboard("{Enter}")
    expect(onPriceClick).toHaveBeenLastCalledWith("3412.20", "ask")
  })

  it("takes one Tab to reach and one to leave, at the best price first and then where it was left", async () => {
    const { user } = renderBook({ onPriceClick: vi.fn<OnPriceClick>(), tickSizes: undefined })
    const askButtons = within(screen.getByRole("list", { name: "Asks" })).getAllByRole("button")
    await user.tab()
    expect(document.activeElement).toBe(askButtons[askButtons.length - 1])
    await user.keyboard("{Home}")
    expect(document.activeElement).toBe(askButtons[0])
    await user.tab()
    expect(document.activeElement).toBe(document.body)
    await user.tab()
    expect(document.activeElement).toBe(askButtons[0])
  })

  describe("focus on a level that leaves", () => {
    const props = { bids: BIDS, onPriceClick: vi.fn<OnPriceClick>(), ...ETH_USDC }

    it("moves to the row now in its place on that side", () => {
      const { rerender } = render(<OrderBook {...props} asks={ASKS} />)

      // The best ask, next to the spread, is taken: the new best ask has the focus.
      buttons("Asks")[2].focus()
      rerender(<OrderBook {...props} asks={without(ASKS, "3412.10")} />)
      expect(focused()).toContain("3,412.20")

      // The second bid goes: the bid now second has it.
      const [, second, third] = buttons("Bids")
      second.focus()
      rerender(<OrderBook {...props} asks={without(ASKS, "3412.10")} bids={without(BIDS, "3411.95")} />)
      expect(document.activeElement).toBe(third)
    })

    it("moves to the nearest row, across the spread once a side is empty", () => {
      const { rerender } = render(<OrderBook {...props} asks={ASKS} />)

      // The farthest ask goes: two are left, and the farther of them has the focus.
      buttons("Asks")[0].focus()
      rerender(<OrderBook {...props} asks={without(ASKS, "3412.30")} />)
      expect(focused()).toContain("3,412.20")

      rerender(<OrderBook {...props} asks={[]} />)
      expect(focused()).toContain("3,412.00")
    })

    it("stays out of the book once someone has left it", async () => {
      const { rerender } = render(<OrderBook {...props} asks={ASKS} />)
      const best = buttons("Asks")[2]
      best.focus()
      act(() => best.blur())
      await act(async () => {})

      rerender(<OrderBook {...props} asks={without(ASKS, "3412.10")} />)
      expect(document.activeElement).toBe(document.body)
    })
  })

  it("has no row at a price of 0 for bids below one step", () => {
    render(
      <OrderBook
        bids={[
          { price: "0.9711", size: "1" },
          { price: "0.0001", size: "5" },
        ]}
        asks={[{ price: "0.9712", size: "1" }]}
        tickSize="0.1"
        onPriceClick={vi.fn<OnPriceClick>()}
      />
    )
    expect(rows("Bids")).toEqual([["0.9", "1", "1"]])
  })

  it("takes price decimals from the rows shown, and keeps the rows when they change", () => {
    const props = { bids: BIDS, onPriceClick: vi.fn<OnPriceClick>(), rows: 3, ...ETH_USDC }
    const { rerender } = render(<OrderBook {...props} asks={ASKS} />)
    const [best] = buttons("Bids")

    // A tenth of a cent, deep in the book where nobody sees it: nothing changes format.
    rerender(<OrderBook {...props} asks={[...ASKS, { price: "3500.005", size: "1" }]} />)
    expect(prices("Bids")).toEqual(["3,412.00", "3,411.95", "3,411.90"])

    // One on the rows: every price shows it, and each row stays the same row.
    rerender(<OrderBook {...props} asks={[...ASKS, { price: "3412.105", size: "1" }]} />)
    expect(prices("Asks")).toEqual(["3,412.200", "3,412.105", "3,412.100"])
    expect(prices("Bids")[0]).toBe("3,412.000")
    expect(buttons("Bids")[0]).toBe(best)
  })

  it("keeps the price decimals it has shown when every price on screen ends in 0", async () => {
    const onPriceClick = vi.fn<OnPriceClick>()
    const props = { onPriceClick, lastPrice: "3412.05", ...ETH_USDC }
    const { rerender } = render(<OrderBook {...props} bids={BIDS} asks={ASKS} />)
    expect(prices("Bids")).toEqual(["3,412.00", "3,411.95", "3,411.90"])

    // 3412.10 and 3411.95 go: what is left needs only tenths, and still shows cents.
    const round = { bids: without(BIDS, "3411.95"), asks: without(ASKS, "3412.10") }
    rerender(<OrderBook {...props} {...round} lastPrice="3412.1" />)
    expect(prices("Asks")).toEqual(["3,412.30", "3,412.20"])
    expect(prices("Bids")).toEqual(["3,412.00", "3,411.90"])
    expect(spread()).toBe("Spread 0.20 (0.0058%)")
    expect(last().textContent).toBe("Last price 3,412.10, up")

    await userEvent.setup().click(buttons("Bids")[1])
    expect(onPriceClick).toHaveBeenLastCalledWith("3411.90", "bid")
  })

  it("lets a new market's prices start from their own decimals", () => {
    const { rerender } = renderBook()
    rerender(
      <OrderBook
        baseSymbol="BTC"
        quoteSymbol="USDT"
        bids={[{ price: "104999.5", size: "1" }]}
        asks={[{ price: "105000", size: "1" }]}
      />
    )
    expect(prices("Bids")).toEqual(["104,999.5"])
    expect(prices("Asks")).toEqual(["105,000.0"])
  })

  it("keeps rows plain without onPriceClick", () => {
    renderBook()
    expect(screen.queryAllByRole("button")).toHaveLength(0)
    expect(screen.getAllByRole("listitem")).toHaveLength(6)
  })

  it("keeps every side at its row count with empty rows on the far side", () => {
    const { container } = renderBook({ rows: 5, asks: ASKS.slice(0, 2), bids: [] })

    const asks = sideOf(container, "ask")
    expect(asks.querySelectorAll("[data-level], [data-empty]")).toHaveLength(5)
    expect(asks.querySelectorAll("[data-level]")).toHaveLength(2)
    // Empty rows go above the asks, so the best ask still sits on the spread.
    expect(asks.firstElementChild?.hasAttribute("data-empty")).toBe(true)

    const bids = sideOf(container, "bid")
    expect(bids.querySelectorAll("[data-empty]")).toHaveLength(5)
    expect(within(bids as HTMLElement).getByText("No bids")).toBeTruthy()
  })

  it("shows only the best levels when there are more than rows", () => {
    renderBook({ rows: 2 })
    expect(prices("Asks")).toEqual(["3,412.20", "3,412.10"])
    expect(prices("Bids")).toEqual(["3,412.00", "3,411.95"])
  })

  describe("live updates", () => {
    const animate = vi.fn<HTMLElement["animate"]>()

    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true })
    })

    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "animate")
      animate.mockReset()
    })

    it("flashes a level whose size changed, by opacity only, and nothing on the first render", () => {
      const { rerender } = renderBook()
      expect(animate).not.toHaveBeenCalled()

      const changed = BIDS.map((level) => (level.price === "3411.95" ? { ...level, size: "0.4" } : level))
      rerender(<OrderBook bids={changed} asks={ASKS} />)
      expect(animate).toHaveBeenCalledTimes(1)
      expect(animate.mock.calls[0][0]).toEqual([{ opacity: 1 }, { opacity: 0 }])
      const flashed = animate.mock.contexts[0] as HTMLElement
      expect(flashed.closest("li")?.textContent).toContain("3,411.95")

      // The same sizes in a new array: nothing flashes.
      rerender(<OrderBook bids={changed.map((level) => ({ ...level }))} asks={ASKS} />)
      expect(animate).toHaveBeenCalledTimes(1)
    })

    it("changes a size without the flash under reduced motion", () => {
      preferReducedMotion()
      const { rerender } = renderBook()
      const changed = BIDS.map((level) => (level.price === "3411.95" ? { ...level, size: "0.4" } : level))
      rerender(<OrderBook bids={changed} asks={ASKS} />)
      expect(rows("Bids")).toContainEqual(["3,411.95", "0.40", "1.15"])
      expect(animate).not.toHaveBeenCalled()
    })

    it("flashes only the new size when it brings more decimals than the book had", () => {
      const { rerender } = renderBook()
      const changed = BIDS.map((level) => (level.price === "3411.90" ? { ...level, size: "3.12345" } : level))
      rerender(<OrderBook bids={changed} asks={ASKS} />)
      expect(animate).toHaveBeenCalledTimes(1)
    })

    it("does not flash a regrouped book, even at a price both steps share", async () => {
      // 3410 is a row at step 1 and at step 10, with a different size at each.
      const bids = [
        { price: "3410", size: "1" },
        { price: "3412", size: "1" },
        { price: "3415", size: "1" },
      ]
      const { user } = renderBook({ bids, asks: [], tickSizes: ["1", "10"] })
      await user.selectOptions(picker(), "10")
      expect(rows("Bids")).toEqual([["3,410", "3", "3"]])
      expect(animate).not.toHaveBeenCalled()
    })
  })

  it("tints the last price by its last move", () => {
    const { rerender } = renderBook({ lastPrice: "3412.05" })

    expect(last().textContent).toBe("Last price 3,412.05")
    rerender(<OrderBook {...ETH_USDC} bids={BIDS} asks={ASKS} lastPrice="3412.1" />)
    expect(last().textContent).toBe("Last price 3,412.10, up")
    expect(last().className).toContain("text-positive")

    // A trade at the same price keeps the colour.
    rerender(<OrderBook {...ETH_USDC} bids={BIDS} asks={ASKS} lastPrice="3412.10" />)
    expect(last().className).toContain("text-positive")

    rerender(<OrderBook {...ETH_USDC} bids={BIDS} asks={ASKS} lastPrice="3411.9" />)
    expect(last().textContent).toBe("Last price 3,411.90, down")
    expect(last().className).toContain("text-negative")
  })

  it("starts afresh on a new market: its own size decimals, and no move from the last market's price", () => {
    const { rerender } = renderBook({ lastPrice: "3412.10", bids: [{ price: "3412.00", size: "1.2846" }] })
    rerender(
      <OrderBook
        baseSymbol="NEW"
        quoteSymbol="USDC"
        lastPrice="0.4800"
        bids={[{ price: "0.4790", size: "8400" }]}
        asks={[{ price: "0.4821", size: "12500" }]}
      />
    )
    expect(rows("Bids")).toEqual([["0.4790", "8,400", "8,400"]])
    expect(last().textContent).toBe("Last price 0.4800")
    expect(last().className).toContain("text-foreground")
  })

  it("goes back to the starting step on a new market, even when its list has the step picked before", async () => {
    const steps = { tickSizes: ["0.01", "0.1", "1"], bids: BIDS, asks: ASKS, quoteSymbol: "USDC" }
    const user = userEvent.setup()
    const { rerender } = render(<OrderBook {...steps} baseSymbol="ETH" />)
    const select = screen.getByRole<HTMLSelectElement>("combobox")
    await user.selectOptions(select, "1")
    expect(select.value).toBe("1")
    rerender(<OrderBook {...steps} baseSymbol="SOL" />)
    expect(select.value).toBe("0.01")
  })

  it("shows placeholder rows while loading, and says so", () => {
    renderBook({ loading: true })
    expect(screen.getByRole("group", { name: "Order book" }).getAttribute("aria-busy")).toBe("true")
    expect(screen.getByText("Loading order book")).toBeTruthy()
    expect(screen.queryAllByRole("list")).toHaveLength(0)
  })
})
