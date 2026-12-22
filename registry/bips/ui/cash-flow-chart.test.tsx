// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { CashFlowChart, type CashFlowChartProps, type CashFlowMonth } from "./cash-flow-chart"

const MONTHS: CashFlowMonth[] = [
  { month: "2026-10", in: "4180.00", out: "3121.64" },
  { month: "2026-11", in: "0.30", out: "0.10" },
  { month: "2026-12", in: "3240", out: "3350", projected: true },
]

type OnMonthChange = NonNullable<CashFlowChartProps["onMonthChange"]>

function renderChart(props: Partial<CashFlowChartProps> = {}) {
  const user = userEvent.setup()
  return { user, ...render(<CashFlowChart months={MONTHS} currency="EUR" {...props} />) }
}

const figures = (container: HTMLElement) => Array.from(container.querySelectorAll("dd")).map((dd) => dd.textContent)
const chosen = () => screen.getByRole("radio", { checked: true }).getAttribute("aria-label")

describe("CashFlowChart", () => {
  it("starts on the latest month that is over, with exact amounts", () => {
    const { container } = renderChart()
    expect(chosen()).toBe("November 2026: in €0.30, out €0.10, net +€0.20")
    expect(figures(container)).toEqual(["€0.30", "€0.10", "+€0.20"])
  })

  it("shows a month when it is clicked, and says it was picked", async () => {
    const onMonthChange = vi.fn<OnMonthChange>()
    const { user, container } = renderChart({ onMonthChange })
    await user.click(screen.getByRole("radio", { name: /October/ }))
    expect(figures(container)[2]).toBe("+€1,058.36")
    expect(onMonthChange.mock.calls).toEqual([["2026-10"]])
  })

  it("marks a projected month as expected", async () => {
    const { user } = renderChart()
    await user.click(screen.getByRole("radio", { name: /December/ }))
    expect(screen.getByText("Expected")).toBeTruthy()
    expect(chosen()).toBe("December 2026, expected: in €3,240.00, out €3,350.00, net -€110.00")
  })

  it("moves with the arrow keys and stops at the ends", async () => {
    const { user } = renderChart()
    await user.tab()
    await user.keyboard("{ArrowRight}{ArrowRight}")
    expect(chosen()).toContain("December")
    expect(document.activeElement?.getAttribute("aria-label")).toContain("December")
    await user.keyboard("{Home}{ArrowLeft}")
    expect(chosen()).toContain("October")
  })

  it("shows the month under a mouse without choosing it, and not the one under a finger", () => {
    const { container } = renderChart()
    const october = screen.getByRole("radio", { name: /October/ })
    fireEvent.pointerEnter(october, { pointerType: "touch" })
    expect(figures(container)[0]).toBe("€0.30")
    fireEvent.pointerEnter(october, { pointerType: "mouse" })
    expect(figures(container)[0]).toBe("€4,180.00")
    expect(chosen()).toContain("November")
    fireEvent.pointerLeave(screen.getByRole("radiogroup"))
    expect(figures(container)[0]).toBe("€0.30")
  })

  it("does what it's told when controlled", async () => {
    const { user } = renderChart({ month: "2026-10" })
    await user.click(screen.getByRole("radio", { name: /December/ }))
    expect(chosen()).toContain("October")
  })

  it("draws both bars on one scale that starts at zero, and small months as a sliver", () => {
    const { container } = renderChart({
      months: [
        { month: "2026-10", in: "5000", out: "2500" },
        { month: "2026-11", in: "0.01", out: "0" },
      ],
    })
    const bars = Array.from(container.querySelectorAll<HTMLElement>("button span[style*='transform'], button span"))
      .map((bar) => bar.style.transform)
      .filter((transform) => transform.includes("translateY"))
    expect(bars).toEqual(["translateY(50%)", "translateY(98.5%)", "translateY(100%)"])
  })

  it("takes money out with or without its sign", () => {
    const { container } = renderChart({ months: [{ month: "2026-10", in: "10", out: "-4" }] })
    expect(figures(container)[2]).toBe("+€6.00")
  })

  it("grows with the height it's given, rather than spill out of it", () => {
    render(<CashFlowChart months={MONTHS} plotClassName="h-44" />)
    const plot = screen.getByRole("radiogroup").parentElement!
    expect(plot.classList).toContain("h-44")
    expect(plot.classList).not.toContain("h-36")
    // Nothing between it and the component that could keep the old height.
    expect(plot.parentElement!.classList).toContain("@container")
  })

  it("has a placeholder and an empty state", () => {
    const { rerender, container } = renderChart({ months: [], loading: true })
    expect(container.querySelector("[aria-busy]")).toBeTruthy()
    expect(screen.queryByRole("radiogroup")).toBeNull()
    rerender(<CashFlowChart months={[]} />)
    expect(screen.getByText("No money in or out yet.")).toBeTruthy()
  })
})
