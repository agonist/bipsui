// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { MiniChart } from "./mini-chart"

const chart = () => screen.getByRole("img")
const line = () => chart().querySelector("path[stroke='currentColor']")?.getAttribute("d") ?? ""

describe("MiniChart", () => {
  it("says which way the series went, against its first value or the baseline", () => {
    const { rerender } = render(<MiniChart data={[100, 90, 110]} />)
    expect(chart().getAttribute("aria-label")).toBe("Up 10.00%")
    expect(chart().className).toContain("text-positive")
    rerender(<MiniChart data={[100, 90, 110]} baseline={200} />)
    expect(chart().getAttribute("aria-label")).toBe("Down 45.00%")
    expect(chart().className).toContain("text-negative")
    rerender(<MiniChart data={[100, 90, 100]} />)
    expect(chart().getAttribute("aria-label")).toBe("No change")
  })

  it("draws the highest value at the top and the lowest at the bottom, edge to edge", () => {
    render(<MiniChart data={[1, 3, 2]} />)
    expect(line()).toBe("M0.00 100.00L50.00 0.00L100.00 50.00")
  })

  it("draws a flat series across the middle, and a single value as a line", () => {
    const { rerender } = render(<MiniChart data={[5, 5]} />)
    expect(line()).toBe("M0.00 50.00L100.00 50.00")
    rerender(<MiniChart data={[5]} />)
    expect(line()).toBe("M0.00 50.00L100.00 50.00")
  })

  it("skips values that aren't numbers, and says when there are none", () => {
    const { rerender } = render(<MiniChart data={[1, Number.NaN, 2, Infinity]} />)
    expect(line()).toBe("M0.00 100.00L100.00 0.00")
    rerender(<MiniChart data={[Number.NaN]} />)
    expect(chart().getAttribute("aria-label")).toBe("No data")
    expect(line()).toBe("")
  })

  it("keeps every high and low of a long series", () => {
    const data = Array.from({ length: 5000 }, (_, index) => (index === 1234 ? 10 : index === 4321 ? -10 : 0))
    render(<MiniChart data={data} />)
    expect(line()).toContain(" 0.00")
    expect(line()).toContain(" 100.00")
    expect(line().split("L").length).toBeLessThanOrEqual(200)
  })

  it("takes the app's own label, ref and attributes", () => {
    const ref = React.createRef<HTMLDivElement>()
    render(<MiniChart ref={ref} data={[1, 2]} aria-label="ETH, last 24 hours" id="eth" />)
    expect(ref.current).toBe(screen.getByRole("img", { name: "ETH, last 24 hours" }))
    expect(ref.current?.id).toBe("eth")
  })
})
