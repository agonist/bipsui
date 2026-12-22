// @vitest-environment jsdom
import * as React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { LeverageSlider, type LeverageSliderProps } from "./leverage-slider"

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

type OnValueChange = (value: number) => void

function Controlled({
  start = 10,
  accept = (value) => value,
  onValueChange,
  ...props
}: Partial<LeverageSliderProps> & { start?: number; accept?: (value: number) => number }) {
  const [value, setValue] = React.useState(start)
  return (
    <LeverageSlider
      {...props}
      value={value}
      onValueChange={(next) => {
        onValueChange?.(next)
        setValue(accept(next))
      }}
    />
  )
}

const format = (price: number) => `€${price}`
const slider = () => screen.getByRole("slider")
const field = () => screen.getByRole<HTMLInputElement>("textbox")

describe("LeverageSlider", () => {
  it("moves by steps with the arrow keys and to the ends with Home and End", async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    slider().focus()
    await user.keyboard("{ArrowRight}")
    expect(slider().getAttribute("aria-valuenow")).toBe("11")
    await user.keyboard("{End}")
    expect(slider().getAttribute("aria-valuenow")).toBe("50")
    await user.keyboard("{Home}{ArrowLeft}")
    expect(slider().getAttribute("aria-valuenow")).toBe("1")
  })

  it("reports max when the app still holds a value above it", async () => {
    const onValueChange = vi.fn<OnValueChange>()
    const user = userEvent.setup()
    render(<LeverageSlider value={80} max={20} onValueChange={onValueChange} />)
    expect(slider().getAttribute("aria-valuenow")).toBe("20")
    slider().focus()
    await user.keyboard("{End}")
    expect(onValueChange).toHaveBeenLastCalledWith(20)
    await user.keyboard("{ArrowLeft}")
    expect(onValueChange).toHaveBeenLastCalledWith(19)
  })

  it("carries on from the app's own value when the app caps what it is given", async () => {
    const onValueChange = vi.fn<OnValueChange>()
    const user = userEvent.setup()
    render(<Controlled start={20} accept={(value) => Math.min(value, 20)} onValueChange={onValueChange} />)
    slider().focus()
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowLeft}")
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([21, 21, 19])
  })

  it("sets exactly the mark clicked, even between two steps, and steps from there onto the grid", async () => {
    const onValueChange = vi.fn<OnValueChange>()
    const user = userEvent.setup()
    render(<Controlled start={1} max={5} marks={[1, 2.5, 5]} onValueChange={onValueChange} />)
    await user.click(screen.getByText("2.5×"))
    expect(onValueChange).toHaveBeenLastCalledWith(2.5)
    await user.keyboard("{ArrowRight}")
    expect(onValueChange).toHaveBeenLastCalledWith(3)
  })

  it("leaves out marks the range doesn't reach, and doesn't pin the last one to the end", () => {
    render(<LeverageSlider value={5} max={30} marks={[1, 10, 20, 50]} onValueChange={() => {}} />)
    expect(screen.queryByText("50×")).toBeNull()
    expect(screen.getByText("20×").style.right).toBe("")
    expect(screen.getByText("1×").style.left).toBe("0px")
  })

  it("changes nothing when the field is left as it was", async () => {
    const onValueChange = vi.fn<OnValueChange>()
    const user = userEvent.setup()
    render(<LeverageSlider value={2.5} marks={[1, 2.5, 5]} onValueChange={onValueChange} />)
    await user.click(field())
    await user.tab()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it("commits a typed value on Enter, caps it at max, and keeps focus in the field", async () => {
    const onValueChange = vi.fn<OnValueChange>()
    const user = userEvent.setup()
    render(<Controlled onValueChange={onValueChange} />)
    await user.click(field())
    await user.keyboard("80{Enter}")
    expect(onValueChange).toHaveBeenLastCalledWith(50)
    expect(field().value).toBe("50")
    expect(document.activeElement).toBe(field())
  })

  it("steps once for a press on + and reports nothing while switched off", () => {
    const onValueChange = vi.fn<OnValueChange>()
    const { rerender } = render(<LeverageSlider value={10} onValueChange={onValueChange} />)
    const increase = screen.getByRole("button", { name: "Increase leverage" })
    fireEvent.pointerDown(increase, { button: 0 })
    fireEvent.pointerUp(window)
    expect(onValueChange.mock.calls).toEqual([[11]])
    rerender(<LeverageSlider value={10} onValueChange={onValueChange} disabled />)
    fireEvent.pointerDown(increase, { button: 0 })
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it("says which way the price has to move", () => {
    const { rerender } = render(<LeverageSlider value={10} side="long" onValueChange={() => {}} />)
    expect(screen.getByText("A drop of less than 10% liquidates the position.")).toBeTruthy()
    rerender(<LeverageSlider value={1} side="short" onValueChange={() => {}} />)
    expect(screen.getByText("A rise of less than 100% liquidates the position.")).toBeTruthy()
    rerender(<LeverageSlider value={1} side="long" onValueChange={() => {}} />)
    expect(screen.getByText(/No leverage/)).toBeTruthy()
  })

  it("reads the liquidation price in the app's own format, and says when it is already past", () => {
    const { rerender } = render(
      <LeverageSlider value={10} liquidationPrice={90} markPrice={100} format={format} onValueChange={() => {}} />
    )
    expect(screen.getByText("Liquidation at €90, 10% below the current price.")).toBeTruthy()
    rerender(
      <LeverageSlider
        value={10}
        side="long"
        liquidationPrice={101}
        markPrice={100}
        format={format}
        onValueChange={() => {}}
      />
    )
    expect(screen.getByText("The current price is already past liquidation, at €101.")).toBeTruthy()
  })

  it("passes ref, id and data attributes to its root", () => {
    const ref = React.createRef<HTMLDivElement>()
    render(<LeverageSlider ref={ref} id="leverage" data-testid="root" value={2} onValueChange={() => {}} />)
    expect(ref.current).toBe(screen.getByTestId("root"))
    expect(ref.current?.id).toBe("leverage")
  })
})
