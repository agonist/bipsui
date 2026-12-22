// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { frame } from "motion/react"
import { describe, expect, it, vi } from "vitest"

import { AllocationBar, splitAllocation, type Allocation } from "./allocation-bar"

const WALLET: Allocation[] = [
  { id: "usdc", label: "USDC", value: "300", color: "#2775CA" },
  { id: "eth", label: "ETH", value: "600", color: "#627EEA" },
  { id: "link", label: "LINK", value: "100" },
]

/** The wallet with LINK worth `value`. */
function withLink(value: string) {
  return WALLET.map((item) => (item.id === "link" ? { ...item, value } : item))
}

/** A small seeded random source, so a failing split can be found again. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A decimal string from dust to billions, sometimes zero. */
function randomValue(next: () => number, canBeZero: boolean) {
  if (canBeZero && next() < 0.08) return "0"
  const whole = Math.floor(10 ** (next() * 10 - 1))
  const decimals = Math.floor(next() * 9)
  const fraction = Array.from({ length: decimals }, () => Math.floor(next() * 10)).join("")
  const text = fraction ? `${next() < 0.2 ? 0 : whole}.${fraction}` : String(whole)
  return canBeZero || /[1-9]/.test(text) ? text : "0.000001"
}

function steps(percent: number, decimals: number) {
  return Math.round(percent * 10 ** decimals)
}

function rows() {
  return screen.getAllByRole("listitem")
}

function row(label: string) {
  return rows().find((item) => within(item).queryByText(label)) as HTMLElement
}

function segment(container: HTMLElement, id: string) {
  return container.querySelector(`[data-segment="${id}"]`) as HTMLElement
}

function opacity(container: HTMLElement, id: string) {
  return segment(container, id).style.opacity
}

/** The transform of a segment's inner pill, whose right end sits at the segment's end. */
function fill(container: HTMLElement, id: string) {
  return (segment(container, id).querySelector(":scope > span > span") as HTMLElement).style.transform
}

/** Waits for Motion's next frame: an instant change has landed by then, a fade has only begun. */
function nextFrame() {
  return new Promise<void>((resolve) => frame.postRender(() => resolve()))
}

/** Waits for the browser's next frame and the render it starts. */
function nextAnimationFrame() {
  return act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
}

function dimmed(container: HTMLElement) {
  return Array.from(container.querySelectorAll("[data-dimmed]")).map((node) => node.getAttribute("data-segment"))
}

function lit() {
  return rows()
    .filter((item) => item.hasAttribute("data-active"))
    .map((item) => within(item).getAllByText(/./)[0].textContent)
}

describe("splitAllocation", () => {
  it("adds up to exactly 100 as shown, across thousands of random splits", () => {
    const next = random(20261218)
    for (let run = 0; run < 3000; run++) {
      const items = Array.from({ length: 1 + Math.floor(next() * 14) }, (_, index) => ({
        id: String(index),
        label: `T${index}`,
        // The first is never zero, so every split has something to split.
        value: randomValue(next, index > 0),
      }))
      const percentDecimals = Math.floor(next() * 4)
      const options = {
        maxSegments: 2 + Math.floor(next() * 9),
        minPercent: [0, 0.5, 1, 5][Math.floor(next() * 4)],
        percentDecimals,
      }
      const { total, slices } = splitAllocation(items, options)
      const sum = slices.reduce((acc, slice) => acc + steps(slice.percent, percentDecimals), 0)
      expect(sum).toBe(100 * 10 ** percentDecimals)
      expect(slices.length).toBeLessThanOrEqual(options.maxSegments)
      for (const slice of slices) {
        // Never more than one step from the true share.
        const exact = (Number(slice.value) / Number(total)) * 100
        expect(Math.abs(slice.percent - exact)).toBeLessThan(10 ** -percentDecimals + 1e-9)
        expect(slice.tiny).toBe(slice.percent === 0)
      }
    }
  })

  it("sorts by value, largest first, and keeps the given order on a tie", () => {
    const { slices } = splitAllocation([
      { id: "a", label: "A", value: "5" },
      { id: "b", label: "B", value: "20.5" },
      { id: "c", label: "C", value: "5.00" },
      { id: "d", label: "D", value: "70" },
    ])
    expect(slices.map((slice) => slice.id)).toEqual(["d", "b", "a", "c"])
    expect(slices.map((slice) => slice.percent)).toEqual([69.6, 20.4, 5, 5])
  })

  it("leaves out holdings worth nothing", () => {
    const { total, slices } = splitAllocation([
      { id: "dai", label: "DAI", value: "0" },
      { id: "eth", label: "ETH", value: "12.5" },
      { id: "dust", label: "DUST", value: "0.000" },
      { id: "debt", label: "DEBT", value: "-40" },
    ])
    expect(slices.map((slice) => slice.id)).toEqual(["eth"])
    expect(total).toBe("12.5")
    expect(slices[0].percent).toBe(100)
  })

  it("adds exactly, with every digit of every value", () => {
    const { total, slices } = splitAllocation([
      { id: "whale", label: "Whale", value: "48203113402.512345678901234567" },
      { id: "wei", label: "Wei", value: "0.000000000000000001" },
    ])
    expect(total).toBe("48203113402.512345678901234568")
    expect(slices[1].tiny).toBe(true)
  })

  it("groups the smallest holdings into Other past maxSegments, last, with what it holds", () => {
    const items = ["900", "500", "400", "300", "200", "100.25", "0.05"].map((value, index) => ({
      id: `h${index}`,
      label: `H${index}`,
      value,
    }))
    const { slices } = splitAllocation(items, { maxSegments: 5 })
    expect(slices.map((slice) => slice.label)).toEqual(["H0", "H1", "H2", "H3", "Other"])
    const other = slices[4]
    expect(other.value).toBe("300.3")
    expect(other.members?.map((member) => member.id)).toEqual(["h4", "h5", "h6"])
  })

  it("groups holdings under minPercent, but never a lone one", () => {
    const items = [
      { id: "eth", label: "ETH", value: "9700" },
      { id: "uni", label: "UNI", value: "200" },
      { id: "arb", label: "ARB", value: "60" },
      { id: "pepe", label: "PEPE", value: "40" },
    ]
    // ARB (0.6%) and PEPE (0.4%) are under 1%.
    expect(splitAllocation(items).slices.map((slice) => slice.label)).toEqual(["ETH", "UNI", "Other"])
    // Under 0.5%, only PEPE: Other would hold one holding, so PEPE keeps its name.
    expect(splitAllocation(items, { minPercent: 0.5 }).slices.map((slice) => slice.label)).toEqual([
      "ETH",
      "UNI",
      "ARB",
      "PEPE",
    ])
  })

  it("always names the largest holding, even when every holding is under minPercent", () => {
    // 150 holdings of about 0.67% each: all under 1%.
    const index = Array.from({ length: 150 }, (_, i) => ({ id: `s${i}`, label: `S${i}`, value: String(1000 - i) }))
    const { slices } = splitAllocation(index)
    expect(slices.map((slice) => slice.label)).toEqual(["S0", "Other"])
    expect(slices[1].members).toHaveLength(149)

    const quarters = Array.from({ length: 25 }, (_, i) => ({ id: `q${i}`, label: `Q${i}`, value: "4" }))
    expect(splitAllocation(quarters, { minPercent: 5 }).slices.map((slice) => slice.label)).toEqual(["Q0", "Other"])
    // Two small holdings: the largest is named, and the other is a lone one, so it keeps its name too.
    expect(splitAllocation(quarters.slice(0, 2), { minPercent: 60 }).slices.map((slice) => slice.label)).toEqual([
      "Q0",
      "Q1",
    ])
  })

  it("gives the last step to the largest remainder", () => {
    const thirds = splitAllocation(["100", "100", "100"].map((value, index) => ({ id: `${index}`, label: "", value })))
    expect(thirds.slices.map((slice) => slice.percent)).toEqual([33.4, 33.3, 33.3])
    const whole = splitAllocation(WALLET, { percentDecimals: 0 })
    expect(whole.slices.map((slice) => slice.percent)).toEqual([60, 30, 10])
  })
})

describe("AllocationBar", () => {
  it("lists each holding with its value and percent, and names the split on the bar", () => {
    render(<AllocationBar items={WALLET} />)
    expect(rows().map((item) => item.textContent)).toEqual(["ETH$600.0060.0%", "USDC$300.0030.0%", "LINK$100.0010.0%"])
    expect(screen.getByRole("img", { name: "ETH 60.0%, USDC 30.0%, LINK 10.0%" })).toBeTruthy()
    expect(screen.getByText("$1,000.00")).toBeTruthy()
  })

  it("says how many holdings Other groups", () => {
    const items = Array.from({ length: 9 }, (_, index) => ({
      id: `${index}`,
      label: `T${index}`,
      value: String(100 - index),
    }))
    render(<AllocationBar items={items} />)
    expect(rows()).toHaveLength(5)
    expect(within(row("Other")).getAllByText(/5 holdings/).length).toBeGreaterThan(0)
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("Other (5 holdings) 54.4%")
  })

  it("names what Other holds in the row, not only in its title", () => {
    const items = Array.from({ length: 9 }, (_, index) => ({
      id: `${index}`,
      label: `T${index}`,
      value: String(100 - index),
    }))
    render(<AllocationBar items={items} />)
    const names = within(row("Other")).getByText(/T4, T5, T6, T7, T8/)
    // For screen readers: the row looks the same.
    expect(names.className).toContain("sr-only")
  })

  it("formats dollars exactly from the decimal string, cut to the cent", () => {
    const { rerender } = render(
      <AllocationBar
        items={[
          { id: "wbtc", label: "WBTC", value: "2041418.4097" },
          { id: "eth", label: "ETH", value: "123456.795" },
          { id: "dust", label: "DUST", value: "0.004" },
        ]}
      />
    )
    // Millions shorten in the legend; below that, cut, never rounded up.
    expect(row("WBTC").textContent).toContain("$2.04M")
    expect(row("ETH").textContent).toContain("$123,456.79")
    expect(row("DUST").textContent).toContain("<$0.01")
    expect(screen.getByText("$2,164,875.20")).toBeTruthy()

    // A total under a billion keeps every cent: a float would round it up to $1,000,000,000.00.
    rerender(<AllocationBar items={[{ id: "t-bills", label: "T-bills", value: "999999999.999" }]} />)
    expect(screen.getByText("$999,999,999.99")).toBeTruthy()
  })

  it("reads <0.1% for a share that rounds to nothing", () => {
    render(
      <AllocationBar
        items={[
          { id: "eth", label: "ETH", value: "5000" },
          { id: "dust", label: "DUST", value: "0.5" },
        ]}
      />
    )
    // 99.99% rounds to 100, and the dust doesn't read as 0.0% of the wallet.
    expect(row("ETH").textContent).toContain("100%")
    expect(row("DUST").textContent).toContain("<0.1%")
  })

  it("lights up a row's segment and dims the others while the row is hovered", async () => {
    const user = userEvent.setup()
    const { container } = render(<AllocationBar items={WALLET} />)
    expect(dimmed(container)).toEqual([])

    await user.hover(row("USDC"))
    expect(row("USDC").hasAttribute("data-active")).toBe(true)
    expect(segment(container, "item:usdc").hasAttribute("data-dimmed")).toBe(false)
    expect(dimmed(container).sort()).toEqual(["item:eth", "item:link"])

    await user.hover(row("LINK"))
    expect(row("USDC").hasAttribute("data-active")).toBe(false)
    expect(dimmed(container).sort()).toEqual(["item:eth", "item:usdc"])

    await user.unhover(row("LINK"))
    expect(dimmed(container)).toEqual([])
    expect(rows().some((item) => item.hasAttribute("data-active"))).toBe(false)
  })

  it("lights up the row of the segment under the pointer", () => {
    const { container } = render(<AllocationBar items={WALLET} />)
    const bar = screen.getByRole("img")
    vi.spyOn(bar, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 200, 10))

    // ETH takes 0–60% of the bar, USDC 60–90%, LINK the rest.
    fireEvent.pointerMove(bar, { clientX: 150 })
    expect(row("USDC").hasAttribute("data-active")).toBe(true)
    expect(dimmed(container).sort()).toEqual(["item:eth", "item:link"])

    fireEvent.pointerMove(bar, { clientX: 20 })
    expect(row("ETH").hasAttribute("data-active")).toBe(true)

    fireEvent.pointerLeave(bar)
    expect(dimmed(container)).toEqual([])
  })

  it("lights up a row on keyboard focus at once, without a transition", async () => {
    const user = userEvent.setup()
    const { container } = render(<AllocationBar items={WALLET} />)

    await user.tab()
    expect(document.activeElement).toBe(row("ETH"))
    expect(row("ETH").hasAttribute("data-active")).toBe(true)
    expect(row("ETH").className).not.toContain("transition")
    expect(dimmed(container).sort()).toEqual(["item:link", "item:usdc"])
    // The segments are dimmed already, not fading there.
    await nextFrame()
    expect(opacity(container, "item:usdc")).toBe("0.35")
    expect(opacity(container, "item:link")).toBe("0.35")
    expect(opacity(container, "item:eth")).toBe("1")

    await user.tab()
    expect(document.activeElement).toBe(row("USDC"))
    expect(dimmed(container).sort()).toEqual(["item:eth", "item:link"])

    await user.tab()
    await user.tab()
    expect(dimmed(container)).toEqual([])
  })

  it("lets whichever moved last, pointer or keyboard, light the row", async () => {
    const user = userEvent.setup()
    const { container } = render(<AllocationBar items={WALLET} />)

    // The pointer stays on ETH while Tab moves focus on to USDC.
    await user.click(row("ETH"))
    await user.tab()
    expect(document.activeElement).toBe(row("USDC"))
    expect(lit()).toEqual(["USDC"])
    expect(dimmed(container).sort()).toEqual(["item:eth", "item:link"])

    // Then the pointer moves to LINK, and wins; when it leaves, the focused row lights again.
    await user.hover(row("LINK"))
    expect(lit()).toEqual(["LINK"])
    await user.unhover(row("LINK"))
    expect(lit()).toEqual(["USDC"])
  })

  it("keeps nothing lit after a click once the pointer leaves", async () => {
    const user = userEvent.setup()
    const { container } = render(<AllocationBar items={WALLET} />)

    await user.click(row("USDC"))
    expect(lit()).toEqual(["USDC"])
    // The click focused the row, but that focus shows no ring, so it lights nothing on its own.
    await user.unhover(row("USDC"))
    expect(document.activeElement).toBe(row("USDC"))
    expect(lit()).toEqual([])
    expect(dimmed(container)).toEqual([])
  })

  it("forgets a focused row that is no longer drawn, so it doesn't light up when it comes back", async () => {
    const user = userEvent.setup()
    const { container, rerender } = render(<AllocationBar items={withLink("100")} />)

    await user.tab()
    await user.tab()
    await user.tab()
    expect(lit()).toEqual(["LINK"])

    // LINK sells out, which takes its row and the focus with it, then comes back.
    rerender(<AllocationBar items={withLink("0")} />)
    expect(document.activeElement).toBe(document.body)
    rerender(<AllocationBar items={withLink("100")} />)
    expect(lit()).toEqual([])
    expect(dimmed(container)).toEqual([])
  })

  it("draws the holdings of the first render at their span at once", () => {
    const { container } = render(<AllocationBar items={WALLET} />)
    // ETH takes 0–60% of the bar, USDC 60–90%, LINK the rest.
    expect(fill(container, "item:eth")).toBe("translateX(calc(-40% - 1px))")
    expect(fill(container, "item:usdc")).toBe("translateX(calc(-70% - 2px))")
    expect(fill(container, "item:link")).toBe("translateX(calc(-90% - 1px))")
  })

  it("grows a holding that appears after the first render from its start", async () => {
    const { container, rerender } = render(<AllocationBar items={withLink("0")} />)
    rerender(<AllocationBar items={withLink("100")} />)
    // Its first frame ends where it starts, at 90%: the pill sits a whole bar left of its clip.
    expect(fill(container, "item:link")).toBe("translateX(calc(-100% - 1px))")
    // Then it takes its span, which the transition slides it to.
    await nextAnimationFrame()
    expect(fill(container, "item:link")).toBe("translateX(calc(-90% - 1px))")
  })

  it("grows a holding in again when it comes back after leaving", async () => {
    const { container, rerender } = render(<AllocationBar items={WALLET} />)
    rerender(<AllocationBar items={withLink("0")} />)
    await waitFor(() => expect(segment(container, "item:link")).toBeNull())
    rerender(<AllocationBar items={withLink("100")} />)
    expect(fill(container, "item:link")).toBe("translateX(calc(-100% - 1px))")
    await nextAnimationFrame()
    expect(fill(container, "item:link")).toBe("translateX(calc(-90% - 1px))")
  })

  it("shows the empty state when nothing is held", () => {
    const { container, rerender } = render(<AllocationBar items={[]} />)
    expect(screen.getByText("Nothing held yet.")).toBeTruthy()
    expect(screen.queryByRole("list")).toBeNull()
    expect(screen.queryByRole("img")).toBeNull()
    expect(screen.getByText("$0.00")).toBeTruthy()
    expect(container.querySelectorAll("[data-segment]")).toHaveLength(0)

    rerender(
      <AllocationBar
        items={[{ id: "dai", label: "DAI", value: "0" }]}
        showTotal={false}
        emptyMessage="Deposit to get started."
      />
    )
    expect(screen.getByText("Deposit to get started.")).toBeTruthy()
    expect(screen.queryByText("$0.00")).toBeNull()
  })

  it("reads 100% for a single holding, with one full segment", () => {
    const { container } = render(<AllocationBar items={[{ id: "eth", label: "ETH", value: "0.5" }]} />)
    expect(row("ETH").textContent).toContain("100%")
    expect(container.querySelectorAll("[data-segment]")).toHaveLength(1)
  })

  it("formats values with your own function and percentages in the locale", () => {
    const format = vi.fn<(value: string) => string>((value) => `€${value}`)
    render(<AllocationBar items={WALLET} format={format} locale="fr-FR" showTotal={false} />)
    expect(format).toHaveBeenCalledWith("600")
    expect(row("ETH").textContent).toBe("ETH€60060,0 %")
  })
})
