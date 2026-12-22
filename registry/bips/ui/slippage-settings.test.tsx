// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { SlippageSettings, type Slippage, type SlippageSettingsProps } from "./slippage-settings"

type ControlledProps = Omit<SlippageSettingsProps, "value" | "onValueChange"> & { initial: Slippage }

/** Holds the value the way an app does, so the component sees its own changes come back. */
function renderControlled({ initial, ...props }: ControlledProps) {
  const onValueChange = vi.fn<(value: Slippage) => void>()
  function Controlled() {
    const [value, setValue] = React.useState<Slippage>(initial)
    return (
      <SlippageSettings
        {...props}
        value={value}
        onValueChange={(next) => {
          setValue(next)
          onValueChange(next)
        }}
      />
    )
  }
  const { unmount } = render(<Controlled />)
  return { onValueChange, unmount, user: userEvent.setup() }
}

const radio = (name: string) => screen.getByRole("radio", { name })
const checked = () =>
  screen
    .getAllByRole("radio")
    .filter((option) => option.getAttribute("aria-checked") === "true")
    .map((option) => option.textContent)
const customField = () => screen.getByRole("textbox", { name: "Custom slippage, in percent" }) as HTMLInputElement

/** The line under the options, which the group and the custom field name as their description. */
function message() {
  const id = screen.getByRole("radiogroup").getAttribute("aria-describedby") ?? ""
  return document.getElementById(id)?.textContent
}

describe("SlippageSettings", () => {
  it("offers Auto and the presets as a radio group, with Auto only when autoValue is given", () => {
    const { rerender } = render(<SlippageSettings value="auto" onValueChange={() => {}} autoValue={0.5} />)

    const group = screen.getByRole("radiogroup", { name: "Max slippage" })
    expect(group.getAttribute("aria-describedby")).toBe(customField().getAttribute("aria-describedby"))
    expect(screen.getAllByRole("radio").map((option) => option.textContent)).toEqual(["Auto", "0.1%", "0.5%", "1%"])
    expect(checked()).toEqual(["Auto"])

    rerender(<SlippageSettings value={0.5} onValueChange={() => {}} presets={[0.25, 0.5, 2]} />)
    expect(screen.getAllByRole("radio").map((option) => option.textContent)).toEqual(["0.25%", "0.5%", "2%"])
    expect(checked()).toEqual(["0.5%"])
  })

  it("calls onValueChange with the preset or Auto that is clicked", async () => {
    const onValueChange = vi.fn<(value: Slippage) => void>()
    const user = userEvent.setup()
    render(<SlippageSettings value={0.5} onValueChange={onValueChange} autoValue={0.3} />)

    await user.click(radio("1%"))
    await user.click(radio("Auto"))
    await user.click(radio("0.1%"))

    expect(onValueChange.mock.calls).toEqual([[1], ["auto"], [0.1]])
  })

  it("keeps only the checked radio in the tab order, then Tab reaches the custom field", async () => {
    const { user } = renderControlled({ initial: 0.5, autoValue: 0.3 })

    expect(screen.getAllByRole("radio").map((option) => option.tabIndex)).toEqual([-1, -1, 0, -1])

    await user.tab()
    expect(document.activeElement).toBe(radio("0.5%"))
    await user.tab()
    expect(document.activeElement).toBe(customField())
  })

  it("moves the selection and focus with the arrow keys, wrapping at both ends", async () => {
    const { onValueChange, user } = renderControlled({ initial: "auto", autoValue: 0.3 })

    await user.tab()
    expect(document.activeElement).toBe(radio("Auto"))

    await user.keyboard("{ArrowRight}")
    expect(document.activeElement).toBe(radio("0.1%"))
    expect(checked()).toEqual(["0.1%"])
    expect(screen.getAllByRole("radio").map((option) => option.tabIndex)).toEqual([-1, 0, -1, -1])

    await user.keyboard("{ArrowDown}{ArrowDown}")
    expect(document.activeElement).toBe(radio("1%"))
    await user.keyboard("{ArrowRight}")
    expect(document.activeElement).toBe(radio("Auto"))
    await user.keyboard("{ArrowLeft}")
    expect(document.activeElement).toBe(radio("1%"))
    await user.keyboard("{ArrowUp}")
    expect(checked()).toEqual(["0.5%"])

    expect(onValueChange.mock.calls).toEqual([[0.1], [0.5], [1], ["auto"], [1], [0.5]])
  })

  it("selects a typed custom value once it is a positive number", async () => {
    const { onValueChange, user } = renderControlled({ initial: "auto", autoValue: 0.3 })

    await user.type(customField(), "0.75")

    // "0" and "0." are on their way to a value: nothing is picked for them.
    expect(onValueChange.mock.calls).toEqual([[0.7], [0.75]])
    expect(customField().value).toBe("0.75")
    expect(checked()).toEqual([])
    // The group stays reachable by Tab through its first option.
    expect(screen.getAllByRole("radio").map((option) => option.tabIndex)).toEqual([0, -1, -1, -1])
    expect(message()).toBe("The swap stops if the price moves more than this before it goes through.")

    // Leaving the field keeps the custom value.
    await user.tab()
    expect(customField().value).toBe("0.75")
    expect(checked()).toEqual([])
  })

  it("refuses keystrokes past max (50% by default), past two decimals or that are not a number", async () => {
    const { onValueChange, user, unmount } = renderControlled({ initial: 0.5 })

    await user.type(customField(), "51")
    expect(customField().value).toBe("5")

    await user.clear(customField())
    await user.type(customField(), "50.5")
    expect(customField().value).toBe("50.")

    await user.clear(customField())
    await user.type(customField(), "9.999")
    expect(customField().value).toBe("9.99")

    await user.clear(customField())
    await user.type(customField(), "2x")
    expect(customField().value).toBe("2")

    // A comma is read as the decimal mark.
    await user.clear(customField())
    await user.type(customField(), "0,3")
    expect(customField().value).toBe("0.3")

    // "50." and "9." are still 50 and 9: they are reported again, as typed.
    expect(onValueChange.mock.calls).toEqual([[5], [5], [50], [50], [9], [9], [9.9], [9.99], [2], [0.3]])
    unmount()

    const lowMax = renderControlled({ initial: 0.5, max: 10 })
    await lowMax.user.type(customField(), "15")
    expect(customField().value).toBe("1")
    await lowMax.user.clear(customField())
    await lowMax.user.type(customField(), "10")
    expect(customField().value).toBe("10")
  })

  it("goes back to Auto when the custom field is left empty, or to the middle preset when there is no Auto", async () => {
    const withAuto = renderControlled({ initial: 3, autoValue: 0.3 })
    expect(customField().value).toBe("3")
    expect(checked()).toEqual([])

    await withAuto.user.clear(customField())
    expect(withAuto.onValueChange).not.toHaveBeenCalled()
    await withAuto.user.tab()
    expect(withAuto.onValueChange.mock.calls).toEqual([["auto"]])
    expect(checked()).toEqual(["Auto"])
    expect(customField().value).toBe("")
    withAuto.unmount()

    // Left at zero counts as empty.
    const withoutAuto = renderControlled({ initial: 3 })
    await withoutAuto.user.clear(customField())
    await withoutAuto.user.type(customField(), "0")
    await withoutAuto.user.tab()
    expect(withoutAuto.onValueChange.mock.calls).toEqual([[0.5]])
    expect(checked()).toEqual(["0.5%"])
    expect(customField().value).toBe("")
  })

  it("shows a typed value that equals a preset as that preset once the field is left", async () => {
    const { onValueChange, user } = renderControlled({ initial: "auto", autoValue: 0.3 })

    await user.type(customField(), "1")
    expect(onValueChange.mock.calls).toEqual([[1]])
    // While the field has focus, it holds the selection.
    expect(checked()).toEqual([])

    await user.tab()
    expect(customField().value).toBe("")
    expect(checked()).toEqual(["1%"])
  })

  it("follows a value set from outside, such as a saved setting", () => {
    const { rerender } = render(<SlippageSettings value={0.5} onValueChange={() => {}} />)
    expect(customField().value).toBe("")

    rerender(<SlippageSettings value={2.5} onValueChange={() => {}} />)
    expect(customField().value).toBe("2.5")
    expect(checked()).toEqual([])

    rerender(<SlippageSettings value={1} onValueChange={() => {}} />)
    expect(customField().value).toBe("")
    expect(checked()).toEqual(["1%"])
  })

  it("says what Auto picks, and warns below 0.05% only for a value the person chose", () => {
    const { rerender } = render(<SlippageSettings value="auto" onValueChange={() => {}} autoValue={0.5} />)
    expect(message()).toBe("Auto picks 0.5% for this trade.")

    rerender(<SlippageSettings value="auto" onValueChange={() => {}} autoValue={0.01} />)
    expect(message()).toBe("Auto picks 0.01% for this trade.")

    rerender(<SlippageSettings value={0.01} onValueChange={() => {}} autoValue={0.5} />)
    expect(message()).toBe("Below 0.05%, the swap may not go through.")

    rerender(<SlippageSettings value={0.05} onValueChange={() => {}} autoValue={0.5} />)
    expect(message()).toBe("The swap stops if the price moves more than this before it goes through.")
  })

  it("says how much less you could receive above 1%, for Auto too", () => {
    const { rerender } = render(<SlippageSettings value={1} onValueChange={() => {}} />)
    expect(message()).toBe("The swap stops if the price moves more than this before it goes through.")

    rerender(<SlippageSettings value={1.25} onValueChange={() => {}} />)
    expect(message()).toBe("You could receive up to 1.25% less than quoted.")

    rerender(<SlippageSettings value={12} onValueChange={() => {}} />)
    expect(message()).toBe("You could receive up to 12% less than quoted.")

    rerender(<SlippageSettings value="auto" onValueChange={() => {}} autoValue={3} />)
    expect(message()).toBe("You could receive up to 3% less than quoted.")
  })

  it("announces warnings to screen readers, but not the explanations", () => {
    const { container, rerender } = render(<SlippageSettings value="auto" onValueChange={() => {}} autoValue={0.5} />)
    const live = container.querySelector('[aria-live="polite"]')
    expect(live?.textContent).toBe("")

    rerender(<SlippageSettings value={0.5} onValueChange={() => {}} autoValue={0.5} />)
    expect(live?.textContent).toBe("")

    rerender(<SlippageSettings value={0.01} onValueChange={() => {}} autoValue={0.5} />)
    expect(live?.textContent).toBe("Below 0.05%, the swap may not go through.")

    rerender(<SlippageSettings value={7.5} onValueChange={() => {}} autoValue={0.5} />)
    expect(live?.textContent).toBe("You could receive up to 7.5% less than quoted.")
  })

  it("keeps Auto while what it picks isn't known yet", async () => {
    const { user } = renderControlled({ initial: "auto", autoValue: null })
    expect(checked()).toEqual(["Auto"])
    expect(message()).toBe("Auto picks the slippage once the swap has a price.")
    await user.click(radio("0.5%"))
    expect(radio("Auto")).toBeDefined()
  })

  it("can edit a saved value with more decimals than it takes", async () => {
    const { user } = renderControlled({ initial: 0.1234 })
    await user.type(customField(), "{Backspace}")
    expect(customField().value).toBe("0.12")
  })

  it("can be switched off", async () => {
    const { user, onValueChange } = renderControlled({ initial: 0.5, disabled: true })
    await user.click(radio("1%"))
    await user.type(customField(), "3")
    expect(onValueChange).not.toHaveBeenCalled()
  })
})
