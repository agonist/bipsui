// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"

import { ChatActivity } from "./chat-activity"

it("offers another try only once it failed", () => {
  const onRetry = vi.fn<() => void>()
  const { rerender } = render(<ChatActivity onRetry={onRetry}>Checking</ChatActivity>)
  expect(screen.queryByRole("button")).toBeNull()
  rerender(
    <ChatActivity state="failed" onRetry={onRetry}>
      No answer
    </ChatActivity>
  )
  fireEvent.click(screen.getByRole("button", { name: "Try again" }))
  expect(onRetry).toHaveBeenCalledTimes(1)
})

it("is only read out when something went wrong", () => {
  const { container, rerender } = render(<ChatActivity>Checking</ChatActivity>)
  expect(container.querySelector("[data-announce]")).toBeNull()
  rerender(<ChatActivity state="failed">No answer</ChatActivity>)
  expect(container.querySelector("[data-announce]")).toBeTruthy()
})
