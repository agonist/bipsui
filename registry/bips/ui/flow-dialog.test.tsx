// @vitest-environment jsdom
import * as React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { FlowDialog, type FlowDialogProps } from "./flow-dialog"

afterEach(() => vi.restoreAllMocks())

type OnOpenChange = FlowDialogProps["onOpenChange"]

function renderOpen(props: Partial<FlowDialogProps> = {}) {
  const user = userEvent.setup()
  const onOpenChange = vi.fn<OnOpenChange>()
  const ui = (more: Partial<FlowDialogProps> = {}) => (
    <FlowDialog open onOpenChange={onOpenChange} title="Send money" {...props} {...more} />
  )
  const { rerender } = render(ui())
  return { user, onOpenChange, update: (more: Partial<FlowDialogProps>) => rerender(ui(more)) }
}

const button = (name: string) => screen.getByRole("button", { name })

/** A list whose row is gone once it is removed. */
function Cards() {
  const [open, setOpen] = React.useState(false)
  const [rows, setRows] = React.useState(["Card"])
  const title = React.useRef<HTMLHeadingElement>(null)
  return (
    <>
      <h2 ref={title} tabIndex={-1}>
        Cards
      </h2>
      {rows.map((row) => (
        <button key={row} type="button" onClick={() => setOpen(true)}>
          {row}
        </button>
      ))}
      <FlowDialog open={open} onOpenChange={setOpen} title="Remove it?" returnFocus={title}>
        <button
          type="button"
          onClick={() => {
            setRows([])
            setOpen(false)
          }}
        >
          Remove
        </button>
      </FlowDialog>
    </>
  )
}

describe("FlowDialog", () => {
  it("is named by its title and described by its line", () => {
    renderOpen({ description: "To Jo Lindqvist" })
    const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Send money" })
    expect(dialog.open).toBe(true)
    expect(document.getElementById(dialog.getAttribute("aria-describedby")!)?.textContent).toBe("To Jo Lindqvist")
  })

  it("closes with the cross, Escape and a press beside it", async () => {
    const { user, onOpenChange } = renderOpen()
    await user.click(button("Close"))
    await user.keyboard("{Escape}")
    const beside = screen.getByRole("dialog").lastElementChild!
    fireEvent.pointerDown(beside)
    fireEvent.click(beside)
    expect(onOpenChange.mock.calls).toEqual([[false], [false], [false]])
  })

  it("stays when a selection that started inside ends beside it", () => {
    const { onOpenChange } = renderOpen({ children: "€20.00" })
    fireEvent.pointerDown(screen.getByText("€20.00"))
    fireEvent.click(screen.getByRole("dialog").lastElementChild!)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("takes no second click meant for what was there before", () => {
    const onClick = vi.fn<() => void>()
    const now = vi.spyOn(performance, "now").mockReturnValue(1000)
    const children = (
      <button type="button" onClick={onClick}>
        Send
      </button>
    )
    const { onOpenChange, update } = renderOpen({ step: "amount", children })
    const beside = screen.getByRole("dialog").lastElementChild!
    now.mockReturnValue(1200)
    fireEvent.pointerDown(beside)
    fireEvent.click(beside, { detail: 2 })
    expect(onOpenChange).not.toHaveBeenCalled()

    now.mockReturnValue(5000)
    update({ step: "review" })
    now.mockReturnValue(5200)
    fireEvent.click(button("Send"), { detail: 2 })
    expect(onClick).not.toHaveBeenCalled()
    // One click is a decision, however soon. So is a second one once the step has been there a while.
    fireEvent.click(button("Send"), { detail: 1 })
    now.mockReturnValue(5600)
    fireEvent.click(button("Send"), { detail: 2 })
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it("leaves Escape to what is open inside it", async () => {
    const { user, onOpenChange } = renderOpen({
      children: <input aria-label="Token" onKeyDown={(event) => event.preventDefault()} />,
    })
    await user.click(screen.getByRole("textbox"))
    await user.keyboard("{Escape}")
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("can't be left while busy", async () => {
    const onBack = vi.fn<() => void>()
    const { user, onOpenChange } = renderOpen({ busy: true, onBack })
    fireEvent.click(button("Close"))
    fireEvent.click(button("Back"))
    await user.keyboard("{Escape}")
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }))
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(onBack).not.toHaveBeenCalled()
  })

  it("starts each step at its field, or at its title", () => {
    const { update } = renderOpen({
      step: "amount",
      children: (
        <div data-autofocus>
          <input aria-label="Amount" />
        </div>
      ),
    })
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Amount" }))
    update({ step: "review", title: "Check and send", children: <button type="button">Send</button> })
    expect(document.activeElement?.textContent).toBe("Check and send")
  })

  it("keeps the focus where it is when the same step changes", () => {
    const { update } = renderOpen({ step: "review", children: <button type="button">Send</button> })
    button("Send").focus()
    update({ children: <button type="button">Sending</button>, busy: true })
    expect(document.activeElement).toBe(button("Sending"))
  })

  it("holds the page still while open, and lets go after", async () => {
    const { update } = renderOpen()
    expect(document.documentElement.style.overflow).toBe("hidden")
    update({ open: false })
    await waitFor(() => expect(document.documentElement.style.overflow).toBe(""))
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("gives the focus back to what opened it, or to its stand-in", async () => {
    const user = userEvent.setup()
    render(<Cards />)
    await user.click(button("Card"))
    await user.click(button("Close"))
    await waitFor(() => expect(document.activeElement).toBe(button("Card")))
    await user.click(button("Card"))
    await user.click(button("Remove"))
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Cards"))
  })
})
