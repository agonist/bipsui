import * as React from "react"
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ChatActivity } from "./chat-activity"
import { ChatMessage } from "./chat-message"
import { ChatSuggestions } from "./chat-suggestions"
import { ChatThread } from "./chat-thread"

/** jsdom lays nothing out: every message is 100 pixels tall here, in a window of 300. */
const VIEW = 300
const ROW = 100
beforeEach(() => {
  const index = (node: HTMLElement) => Array.from(node.parentElement?.children ?? []).indexOf(node)
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(VIEW)
  vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
    return 20 + index(this) * ROW
  })
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    if (!this.style.minHeight && !this.parentElement?.matches("[role=log]")) return ROW
    return Math.max(this.children.length * ROW + 20, Number.parseInt(this.style.minHeight || "0", 10), VIEW)
  })
})
afterEach(() => vi.restoreAllMocks())

const ask = (id: number) => (
  <ChatMessage key={`q${id}`} from="person">
    {`Question ${id}`}
  </ChatMessage>
)
const answer = (id: number) => <ChatMessage key={`a${id}`} from="assistant">{`Answer ${id}`}</ChatMessage>
const log = () => screen.getByRole("log", { name: "Conversation" })
const back = () => screen.getByLabelText("Go to the latest message")

describe("ChatThread", () => {
  it("shows what to say when there is nothing yet", () => {
    const { rerender } = render(<ChatThread empty="Hello">{[]}</ChatThread>)
    expect(screen.getByText("Hello")).toBeTruthy()
    rerender(<ChatThread empty="Hello">{ask(1)}</ChatThread>)
    expect(screen.queryByText("Hello")).toBeNull()
  })

  it("opens a conversation from before at its end, with no room kept", () => {
    render(<ChatThread>{[ask(1), answer(1), ask(2), answer(2)]}</ChatThread>)
    expect(log().scrollTop).toBe(4 * ROW + 20 - VIEW)
    expect((log().firstElementChild as HTMLElement).style.minHeight).toBe("")
  })

  it("takes a new question to the top, and keeps it there while the answer comes", () => {
    const before = [ask(1), answer(1), answer(2), answer(3)]
    const { rerender } = render(<ChatThread>{before}</ChatThread>)
    rerender(<ChatThread>{[...before, ask(2)]}</ChatThread>)
    const top = 4 * ROW
    expect(log().scrollTop).toBe(top)
    rerender(<ChatThread>{[...before, ask(2), answer(4)]}</ChatThread>)
    expect(log().scrollTop).toBe(top)
  })

  it("follows an answer longer than the window, until the person scrolls up", () => {
    const before = [ask(1), answer(1)]
    const { rerender } = render(<ChatThread>{before}</ChatThread>)
    const long = [...before, ask(2), answer(2), answer(3), answer(4)]
    rerender(<ChatThread>{[...before, ask(2)]}</ChatThread>)
    rerender(<ChatThread>{long}</ChatThread>)
    expect(log().scrollTop).toBe(6 * ROW + 20 - VIEW)
    expect(back().hasAttribute("inert")).toBe(true)

    log().scrollTop = 100
    fireEvent.scroll(log())
    expect(back().hasAttribute("inert")).toBe(false)
    rerender(<ChatThread>{[...long, answer(5)]}</ChatThread>)
    expect(log().scrollTop).toBe(100)

    back().focus()
    fireEvent.click(back())
    expect(log().scrollTop).toBe(7 * ROW + 20 - VIEW)
    expect(document.activeElement).toBe(log())
    expect(back().hasAttribute("inert")).toBe(true)
  })

  it("isn't pulled back down by a slow scroll up", () => {
    const { rerender } = render(<ChatThread>{[ask(1), answer(1)]}</ChatThread>)
    const long = [ask(1), answer(1), ask(2), answer(2), answer(3), answer(4)]
    rerender(<ChatThread>{[ask(1), answer(1), ask(2)]}</ChatThread>)
    rerender(<ChatThread>{long}</ChatThread>)
    const end = log().scrollTop
    log().scrollTop = end - 3
    fireEvent.scroll(log())
    rerender(<ChatThread>{[...long, answer(5)]}</ChatThread>)
    expect(log().scrollTop).toBe(end - 3)
  })

  it("leaves the focus in a message being written when the way back is pressed", () => {
    render(
      <>
        <ChatThread>{[ask(1), answer(1), answer(2), answer(3), answer(4)]}</ChatThread>
        <textarea aria-label="Message" />
      </>
    )
    log().scrollTop = 0
    fireEvent.scroll(log())
    screen.getByLabelText("Message").focus()
    expect(fireEvent.pointerDown(back())).toBe(false)
    fireEvent.click(back(), { detail: 1 })
    expect(log().scrollTop).toBe(5 * ROW + 20 - VIEW)
    expect(document.activeElement).toBe(screen.getByLabelText("Message"))
  })

  it("takes a conversation that loads later as one from before", async () => {
    const { container, rerender } = render(<ChatThread empty="Hello" />)
    const live = () => container.firstElementChild?.hasAttribute("data-live")
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    expect(live()).toBe(false)
    const history = [ask(1), answer(1), ask(2), answer(2)]
    rerender(<ChatThread>{history}</ChatThread>)
    expect(live()).toBe(false)
    expect(log().scrollTop).toBe(4 * ROW + 20 - VIEW)
    expect((log().firstElementChild as HTMLElement).style.minHeight).toBe("")
    expect(container.querySelector("[aria-live=polite]")?.textContent).toBe("")
    await waitFor(() => expect(live()).toBe(true))
    // The next question is a new one.
    rerender(<ChatThread>{[...history, ask(3)]}</ChatThread>)
    expect(log().scrollTop).toBe(4 * ROW)
  })

  it("doesn't offer the way back to an empty space", () => {
    const { rerender } = render(<ChatThread>{[ask(1), answer(1)]}</ChatThread>)
    rerender(<ChatThread>{[ask(1), answer(1), ask(2)]}</ChatThread>)
    // The question is still in sight; only the room for its answer isn't.
    log().scrollTop = 40
    fireEvent.scroll(log())
    expect(back().hasAttribute("inert")).toBe(true)
  })

  it("reads out what is new, once, and nothing from before", () => {
    const { container, rerender } = render(<ChatThread>{[ask(1), answer(1)]}</ChatThread>)
    const news = () => container.querySelector("[aria-live=polite]")?.textContent
    expect(news()).toBe("")
    const writing = (
      <ChatMessage key="a2" from="assistant" writing>
        Ans
      </ChatMessage>
    )
    rerender(<ChatThread>{[ask(1), answer(1), ask(2), writing]}</ChatThread>)
    expect(news()).toBe("")
    rerender(<ChatThread>{[ask(1), answer(1), ask(2), answer(2)]}</ChatThread>)
    expect(news()).toBe("Answer 2")
    const failed = (
      <ChatActivity key="f" state="failed">
        No answer
      </ChatActivity>
    )
    rerender(<ChatThread>{[ask(1), answer(1), ask(2), answer(2), failed]}</ChatThread>)
    expect(news()).toBe("No answer")
  })

  it("keeps the focus when a suggestion goes away once picked", () => {
    function Chat() {
      const [said, setSaid] = React.useState<string>()
      return (
        <ChatThread>
          {said ? (
            <ChatMessage from="person">{said}</ChatMessage>
          ) : (
            <ChatSuggestions suggestions={[{ label: "Food", text: "What about food?" }]} onPick={setSaid} />
          )}
        </ChatThread>
      )
    }
    render(<Chat />)
    const button = screen.getByRole("button", { name: "Food" })
    button.focus()
    fireEvent.click(button)
    expect(screen.getByText("What about food?")).toBeTruthy()
    expect(document.activeElement).toBe(log())
  })
})
