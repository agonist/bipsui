// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest"

import { fromKeyboard, revealMotion } from "./motion-presets"

describe("revealMotion", () => {
  it("opens and closes by height, a little quicker on the way out", () => {
    const { initial, animate, variants } = revealMotion(false, false)
    const gone = variants.gone(false)
    expect(initial).toEqual({ opacity: 0, height: 0 })
    expect(gone).toMatchObject({ opacity: 0, height: 0, pointerEvents: "none" })
    expect(gone.transition.duration).toBeLessThan(animate.transition.duration as number)
  })

  it("only fades under reduced motion", () => {
    const { initial, variants } = revealMotion(true, false)
    expect(initial).toEqual({ opacity: 0 })
    expect(variants.gone(false)).not.toHaveProperty("height")
  })

  it("does without from the keyboard, whichever way it was opened", () => {
    expect(revealMotion(false, true).initial).toBe(false)
    expect(revealMotion(false, false).variants.gone(true).transition).toEqual({ duration: 0 })
  })
})

describe("fromKeyboard", () => {
  it("goes by whether the focus shows", () => {
    const button = document.body.appendChild(document.createElement("button"))
    button.focus()
    const matches = vi.spyOn(button, "matches").mockReturnValue(true)
    expect(fromKeyboard()).toBe(true)
    expect(matches).toHaveBeenCalledWith(":focus-visible")
    matches.mockReturnValue(false)
    expect(fromKeyboard()).toBe(false)
  })
})
