// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"

import { ChatSuggestions, type ChatSuggestionsProps } from "./chat-suggestions"

it("sends what it says, or more than it says", () => {
  const onPick = vi.fn<ChatSuggestionsProps["onPick"]>()
  render(
    <ChatSuggestions suggestions={["Freeze my card", { label: "Food", text: "What about food?" }]} onPick={onPick} />
  )
  expect(screen.getByRole("group", { name: "Suggestions" })).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Freeze my card" }))
  fireEvent.click(screen.getByRole("button", { name: "Food" }))
  // What they pressed goes along, for a conversation that shows it as their words.
  expect(onPick.mock.calls).toEqual([
    ["Freeze my card", { shown: "Freeze my card" }],
    ["What about food?", { shown: "Food" }],
  ])
})

it("does nothing while it is held", () => {
  const onPick = vi.fn<ChatSuggestionsProps["onPick"]>()
  render(<ChatSuggestions suggestions={["Freeze my card"]} onPick={onPick} held />)
  fireEvent.click(screen.getByRole("button"))
  expect(onPick).not.toHaveBeenCalled()
})
