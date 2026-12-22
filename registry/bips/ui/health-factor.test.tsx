// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { HealthFactor, formatHealthFactor } from "./health-factor"

describe("formatHealthFactor", () => {
  it("cuts to two decimals, so nothing below 1 reads 1.00", () => {
    expect(formatHealthFactor(0.999)).toBe("0.99")
    expect(formatHealthFactor(1.846)).toBe("1.84")
    expect(formatHealthFactor(2)).toBe("2.00")
  })

  it("shortens large values without rounding up", () => {
    expect(formatHealthFactor(1999.999)).toBe("1.99K")
  })

  it("reads the ways protocols say nothing is borrowed as ∞, and anything else below zero as unknown", () => {
    expect(formatHealthFactor(Infinity)).toBe("∞")
    expect(formatHealthFactor(-1)).toBe("∞")
    expect(formatHealthFactor(1.157920892373162e59)).toBe("∞")
    expect(formatHealthFactor(-0.4)).toBe("–")
    expect(formatHealthFactor(Number.NaN)).toBe("–")
  })
})

const meter = () => screen.getByRole("meter")

describe("HealthFactor", () => {
  it("names the risk by the thresholds", () => {
    const { rerender } = render(<HealthFactor value={1.05} />)
    expect(screen.getByRole("status").textContent).toBe("High risk")
    rerender(<HealthFactor value={1.8} />)
    expect(screen.getByRole("status").textContent).toBe("Medium risk")
    rerender(<HealthFactor value={1.8} thresholds={{ danger: 1.2, safe: 1.5 }} />)
    expect(screen.getByRole("status").textContent).toBe("Low risk")
    rerender(<HealthFactor value={0.98} />)
    expect(screen.getByRole("status").textContent).toBe("Can be liquidated now")
  })

  it("shows the value after the action, and reads both", () => {
    render(<HealthFactor value={2.4} next={0.9} />)
    expect(meter().getAttribute("aria-valuetext")).toBe("2.40, 0.90 after this, Can be liquidated after this")
  })

  it("says the risk once on screen", () => {
    render(<HealthFactor value={1.05} />)
    expect(screen.getAllByText("High risk")).toHaveLength(1)
  })

  it("shows a dash and no meter for a value that isn't known", () => {
    render(<HealthFactor value={Number.NaN} />)
    expect(screen.queryByRole("meter")).toBeNull()
    expect(screen.getByText("–")).toBeTruthy()
    expect(screen.getByRole("status").textContent).toBe("")
  })

  it("keeps its three zones when both thresholds sit at the same point", () => {
    const { container } = render(<HealthFactor value={2} thresholds={{ danger: 1, safe: 1 }} />)
    expect(container.querySelector('[role="meter"]')?.children).toHaveLength(3)
  })

  it("passes ref and data attributes to its root", () => {
    const ref = React.createRef<HTMLDivElement>()
    render(<HealthFactor ref={ref} data-testid="root" value={2} />)
    expect(ref.current).toBe(screen.getByTestId("root"))
  })
})
