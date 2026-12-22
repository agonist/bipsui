// @vitest-environment jsdom
import { render, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { RollingNumber } from "./rolling-number"

describe("RollingNumber", () => {
  it("fades its colour only when it flashes, so an inherited colour changes with the parent", () => {
    const { container, rerender } = render(<RollingNumber value={12} />)
    const root = container.firstElementChild as HTMLElement
    expect(root.className).not.toContain("transition-colors")

    rerender(<RollingNumber value={12} flash />)
    expect(root.className).toContain("transition-colors")
  })

  it("shows a value that can't be worked out instead of looping", () => {
    const { container, rerender } = render(<RollingNumber value={0 / 0} format={() => "–"} />)
    expect(container.querySelector(".sr-only")?.textContent).toBe("–")
    rerender(<RollingNumber value="1,234.50" />)
    expect(container.querySelector(".sr-only")?.textContent).toBe("1,234.50")
  })

  it("keeps its digits left to right, and out of a copied selection", () => {
    const { container } = render(<RollingNumber value={1234.56} />)
    const digits = container.querySelector("[aria-hidden]") as HTMLElement
    expect(digits.getAttribute("dir")).toBe("ltr")
    expect(digits.className).toContain("select-none")
  })

  it("leaves a right-to-left amount in one piece", () => {
    const { container } = render(<RollingNumber value="1234.5" format={() => "١٬٢٣٤٫٥٠ ج.م."} />)
    const digits = container.querySelector("[aria-hidden]") as HTMLElement
    expect(digits.hasAttribute("dir")).toBe(false)
    expect(digits.children).toHaveLength(1)
  })

  describe("under reduced motion", () => {
    beforeEach(() => {
      vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
          ({
            matches: query === "(prefers-reduced-motion: reduce)",
            media: query,
            onchange: null,
            addEventListener() {},
            removeEventListener() {},
            addListener() {},
            removeListener() {},
            dispatchEvent: () => false,
          }) as MediaQueryList
      )
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it("crossfades a digit that changes in place instead of rolling it", async () => {
      const { container, rerender } = render(<RollingNumber value={12} />)
      const digits = container.querySelector("[aria-hidden]") as HTMLElement

      rerender(<RollingNumber value={13} />)

      // No rolling column of 0–9 behind any digit.
      expect(digits.textContent).not.toContain("0123456789")
      // The new digit fades in from transparent.
      const entering = [...digits.querySelectorAll("span")].filter(
        (node) => node.textContent === "3" && node.children.length === 0
      )
      expect(entering).toHaveLength(1)
      expect(Number(entering[0].style.opacity)).toBeLessThan(1)
      // Once the old digit has faded out, only the new value is left.
      await waitFor(() => expect(digits.textContent).toBe("13"))
    })
  })
})
