// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CodeInput, type CodeInputProps } from "./code-input"

type OnValueChange = NonNullable<CodeInputProps["onValueChange"]>
type OnComplete = NonNullable<CodeInputProps["onComplete"]>
type OnResend = NonNullable<CodeInputProps["onResend"]>

const ERROR = "That code didn't work. Check it and try again."

function field() {
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Verification code" })
}

/** What the cells show, in order. They are drawn over the input and hidden from screen readers. */
function cells(container: HTMLElement) {
  return container.querySelector('[aria-hidden="true"]')?.textContent
}

/** The text the field points to with aria-describedby: what a screen reader reads after its name. */
function description(input: HTMLElement) {
  return document.getElementById(input.getAttribute("aria-describedby") ?? "")?.textContent
}

/** What the polite live region announces. */
function announced(container: HTMLElement) {
  return container.querySelector('[aria-live="polite"]')?.textContent
}

/** A promise the test settles by hand, for a check or a resend still on its way. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}

// One second at a time, under fake timers: each tick schedules the next once React has rendered it.
function elapse(seconds: number) {
  for (let second = 0; second < seconds; second++) {
    act(() => {
      vi.advanceTimersByTime(1000)
    })
  }
}

function resendButton() {
  // Matches the label, not the whole name: jsdom has no CSS, so the hidden "Sending" label counts too.
  return screen.getByRole("button", { name: /resend code/i })
}

describe("CodeInput", () => {
  it("is one text field, named for screen readers and open to the one-time-code suggestion", () => {
    const { container, unmount } = render(<CodeInput />)
    expect(within(container).getAllByRole("textbox")).toHaveLength(1)
    expect(field().getAttribute("autocomplete")).toBe("one-time-code")
    expect(field().getAttribute("inputmode")).toBe("numeric")
    unmount()

    render(<CodeInput label="Code from your authenticator app" />)
    expect(screen.getByRole("textbox", { name: "Code from your authenticator app" })).toBeTruthy()
  })

  it("fills the cells in order as digits are typed, with focus staying in the field", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    const { container } = render(<CodeInput onValueChange={onValueChange} />)

    await user.click(field())
    await user.keyboard("4")
    expect(cells(container)).toBe("4")
    await user.keyboard("24")
    expect(cells(container)).toBe("424")
    expect(field().value).toBe("424")
    expect(document.activeElement).toBe(field())
    expect(onValueChange.mock.calls.map(([code]) => code)).toEqual(["4", "42", "424"])
  })

  it("takes only digits in a numeric code, and uppercases letters in an alphanumeric one", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<CodeInput />)
    await user.type(field(), "4a2-b4")
    expect(field().value).toBe("424")
    unmount()

    render(<CodeInput characters="alphanumeric" />)
    await user.type(field(), "ab-12c")
    expect(field().value).toBe("AB12C")
    expect(field().getAttribute("inputmode")).toBe("text")
  })

  it("stops at the code's length", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<OnValueChange>()
    const { container } = render(<CodeInput length={4} onValueChange={onValueChange} />)

    await user.type(field(), "123456")
    expect(field().value).toBe("1234")
    expect(cells(container)).toBe("1234")
    expect(onValueChange.mock.calls.every(([code]) => code.length <= 4)).toBe(true)
  })

  it("Backspace takes the last character back out", async () => {
    const user = userEvent.setup()
    const { container } = render(<CodeInput />)

    await user.type(field(), "4242")
    await user.keyboard("{Backspace}")
    expect(field().value).toBe("424")
    expect(cells(container)).toBe("424")
    await user.keyboard("{Backspace}{Backspace}")
    expect(field().value).toBe("4")
  })

  it("keeps the caret at the end, so a digit typed after moving left still goes in the next cell", async () => {
    const user = userEvent.setup()
    render(<CodeInput />)

    await user.type(field(), "424")
    await user.keyboard("{ArrowLeft}{ArrowLeft}2")
    expect(field().value).toBe("4242")
  })

  it.each([
    ["a bare code", "424242", "424242"],
    ["a spaced code", "482 913", "482913"],
    ["a message containing it", "Your code is 424242", "424242"],
    ["a message with other numbers in it", "Your code is 482 913. It expires in 10 minutes.", "482913"],
  ])("pasting %s fills every cell and checks the code", async (_, text, code) => {
    const user = userEvent.setup()
    const onComplete = vi.fn<OnComplete>()
    const { container } = render(<CodeInput onComplete={onComplete} />)

    await user.click(field())
    await user.paste(text)
    expect(field().value).toBe(code)
    expect(cells(container)).toBe(code)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith(code)
  })

  it("checks a full code with onComplete, holding the field and saying Checking… until it answers", async () => {
    const user = userEvent.setup()
    const check = deferred<boolean | void>()
    const onComplete = vi.fn<OnComplete>(() => check.promise)
    const { container } = render(<CodeInput onComplete={onComplete} />)

    await user.type(field(), "424242")
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith("424242")
    expect(field().getAttribute("aria-busy")).toBe("true")
    expect(description(field())).toBe("Checking…")

    // Read-only while checking: a keystroke can't change the code being checked.
    await user.keyboard("1")
    expect(field().value).toBe("424242")
    expect(onComplete).toHaveBeenCalledTimes(1)

    // Anything but false (or a throw) means right: the demo's check resolves nothing.
    await act(async () => check.resolve(undefined))
    expect(field().getAttribute("aria-busy")).toBeNull()
    expect(field().getAttribute("aria-invalid")).toBeNull()
    expect(description(field())).toBe("Code accepted")
    expect(announced(container)).toBe("Code accepted")
  })

  it.each([
    ["returns false", () => false],
    ["resolves false", async () => false],
    [
      "throws",
      () => {
        throw new Error("Code expired")
      },
    ],
  ])("when onComplete %s, the field is marked invalid and says why", async (_, check) => {
    const user = userEvent.setup()
    const { container } = render(<CodeInput onComplete={check} />)

    await user.type(field(), "123456")
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(description(field())).toBe(ERROR)
    expect(announced(container)).toBe(ERROR)
  })

  it("after a wrong code, the next digit typed starts the code over", async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn<OnComplete>((code) => code === "424242")
    const { container } = render(<CodeInput onComplete={onComplete} errorMessage="Wrong code." />)

    await user.type(field(), "123456")
    expect(description(field())).toBe("Wrong code.")

    await user.keyboard("4")
    expect(field().value).toBe("4")
    expect(cells(container)).toBe("4")
    expect(field().getAttribute("aria-invalid")).toBeNull()
    expect(description(field())).toBe("")

    await user.keyboard("24242")
    expect(onComplete.mock.calls.map(([code]) => code)).toEqual(["123456", "424242"])
    expect(description(field())).toBe("Code accepted")
  })

  it("doesn't check the same code again on a keystroke that leaves it unchanged", async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn<OnComplete>((code) => code === "424242")
    const onValueChange = vi.fn<OnValueChange>()
    render(<CodeInput onComplete={onComplete} onValueChange={onValueChange} />)

    await user.type(field(), "424242")
    expect(description(field())).toBe("Code accepted")
    // A digit past the end, and a letter a numeric code drops.
    await user.keyboard("5a")
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledTimes(6)
    expect(description(field())).toBe("Code accepted")
  })

  describe("resend", () => {
    // RTL's async wrapper waits on a setTimeout that Vitest's fake clock never fires, so
    // user-event hangs here; fireEvent clicks synchronously instead.
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it("counts down before Resend code is offered", () => {
      render(<CodeInput onResend={vi.fn<OnResend>()} resendAfter={90} />)

      expect(screen.getByText("Resend in 1:30")).toBeTruthy()
      expect(screen.queryByRole("button")).toBeNull()
      elapse(1)
      expect(screen.getByText("Resend in 1:29")).toBeTruthy()
      elapse(88)
      expect(screen.getByText("Resend in 0:01")).toBeTruthy()
      elapse(1)
      expect(resendButton()).toBeTruthy()
      expect(screen.queryByText(/Resend in/)).toBeNull()
    })

    it("Resend code calls onResend, clears the cells, says so and counts down again", async () => {
      const onResend = vi.fn<OnResend>()
      const { container } = render(<CodeInput defaultValue="424" onResend={onResend} resendAfter={30} />)
      expect(cells(container)).toBe("424")

      elapse(30)
      fireEvent.click(resendButton())
      await act(async () => {})

      expect(onResend).toHaveBeenCalledTimes(1)
      expect(field().value).toBe("")
      expect(cells(container)).toBe("")
      expect(description(field())).toBe("We sent a new code.")
      expect(document.activeElement).toBe(field())
      expect(screen.getByText("Resend in 0:30")).toBeTruthy()
      elapse(1)
      expect(screen.getByText("Resend in 0:29")).toBeTruthy()
    })

    it("doesn't send twice while a resend is on its way", async () => {
      const sent = deferred<void>()
      const onResend = vi.fn<OnResend>(() => sent.promise)
      render(<CodeInput onResend={onResend} resendAfter={5} />)

      elapse(5)
      const button = resendButton()
      fireEvent.click(button)
      expect(button.getAttribute("aria-disabled")).toBe("true")
      fireEvent.click(button)
      expect(onResend).toHaveBeenCalledTimes(1)

      await act(async () => sent.resolve())
      expect(screen.getByText("Resend in 0:05")).toBeTruthy()
    })
  })
})
