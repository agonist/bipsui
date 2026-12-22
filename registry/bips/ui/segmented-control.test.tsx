// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { SegmentedControl } from "./segmented-control"

const SIDES = [
  { value: "buy", label: "Buy", tone: "positive" },
  { value: "sell", label: "Sell", tone: "negative" },
] as const

function Side({ onChange, ...props }: { onChange?: (side: string) => void; disabled?: boolean; name?: string }) {
  const [side, setSide] = React.useState<"buy" | "sell">("buy")
  return (
    <SegmentedControl
      {...props}
      aria-label="Side"
      options={SIDES}
      value={side}
      onValueChange={(next) => {
        setSide(next)
        onChange?.(next)
      }}
    />
  )
}

const checked = () => screen.getAllByRole<HTMLInputElement>("radio").map((radio) => radio.checked)

describe("SegmentedControl", () => {
  it("is a named group with one choice", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn<(side: string) => void>()
    render(<Side onChange={onChange} />)
    expect(screen.getByRole("radiogroup", { name: "Side" })).toBeDefined()
    expect(checked()).toEqual([true, false])

    await user.click(screen.getByText("Sell"))
    expect(onChange).toHaveBeenCalledExactlyOnceWith("sell")
    expect(checked()).toEqual([false, true])
  })

  it("moves with the arrow keys, from one Tab stop", async () => {
    const user = userEvent.setup()
    render(<Side />)
    await user.tab()
    await user.keyboard("{ArrowRight}")
    expect(checked()).toEqual([false, true])
    await user.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it("can't be changed while disabled, whole or in part", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn<(side: string) => void>()
    const { rerender } = render(<Side onChange={onChange} disabled />)
    await user.click(screen.getByText("Sell"))
    rerender(
      <SegmentedControl
        options={[SIDES[0], { ...SIDES[1], disabled: true }]}
        value="buy"
        onValueChange={onChange}
        aria-label="Side"
      />
    )
    await user.click(screen.getByText("Sell"))
    expect(onChange).not.toHaveBeenCalled()
  })

  it("goes along with a form under its name", () => {
    const { container } = render(
      <form>
        <Side name="side" />
      </form>
    )
    expect(new FormData(container.querySelector("form")!).get("side")).toBe("buy")
  })

  it("draws no highlight for a value that isn't an option", () => {
    const { container } = render(
      <SegmentedControl options={SIDES} value={"short" as "buy"} onValueChange={() => {}} aria-label="Side" />
    )
    expect(container.querySelector("[aria-hidden]")).toBeNull()
    expect(checked()).toEqual([false, false])
  })
})
