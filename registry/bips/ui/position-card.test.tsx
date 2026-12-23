// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import {
  ClosePositionDialog,
  PositionCard,
  positionPnl,
  type ClosePositionDialogProps,
  type Position,
  type PositionCardProps,
} from "./position-card"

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

function renderCard(position: Partial<Position> = {}, props: Partial<PositionCardProps> = {}) {
  const user = userEvent.setup()
  return { user, ...render(<PositionCard position={{ ...LONG, ...position }} {...props} />) }
}

const meter = () => screen.getByRole("meter")
const share = (name: string) => screen.getByRole("radio", { name })
/** What stands next to a label in the dialog. */
const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent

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

  it("asks for the dialog", async () => {
    const onClose = vi.fn<() => void>()
    const { user } = renderCard({}, { onClose })
    await user.click(screen.getByRole("button", { name: "Close position" }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe("ClosePositionDialog", () => {
  type OnConfirm = ClosePositionDialogProps["onConfirm"]

  function renderDialog(position: Partial<Position>, onConfirm: OnConfirm = () => {}) {
    const user = userEvent.setup()
    const onDismiss = vi.fn<() => void>()
    render(<ClosePositionDialog position={{ ...LONG, ...position }} onDismiss={onDismiss} onConfirm={onConfirm} />)
    return { user, onDismiss }
  }

  it("isn't there without a position", () => {
    render(<ClosePositionDialog position={null} onDismiss={() => {}} onConfirm={() => {}} />)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("says what a share comes to", async () => {
    const { user } = renderDialog({})
    expect(screen.getByRole("dialog", { name: "Close ETH-PERP" })).toBeTruthy()
    expect(row("Profit")).toBe("+$76.69")
    expect(row("Back in your balance")).toBe("$495.59")
    await user.click(share("50%"))
    expect(row("You close")).toBe("0.625 ETH")
    expect(row("Back in your balance")).toBe("$247.79")
  })

  it("never takes more than the margin", () => {
    renderDialog({ markPrice: "2000" })
    expect(row("Back in your balance")).toBe("$0.00")
  })

  it("closes once, and waits for that before it goes", async () => {
    const waiting: (() => void)[] = []
    const onConfirm = vi.fn<OnConfirm>(() => new Promise<void>((resolve) => waiting.push(resolve)))
    const { user, onDismiss } = renderDialog({}, onConfirm)
    await user.click(share("25%"))
    await user.click(screen.getByRole("button", { name: "Close 25%" }))
    expect(onConfirm.mock.calls).toEqual([[25, "0.3125"]])
    screen.getByRole("button", { name: "Closing" }).focus()
    await user.keyboard("{Enter}{Escape}")
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onDismiss).not.toHaveBeenCalled()
    await act(async () => waiting[0]())
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it("says so when it didn't close, and keeps the choice", async () => {
    const { user, onDismiss } = renderDialog({}, () => Promise.reject(new Error("busy")))
    await user.click(share("50%"))
    await user.click(screen.getByRole("button", { name: "Close 50%" }))
    expect(screen.getByRole("status").textContent).toBe("It didn't close. The position is as it was.")
    expect(screen.getByRole("button", { name: "Close 50%" })).toBeTruthy()
    expect(onDismiss).not.toHaveBeenCalled()
  })
})
