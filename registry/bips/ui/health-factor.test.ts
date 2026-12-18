import { describe, expect, it } from "vitest"

import { formatHealthFactor } from "./health-factor"

describe("formatHealthFactor", () => {
  it("cuts to two decimals and never rounds up to the liquidation line", () => {
    expect(formatHealthFactor(0.9999)).toBe("0.99")
    expect(formatHealthFactor(1.0999)).toBe("1.09")
    expect(formatHealthFactor(999.999)).toBe("999.99")
  })

  it("keeps decimals that floating point would lose", () => {
    // 1.13 × 100 is 112.999… in floating point.
    expect(formatHealthFactor(1.13)).toBe("1.13")
    expect(formatHealthFactor(1)).toBe("1.00")
    expect(formatHealthFactor(2.5)).toBe("2.50")
  })

  it("reads tiny values as zero, not in exponent notation", () => {
    expect(formatHealthFactor(Number.MIN_VALUE)).toBe("0.00")
    expect(formatHealthFactor(1e-7)).toBe("0.00")
  })

  it("shortens values from 1,000 up", () => {
    expect(formatHealthFactor(1000)).toBe("1K")
    expect(formatHealthFactor(1284113.2)).toBe("1.28M")
  })

  it("reads every way of saying nothing is borrowed as ∞", () => {
    expect(formatHealthFactor(Infinity)).toBe("∞")
    // Aave's utils return -1; Aave's contract returns the largest uint256.
    expect(formatHealthFactor(-1)).toBe("∞")
    expect(formatHealthFactor(1.157920892373162e59)).toBe("∞")
  })

  it("shows a dash while the value is unknown", () => {
    expect(formatHealthFactor(Number.NaN)).toBe("–")
  })
})
