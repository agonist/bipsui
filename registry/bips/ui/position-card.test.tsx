// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { PositionCard, positionPnl, type Position, type PositionCardProps } from "./position-card"

const LONG: Position = {
  market: "ETH-PERP",
  side: "long",
  leverage: 10,
  size: "1.25",
  baseSymbol: "ETH",
  entryPrice: "3351.20",
  markPrice: "3412.55",
  margin: "418.90",
  liquidationPrice: "3049.60",
}

type OnClose = NonNullable<PositionCardProps["onClose"]>

function renderCard(position: Partial<Position> = {}, props: Partial<PositionCardProps> = {}) {
  const user = userEvent.setup()
  return { user, ...render(<PositionCard position={{ ...LONG, ...position }} {...props} />) }
}

const meter = () => screen.getByRole("meter")

describe("positionPnl", () => {
  it("is what the price moved, times the size", () => {
    expect(positionPnl(LONG)).toEqual({ pnl: "76.6875", roe: expect.closeTo(18.307, 3) })
  })

  it("is the other way round for a short", () => {
    expect(positionPnl({ ...LONG, side: "short" }).pnl).toBe("-76.6875")
  })

  it("counts the funding", () => {
    expect(positionPnl({ ...LONG, funding: "-1.84" }).pnl).toBe("74.8475")
  })

  it("keeps every digit of a huge size at a tiny price", () => {
    const { pnl } = positionPnl({
      ...LONG,
      side: "short",
      size: "48203113402.512345678901234567",
      entryPrice: "0.0000184",
      markPrice: "0.0000187",
    })
    expect(pnl).toBe("-14460.9340207537037036703703701")
  })

  it("has no percentage without a margin", () => {
    expect(positionPnl({ ...LONG, margin: "0" }).roe).toBeNaN()
  })
})

describe("PositionCard", () => {
  it("shows the profit with its sign and the percentage of the margin", () => {
    const { container } = renderCard()
    expect(container.textContent).toContain("+$76.69")
    expect(container.textContent).toContain("+18.31%")
  })

  it("doesn't call a loss under a cent nothing", () => {
    const { container } = renderCard({ size: "0.0001", markPrice: "3351.10" })
    expect(container.textContent).toContain(">-$0.01")
  })

  it.each([
    // At entry or better the bar is full.
    ["3412.55", "scaleX(1)", "10.64% away from liquidation at $3,049.60"],
    ["3200.40", "scaleX(0.5)", "4.71% away from liquidation at $3,049.60"],
    ["3080", "scaleX(0.1008)", "0.99% away from liquidation at $3,049.60, close to liquidation"],
    ["3000", "scaleX(0)", "0.00% away from liquidation at $3,049.60, close to liquidation"],
  ])("measures the way left to liquidation at %s", (markPrice, transform, words) => {
    renderCard({ markPrice })
    expect((meter().firstElementChild as HTMLElement).style.transform).toBe(transform)
    expect(meter().getAttribute("aria-valuetext")).toBe(words)
  })

  it("empties the same way for a short", () => {
    renderCard({ side: "short", entryPrice: "3000", liquidationPrice: "3300", markPrice: "3150" })
    expect((meter().firstElementChild as HTMLElement).style.transform).toBe("scaleX(0.5)")
  })

  it("warns when liquidation is a small move away, whatever is left of the way", () => {
    renderCard({ side: "short", entryPrice: "100", liquidationPrice: "101", markPrice: "100.2" })
    expect(meter().getAttribute("aria-valuetext")).toContain("close to liquidation")
  })

  it("has no bar without a liquidation price and no button without onClose", () => {
    renderCard({ liquidationPrice: undefined })
    expect(screen.queryByRole("meter")).toBeNull()
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("closes a share of it, and waits for that", async () => {
    const waiting: (() => void)[] = []
    const onClose = vi.fn<OnClose>(() => new Promise<void>((resolve) => waiting.push(resolve)))
    const { user } = renderCard({}, { onClose })
    await user.click(screen.getByRole("button", { name: "Close position" }))
    await user.click(screen.getByRole("radio", { name: "25%" }))
    await user.click(screen.getByRole("button", { name: "Close 25%" }))
    expect(onClose.mock.calls).toEqual([[25, "0.3125"]])
    const busy = screen.getByRole("button", { name: "Closing" })
    await user.click(busy)
    expect(onClose).toHaveBeenCalledTimes(1)
    await act(async () => waiting[0]())
    expect(screen.getByRole("button", { name: "Close position" }).getAttribute("aria-expanded")).toBe("false")
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close position" }))
  })

  it("says so when it didn't close, and keeps the choice", async () => {
    const { user } = renderCard({}, { onClose: () => Promise.reject(new Error("busy")) })
    await user.click(screen.getByRole("button", { name: "Close position" }))
    await user.click(screen.getByRole("radio", { name: "50%" }))
    await user.click(screen.getByRole("button", { name: "Close 50%" }))
    expect(screen.getByRole("status").textContent).toBe("It didn't close. The position is as it was.")
    expect(screen.getByRole("button", { name: "Close 50%" })).toBeTruthy()
  })
})
