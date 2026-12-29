// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ChatMessage } from "./chat-message"

beforeEach(() =>
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "performance", "requestAnimationFrame", "cancelAnimationFrame"],
  })
)
afterEach(() => vi.useRealTimers())

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
/** What can be read by now: a word that waits is there, and unseen. */
const seen = (root: HTMLElement) => {
  const copy = root.cloneNode(true) as HTMLElement
  for (const node of copy.querySelectorAll(".sr-only, .opacity-0")) node.remove()
  return copy.textContent.trim()
}

describe("ChatMessage", () => {
  it("shows a message that is already whole at once, as ordinary text", () => {
    const { container } = render(<ChatMessage from="assistant">{"You have **€5**.\n\n- One\n- Two"}</ChatMessage>)
    expect(container.querySelector("strong")?.childNodes).toHaveLength(1)
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["One", "Two"])
  })

  it("shows what a person wrote as they wrote it", () => {
    const { container } = render(<ChatMessage from="person">{"**20** to\nTheo <b>"}</ChatMessage>)
    expect(container.querySelector("strong, b")).toBeNull()
    expect(container.querySelector("p")?.textContent).toBe("**20** to\nTheo <b>")
  })

  it("never turns what a model writes into markup", () => {
    const { container } = render(
      <ChatMessage from="assistant">{"<img src=x onerror=alert(1)> [here](javascript:alert(1))"}</ChatMessage>
    )
    expect(container.querySelector("img, a, script")).toBeNull()
  })

  it("brings words in one after the other, and holds a last one that may not be whole", async () => {
    const { container, rerender } = render(
      <ChatMessage from="assistant" writing>
        Theo has it alre
      </ChatMessage>
    )
    expect(seen(container)).toBe("")
    await wait(1000)
    expect(seen(container)).toBe("Theo has it")
    rerender(
      <ChatMessage from="assistant" writing>
        Theo has it already. You
      </ChatMessage>
    )
    await wait(1000)
    expect(seen(container)).toBe("Theo has it already.")
    rerender(<ChatMessage from="assistant">Theo has it already. You keep the rest.</ChatMessage>)
    await wait(1500)
    expect(seen(container)).toBe("Theo has it already. You keep the rest.")
    // Ordinary text again, in one piece.
    expect(screen.getByText("Theo has it already. You keep the rest.")).toBeTruthy()
  })

  it("isn't far behind a long answer", async () => {
    const long = "word ".repeat(600)
    const { container, rerender } = render(<ChatMessage from="assistant" writing />)
    rerender(<ChatMessage from="assistant">{long}</ChatMessage>)
    await wait(1600)
    expect(seen(container)).toBe(long.trim())
  })

  it("breathes until the first word", () => {
    const { container, rerender } = render(<ChatMessage from="assistant" writing />)
    expect(container.querySelector(".animate-pulse")).toBeTruthy()
    rerender(
      <ChatMessage from="assistant" writing>
        Hello there
      </ChatMessage>
    )
    expect(container.querySelector(".animate-pulse")).toBeNull()
  })

  it("is read out once it is whole, without its marks", () => {
    const { container, rerender } = render(
      <ChatMessage from="assistant" writing>
        You have **€5
      </ChatMessage>
    )
    expect(container.querySelector("[data-announce]")).toBeNull()
    rerender(<ChatMessage from="assistant">You have **€5**.</ChatMessage>)
    expect(container.querySelector("[data-announce]")?.getAttribute("data-announce")).toBe("You have €5.")
  })

  it("shows anything else as it is", () => {
    render(
      <ChatMessage from="assistant">
        <output>A chart</output>
      </ChatMessage>
    )
    expect(screen.getByRole("status").textContent).toBe("A chart")
  })
})
