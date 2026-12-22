// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { GasSelector, type GasOption } from "./gas-selector"

const OPTIONS: GasOption[] = [
  { id: "slow", label: "Slow", feeUsd: 0.84, gwei: 12, eta: "~5 min" },
  { id: "normal", label: "Normal", feeUsd: 1.12, gwei: 16, eta: "~1 min" },
  { id: "fast", label: "Fast", feeUsd: 1.68, gwei: 24, eta: "~12 sec" },
]

function Controlled() {
  const [value, setValue] = React.useState("normal")
  return <GasSelector options={OPTIONS} value={value} onValueChange={setValue} />
}

describe("GasSelector", () => {
  it("fades the label colour for a click, and changes it at once for the arrow keys, as the highlight does", async () => {
    const user = userEvent.setup()
    render(<Controlled />)

    await user.click(screen.getByRole("radio", { name: /Slow/ }))
    expect(screen.getByText("Slow").className).toContain("transition-colors")

    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("radio", { name: /Normal/ }).getAttribute("aria-checked")).toBe("true")
    expect(screen.getByText("Normal").className).not.toContain("transition-colors")
  })

  it("checks nothing for a value it doesn't have, and stays reachable by Tab", async () => {
    const user = userEvent.setup()
    render(<GasSelector options={OPTIONS} value={null} onValueChange={() => {}} />)
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("aria-checked"))).toEqual([
      "false",
      "false",
      "false",
    ])
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: /Slow/ }))
  })

  it("can be switched off", async () => {
    const onValueChange = vi.fn<(id: string) => void>()
    const user = userEvent.setup()
    render(<GasSelector options={OPTIONS} value="slow" onValueChange={onValueChange} disabled />)
    await user.click(screen.getByRole("radio", { name: /Fast/ }))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})
