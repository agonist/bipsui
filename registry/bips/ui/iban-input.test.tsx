// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi, type Mock } from "vitest"

import { IbanInput, type IbanInputProps } from "./iban-input"

type OnValueChange = NonNullable<IbanInputProps["onValueChange"]>

// The docs' example: a German IBAN whose check digits match.
const DE = "DE89370400440532013000"
const DE_GROUPED = "DE89 3704 0044 0532 0130 00"
const MISTYPED = "This IBAN doesn't check out. Look for a mistyped character."

function field() {
  return screen.getByRole<HTMLInputElement>("textbox", { name: "IBAN" })
}

/** The text the field points to with aria-describedby: what a screen reader reads after its name. */
function description(input: HTMLElement) {
  return document.getElementById(input.getAttribute("aria-describedby") ?? "")?.textContent
}

/** What the polite live region announces. */
function announced(container: HTMLElement) {
  return container.querySelector('[aria-live="polite"]')?.textContent
}

function lastCall(onValueChange: Mock<OnValueChange>) {
  const call = onValueChange.mock.calls.at(-1)
  if (!call) throw new Error("onValueChange wasn't called")
  return call
}

describe("IbanInput", () => {
  it("groups the characters in fours and uppercases them as they are typed", async () => {
    const user = userEvent.setup()
    render(<IbanInput />)

    await user.type(field(), "de893")
    expect(field().value).toBe("DE89 3")
    await user.type(field(), "70400440532013000")
    expect(field().value).toBe(DE_GROUPED)
  })

  it("gives onValueChange the IBAN without spaces and what it found out about it", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    render(<IbanInput onValueChange={onValueChange} />)

    // Spaces typed by hand change nothing, so they don't call it.
    await user.type(field(), "de89 3704 0044 0532 0130 00")
    expect(onValueChange).toHaveBeenCalledTimes(22)
    expect(onValueChange.mock.calls[3]).toEqual([
      "DE89",
      { iban: "DE89", country: "DE", countryName: "Germany", status: "incomplete", valid: false },
    ])
    expect(lastCall(onValueChange)).toEqual([
      DE,
      { iban: DE, country: "DE", countryName: "Germany", status: "complete", valid: true },
    ])
  })

  it("names the country and counts toward its length while it is typed", async () => {
    const user = userEvent.setup()
    const { container, unmount } = render(<IbanInput />)

    await user.type(field(), "DE8937")
    expect(description(field())).toBe("Germany · 6 of 22 characters")
    // Screen readers aren't told the count on every keystroke.
    expect(announced(container)).toBe("")
    unmount()

    render(<IbanInput locale="fr-FR" defaultValue="DE8937" />)
    expect(description(field())).toBe("Allemagne · 6 of 22 characters")
  })

  it("a valid IBAN checks out, and the same IBAN with one digit changed doesn't", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    const { container } = render(<IbanInput onValueChange={onValueChange} />)

    await user.type(field(), DE)
    expect(field().getAttribute("aria-invalid")).toBeNull()
    expect(description(field())).toBe("Germany")
    expect(announced(container)).toBe("Germany IBAN checks out")

    await user.keyboard("{Backspace}1")
    expect(field().value).toBe("DE89 3704 0044 0532 0130 01")
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(description(field())).toBe(MISTYPED)
    expect(announced(container)).toBe(MISTYPED)
    expect(lastCall(onValueChange)[1]).toMatchObject({ status: "invalid", valid: false })
  })

  it.each([
    ["spaced and lowercase", "de89 3704 0044 0532 0130 00", DE, DE_GROUPED],
    ["dashed", "DE89-3704-0044-0532-0130-00", DE, DE_GROUPED],
    [
      'with "IBAN:" in front, as on a statement',
      "IBAN: FR76 3000 6000 0112 3456 7890 189",
      "FR7630006000011234567890189",
      "FR76 3000 6000 0112 3456 7890 189",
    ],
  ])("pasting an IBAN %s fills the field in groups of four", async (_, text, iban, shown) => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    render(<IbanInput onValueChange={onValueChange} />)

    await user.click(field())
    await user.paste(text)
    expect(field().value).toBe(shown)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(lastCall(onValueChange)[0]).toBe(iban)
    expect(lastCall(onValueChange)[1].valid).toBe(true)
  })

  it("stops typing at the country's length", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    render(<IbanInput onValueChange={onValueChange} />)

    await user.type(field(), `${DE}1`)
    expect(field().value).toBe(DE_GROUPED)
    // In the middle too: after "DE89 ".
    await user.type(field(), "1", { initialSelectionStart: 5, initialSelectionEnd: 5 })
    expect(field().value).toBe(DE_GROUPED)
    expect(onValueChange).toHaveBeenCalledTimes(22)
  })

  it("takes a paste that runs past the country's length, and says how long it should be", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    const { unmount } = render(<IbanInput onValueChange={onValueChange} />)

    await user.click(field())
    await user.paste(`${DE_GROUPED}99`)
    expect(field().value).toBe(`${DE_GROUPED}99`)
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(description(field())).toBe("IBANs from Germany have 22 characters. This one has 24.")
    expect(lastCall(onValueChange)[1]).toMatchObject({ status: "too-long", valid: false })
    unmount()

    // Never more than 34 characters, the longest IBAN anywhere.
    render(<IbanInput onValueChange={onValueChange} />)
    await user.click(field())
    await user.paste(`DE89${"1".repeat(40)}`)
    expect(lastCall(onValueChange)[0]).toHaveLength(34)
  })

  it("refuses keystrokes that can't start an IBAN", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    render(<IbanInput onValueChange={onValueChange} />)

    // A digit where the country goes, then a letter where the check digits go.
    await user.type(field(), "1d1e8x")
    expect(field().value).toBe("DE8")
    expect(onValueChange.mock.calls.map(([iban]) => iban)).toEqual(["D", "DE", "DE8"])
  })

  it("lets Backspace remove a country letter, and says what is wrong until it is put right", async () => {
    const user = userEvent.setup()
    render(<IbanInput defaultValue="DR76 3000" />)

    await user.click(field())
    field().setSelectionRange(1, 1)
    await user.keyboard("{Backspace}")
    expect(field().value).toBe("R763 000")
    expect(field().getAttribute("aria-invalid")).toBe("true")

    await user.keyboard("F")
    expect(field().value).toBe("FR76 3000")
    expect(field().getAttribute("aria-invalid")).toBeNull()
  })

  it("only calls a short IBAN too short once the field is left", async () => {
    const user = userEvent.setup()
    render(<IbanInput />)

    await user.type(field(), "DE8937")
    expect(field().getAttribute("aria-invalid")).toBeNull()

    await user.tab()
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(description(field())).toBe("IBANs from Germany have 22 characters. This one has 6.")

    await user.click(field())
    expect(field().getAttribute("aria-invalid")).toBeNull()
    expect(description(field())).toBe("Germany · 6 of 22 characters")
  })

  it("says so as soon as a country code is typed that doesn't use IBANs", async () => {
    const user = userEvent.setup()
    render(<IbanInput />)

    await user.type(field(), "US")
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(description(field())).toBe("US isn't a country that uses IBANs.")
  })

  it("with countries, refuses any other country as soon as its code is typed", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    render(<IbanInput countries={["FR", "BE"]} onValueChange={onValueChange} />)

    await user.type(field(), "DE")
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(description(field())).toBe("Payments to Germany aren't available.")

    // A well-formed IBAN from that country still isn't valid.
    await user.type(field(), DE.slice(2))
    expect(lastCall(onValueChange)[1]).toMatchObject({ country: "DE", status: "complete", valid: false })
  })

  it("keeps the caret beside the character edited when the groups shift", async () => {
    const user = userEvent.setup()
    // The German IBAN with its fifth character, a 3, left out.
    const { unmount } = render(<IbanInput defaultValue="DE8970400440532013000" />)
    expect(field().value).toBe("DE89 7040 0440 5320 1300 0")

    await user.type(field(), "3", { initialSelectionStart: 5, initialSelectionEnd: 5 })
    expect(field().value).toBe(DE_GROUPED)
    expect(field().selectionStart).toBe(6)
    unmount()

    // Backspace just after a space deletes the character before it, not the space.
    render(<IbanInput defaultValue="DE89 3704" />)
    await user.type(field(), "{Backspace}", { initialSelectionStart: 5, initialSelectionEnd: 5 })
    expect(field().value).toBe("DE83 704")
    expect(field().selectionStart).toBe(3)
  })

  it("shows a problem the app found and marks the field invalid, even for a valid IBAN", () => {
    const { container } = render(<IbanInput defaultValue={DE} error="This account can't receive payments." />)

    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(description(field())).toBe("This account can't receive payments.")
    expect(announced(container)).toBe("This account can't receive payments.")
  })

  it("takes a whole IBAN out of a pasted line, in place of what was there", async () => {
    const user = userEvent.setup()
    render(<IbanInput defaultValue="DE89" />)
    await user.click(field())
    await user.paste("Transfer to FR76 3000 6000 0112 3456 7890 189 by Friday")
    expect(field().value).toBe("FR76 3000 6000 0112 3456 7890 189")
  })

  it("takes a paste that can't be an IBAN and says what is wrong, rather than doing nothing", async () => {
    const user = userEvent.setup()
    render(<IbanInput />)
    await user.click(field())
    await user.paste("ZZ12 3456")
    expect(field().value).toBe("ZZ12 3456")
    expect(field().getAttribute("aria-invalid")).toBe("true")
  })

  it("submits without spaces, and goes back to its start when the form is reset", async () => {
    const user = userEvent.setup()
    const { container } = render(
      <form>
        <IbanInput name="iban" />
        <button type="reset">Reset</button>
      </form>
    )
    const data = () => new FormData(container.querySelector("form") as HTMLFormElement).get("iban")
    await user.type(field(), "DE8937040044")
    expect(data()).toBe("DE8937040044")
    await user.click(screen.getByRole("button", { name: "Reset" }))
    expect(field().value).toBe("")
    expect(data()).toBe("")
  })

  it("gives its ref the input", () => {
    const ref = React.createRef<HTMLInputElement>()
    render(<IbanInput ref={ref} />)
    expect(ref.current).toBe(field())
  })
})
