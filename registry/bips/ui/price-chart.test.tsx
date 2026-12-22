// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { PriceChart, type PriceChartProps, type PricePoint } from "./price-chart"

const HOUR = 3_600_000
const START = Date.UTC(2026, 11, 14, 6)
const at = (values: number[], step = HOUR): PricePoint[] =>
  values.map((value, index) => ({ time: START + index * step, value }))

// Up from 100 to 110, through a high of 120 and a low of 90.
const DATA = at([100, 120, 90, 105, 110])

function renderChart(props: Partial<PriceChartProps> = {}) {
  const user = userEvent.setup()
  return { user, ...render(<PriceChart data={DATA} label="Ether" timeZone="UTC" {...props} />) }
}

const slider = () => screen.getByRole("slider")
const reading = () => slider().getAttribute("aria-valuetext")?.replace(/\s/g, " ")
const change = (container: HTMLElement) => container.querySelector("p")?.textContent

/** Gives the plot a size, which jsdom doesn't: 400px wide, from the left edge. */
function layOut() {
  const spy = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(0, 0, 400, 200) as DOMRect)
  return () => spy.mockRestore()
}

afterEach(() => vi.restoreAllMocks())

describe("PriceChart", () => {
  it("shows the latest price and the change since the first", () => {
    const { container } = renderChart({ ranges: [{ id: "1D", label: "past day" }] })
    expect(reading()).toBe("$110.00")
    expect(change(container)).toBe("+$10.00 (10.00%)past day")
    expect(slider().getAttribute("aria-label")).toBeNull()
    const summary = document.getElementById(slider().getAttribute("aria-describedby") ?? "")
    expect(summary?.textContent).toBe("+$10.00 (10.00%), past day, high $120.00, low $90.00")
  })

  it("counts the change from the baseline when there is one", () => {
    const { container } = renderChart({ baseline: 125 })
    expect(change(container)).toBe("-$15.00 (12.00%)")
  })

  it("gives the change the decimals the price has", () => {
    const { container, rerender } = renderChart({ data: at([48.2, 48.3647]) })
    expect(change(container)).toBe("+$0.16 (0.34%)")
    rerender(<PriceChart data={at([48.2, 48.199])} />)
    expect(change(container)).toBe(">-$0.01 (<0.01%)")
    rerender(<PriceChart data={at([0.00001, 0.0000187])} />)
    expect(change(container)).toBe("+$0.000008700 (87.00%)")
  })

  it("reads any moment with the arrow keys, and lets go with Escape", () => {
    const onScrub = vi.fn<NonNullable<PriceChartProps["onScrub"]>>()
    const { container } = renderChart({ onScrub })
    fireEvent.keyDown(slider(), { key: "ArrowLeft" })
    expect(reading()).toBe("$105.00, 9:00 AM")
    expect(change(container)).toBe("+$5.00 (5.00%)")
    fireEvent.keyDown(slider(), { key: "Home" })
    expect(reading()).toBe("$100.00, 6:00 AM")
    fireEvent.keyDown(slider(), { key: "ArrowLeft" })
    expect(reading()).toBe("$100.00, 6:00 AM")
    fireEvent.keyDown(slider(), { key: "Escape" })
    expect(reading()).toBe("$110.00")
    expect(onScrub.mock.calls.map(([point]) => point?.value)).toEqual([105, 100, undefined])
  })

  it("keeps Escape from closing the dialog around it only while it is being read", () => {
    const onKeyDown = vi.fn<(event: React.KeyboardEvent) => void>()
    render(
      <div onKeyDown={onKeyDown} role="presentation">
        <PriceChart data={DATA} />
      </div>
    )
    fireEvent.keyDown(slider(), { key: "ArrowLeft" })
    onKeyDown.mockClear()
    fireEvent.keyDown(slider(), { key: "Escape" })
    expect(onKeyDown).not.toHaveBeenCalled()
    fireEvent.keyDown(slider(), { key: "Escape" })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it("follows a mouse to the nearest point and lets go when it leaves", () => {
    const restore = layOut()
    renderChart()
    fireEvent.pointerMove(slider(), { clientX: 110, isPrimary: true, pointerType: "mouse" })
    expect(reading()).toBe("$120.00, 7:00 AM")
    fireEvent.pointerLeave(slider(), { isPrimary: true, pointerType: "mouse" })
    expect(reading()).toBe("$110.00")
    restore()
  })

  it("waits to see whether a finger is reading or scrolling past", () => {
    vi.useFakeTimers()
    const restore = layOut()
    renderChart()
    const finger = { isPrimary: true, pointerType: "touch", clientX: 200 }
    fireEvent.pointerDown(slider(), finger)
    fireEvent.pointerCancel(slider(), finger)
    act(() => void vi.advanceTimersByTime(500))
    expect(reading()).toBe("$110.00")
    fireEvent.pointerDown(slider(), finger)
    act(() => void vi.advanceTimersByTime(130))
    expect(reading()).toBe("$90.00, 8:00 AM")
    fireEvent.pointerUp(slider(), finger)
    expect(reading()).toBe("$110.00")
    restore()
    vi.useRealTimers()
  })

  it("keeps the moment being read while a live price comes in", () => {
    const { rerender } = renderChart()
    fireEvent.keyDown(slider(), { key: "ArrowLeft" })
    rerender(<PriceChart data={[...DATA, { time: START + 5 * HOUR, value: 130 }]} timeZone="UTC" />)
    expect(reading()).toBe("$105.00, 9:00 AM")
  })

  it("sorts prices that come newest first, and skips what isn't a price", () => {
    const { container } = renderChart({
      data: [...DATA, { time: "nonsense", value: 1 }, { time: START, value: NaN }].toReversed(),
    })
    expect(reading()).toBe("$110.00")
    expect(change(container)).toBe("+$10.00 (10.00%)")
  })

  it("changes range by click and by arrow key", async () => {
    const onRangeChange = vi.fn<NonNullable<PriceChartProps["onRangeChange"]>>()
    const { user } = renderChart({ ranges: [{ id: "1D" }, { id: "1W" }, { id: "1M" }], onRangeChange })
    expect(screen.getByRole("radio", { checked: true }).textContent).toBe("1D")
    await user.click(screen.getByRole("radio", { name: "1W" }))
    await user.keyboard("{ArrowRight}{ArrowRight}")
    expect(onRangeChange.mock.calls.flat()).toEqual(["1W", "1M", "1D"])
  })

  it("holds its place while loading, and says when there is nothing", () => {
    const { rerender, container } = renderChart({ data: [], loading: true })
    expect(container.querySelector("[aria-busy]")).toBeTruthy()
    expect(screen.queryByRole("slider")).toBeNull()
    rerender(<PriceChart data={[]} emptyMessage="Not listed yet." />)
    expect(screen.getByText("Not listed yet.")).toBeTruthy()
  })

  it("can't be scrubbed with a single price", () => {
    renderChart({ data: at([12.4]) })
    expect(slider().tabIndex).toBe(-1)
    expect(slider().getAttribute("aria-disabled")).toBe("true")
  })
})
