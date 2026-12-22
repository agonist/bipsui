// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { HoldButton, type HoldButtonProps } from "./hold-button"

beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance", "Date"] }))
afterEach(() => vi.useRealTimers())

function renderButton(props: Partial<HoldButtonProps> = {}) {
  const onConfirm = vi.fn<HoldButtonProps["onConfirm"]>()
  const result = render(
    <HoldButton onConfirm={onConfirm} {...props}>
      Hold to send
    </HoldButton>
  )
  return { ...result, onConfirm, button: screen.getByRole("button") }
}

const pointer = { isPrimary: true, button: 0, pointerId: 1 }

async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

describe("HoldButton", () => {
  it("confirms once, when held to the end", async () => {
    const { button, onConfirm } = renderButton()
    fireEvent.pointerDown(button, pointer)
    await wait(1199)
    expect(onConfirm).not.toHaveBeenCalled()
    await wait(1)
    expect(onConfirm).toHaveBeenCalledTimes(1)
    fireEvent.pointerUp(button, pointer)
    fireEvent.click(button, { detail: 1 })
    await wait(3000)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("does nothing when let go early or when the finger slides off", async () => {
    const { button, onConfirm } = renderButton()
    fireEvent.pointerDown(button, pointer)
    await wait(1000)
    fireEvent.pointerLeave(button, pointer)
    expect(button.dataset.holding).toBeUndefined()
    await wait(5000)
    expect(onConfirm).not.toHaveBeenCalled()
    expect(button.textContent).toContain("Hold to send")
  })

  it("lets go when a finger, which stays tied to the button, moves off it", async () => {
    const { button, onConfirm } = renderButton()
    button.getBoundingClientRect = () => new DOMRect(0, 0, 300, 56)
    fireEvent.pointerDown(button, pointer)
    await wait(500)
    fireEvent.pointerMove(button, { ...pointer, clientX: 180, clientY: 30 })
    expect(button.dataset.holding).toBe("true")
    fireEvent.pointerMove(button, { ...pointer, clientX: 180, clientY: 80 })
    expect(button.dataset.holding).toBeUndefined()
    await wait(5000)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("offers a second press after a short one", async () => {
    const { button, onConfirm } = renderButton()
    const press = () => {
      fireEvent.pointerDown(button, pointer)
      fireEvent.pointerUp(button, pointer)
    }
    press()
    expect(button.textContent).toContain("Press again, or hold")
    await wait(600)
    press()
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("doesn't take a nervous double-click for two presses", async () => {
    const { button, onConfirm } = renderButton()
    for (let count = 0; count < 2; count++) {
      fireEvent.pointerDown(button, pointer)
      fireEvent.pointerUp(button, pointer)
      await wait(120)
    }
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("forgets a first press after a few seconds", async () => {
    const { button, onConfirm } = renderButton()
    fireEvent.click(button, { detail: 0 })
    await wait(4100)
    expect(button.textContent).toContain("Hold to send")
    fireEvent.click(button, { detail: 0 })
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("holds with Space or Enter, without counting key repeats", async () => {
    const { button, onConfirm } = renderButton()
    fireEvent.keyDown(button, { key: " " })
    await wait(600)
    fireEvent.keyDown(button, { key: " ", repeat: true })
    await wait(600)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("confirms from a screen reader, which clicks without holding", async () => {
    const { button, onConfirm } = renderButton()
    fireEvent.click(button, { detail: 0 })
    await wait(800)
    fireEvent.click(button, { detail: 0 })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("waits for the promise, then says it's done, then is ready again", async () => {
    const { button } = renderButton({
      onConfirm: () => new Promise((resolve) => window.setTimeout(resolve, 500)),
      doneLabel: "Sent",
    })
    fireEvent.pointerDown(button, pointer)
    await wait(1200)
    expect(button.textContent).toContain("Sending")
    expect(button.getAttribute("aria-disabled")).toBe("true")
    await wait(500)
    expect(button.textContent).toContain("Sent")
    await wait(1800)
    expect(button.textContent).toContain("Hold to send")
    expect(button.getAttribute("aria-disabled")).toBeNull()
  })

  it("says so when it fails, and clears that on the next try", async () => {
    const { button } = renderButton({ onConfirm: () => Promise.reject(new Error("no")) })
    fireEvent.pointerDown(button, pointer)
    await wait(1200)
    expect(screen.getByRole("status").textContent).toBe("That didn't go through. Try again.")
    fireEvent.click(button, { detail: 0 })
    expect(screen.getByRole("status").textContent).toBe("")
  })

  it("doesn't finish a hold once it is disabled", async () => {
    const { button, onConfirm, rerender } = renderButton()
    fireEvent.pointerDown(button, pointer)
    await wait(600)
    rerender(
      <HoldButton onConfirm={onConfirm} disabled>
        Hold to send
      </HoldButton>
    )
    await wait(2000)
    expect(onConfirm).not.toHaveBeenCalled()
    expect(button.dataset.holding).toBeUndefined()
  })
})
