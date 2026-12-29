// @vitest-environment jsdom
import * as React from "react"
import { createEvent, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ChatInput, type ChatInputProps } from "./chat-input"

function show(props: Partial<ChatInputProps> = {}) {
  const onSend = vi.fn<ChatInputProps["onSend"]>()
  render(<ChatInput onSend={onSend} {...props} />)
  return { onSend, field: screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" }) }
}

describe("ChatInput", () => {
  it("sends with Enter, without the spaces around, and empties", async () => {
    const { onSend, field } = show()
    await userEvent.type(field, "  Send 20 to Theo {Enter}")
    expect(onSend.mock.calls).toEqual([["Send 20 to Theo"]])
    expect(field.value).toBe("")
  })

  it("starts a new line with Shift and Enter", async () => {
    const { onSend, field } = show()
    await userEvent.type(field, "One{Shift>}{Enter}{/Shift}two")
    expect(field.value).toBe("One\ntwo")
    expect(onSend).not.toHaveBeenCalled()
  })

  it("doesn't send the Enter that picks a word on another keyboard", () => {
    const { onSend, field } = show({ defaultValue: "送金" })
    fireEvent.keyDown(field, { key: "Enter", isComposing: true })
    fireEvent.keyDown(field, { key: "Enter", keyCode: 229 })
    expect(onSend).not.toHaveBeenCalled()
  })

  it("sends nothing empty, nothing while held, and nothing while an answer comes", async () => {
    const empty = show()
    await userEvent.type(empty.field, "   {Enter}")
    expect(empty.onSend).not.toHaveBeenCalled()
  })

  it.each([{ held: true }, { busy: true }])("keeps the text when it can't be sent: %o", async (props) => {
    const { onSend, field } = show(props)
    await userEvent.type(field, "Later{Enter}")
    expect(onSend).not.toHaveBeenCalled()
    expect(field.value).toBe("Later")
  })

  it("keeps the text when onSend says it couldn't", async () => {
    const { onSend, field } = show()
    onSend.mockReturnValue(false)
    await userEvent.type(field, "Hello{Enter}")
    expect(field.value).toBe("Hello")
  })

  it("stops an answer with the same button", async () => {
    const onStop = vi.fn<() => void>()
    const { onSend } = show({ busy: true, onStop, defaultValue: "Next" })
    await userEvent.click(screen.getByRole("button", { name: "Stop" }))
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(onSend).not.toHaveBeenCalled()
  })

  it("doesn't take a double press on Send for a Stop", async () => {
    const onSend = vi.fn<() => void>()
    const onStop = vi.fn<() => void>()
    function Chat() {
      const [busy, setBusy] = React.useState(false)
      return (
        <ChatInput
          defaultValue="Hi"
          busy={busy}
          onSend={() => {
            onSend()
            setBusy(true)
          }}
          onStop={onStop}
        />
      )
    }
    render(<Chat />)
    await userEvent.dblClick(screen.getByRole("button", { name: "Send" }))
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy()
    expect(onStop).not.toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 420))
    await userEvent.click(screen.getByRole("button", { name: "Stop" }))
    expect(onStop).toHaveBeenCalledTimes(1)
  })

  it("doesn't send what is typed when the answer ends under a press on Stop", async () => {
    const onSend = vi.fn<() => void>()
    const input = (busy: boolean) => (
      <ChatInput defaultValue="Send 50 to Jo" busy={busy} onSend={onSend} onStop={onSend} />
    )
    const { rerender } = render(input(true))
    fireEvent.pointerDown(screen.getByRole("button"))
    rerender(input(false))
    fireEvent.click(screen.getByRole("button", { name: "Send" }), { detail: 1 })
    expect(onSend).not.toHaveBeenCalled()
    // Nor when the press comes just after.
    fireEvent.pointerDown(screen.getByRole("button"))
    fireEvent.click(screen.getByRole("button", { name: "Send" }), { detail: 1 })
    expect(onSend).not.toHaveBeenCalled()
  })

  it("leaves the focus in the field when its button is pressed", async () => {
    const { onSend, field } = show({ defaultValue: "Hi" })
    const button = screen.getByRole("button", { name: "Send" })
    const press = createEvent.pointerDown(button)
    fireEvent(button, press)
    expect(press.defaultPrevented).toBe(true)
    button.focus()
    await userEvent.keyboard("{Enter}")
    expect(onSend).toHaveBeenCalledWith("Hi")
    expect(document.activeElement).toBe(field)
  })

  it("can be controlled", async () => {
    const onValueChange = vi.fn<(value: string) => void>()
    const { field } = show({ value: "A", onValueChange })
    await userEvent.type(field, "b")
    expect(onValueChange).toHaveBeenCalledWith("Ab")
    expect(field.value).toBe("A")
  })
})
