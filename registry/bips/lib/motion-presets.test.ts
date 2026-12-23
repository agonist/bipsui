// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest"

import { fromKeyboard } from "./motion-presets"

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
