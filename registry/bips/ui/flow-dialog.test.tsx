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
  it("says when it has gone, with the focus back in the page", async () => {
    const seen: (string | null | undefined)[] = []
    function Page() {
      const [open, setOpen] = React.useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Pay
          </button>
          <FlowDialog
            open={open}
            onOpenChange={setOpen}
            title="Send money"
            onClosed={() =>
              seen.push(`${document.querySelectorAll("dialog[open]").length} open`, document.activeElement?.textContent)
            }
          />
        </>
      )
    }
    // React runs effects twice in development: that isn't closing it.
    const { unmount } = render(<Page />, { wrapper: React.StrictMode })
    await userEvent.click(button("Pay"))
    expect(seen).toEqual([])
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(seen).toEqual(["0 open", "Pay"]))
    await userEvent.click(button("Pay"))
    unmount()
    expect(seen).toHaveLength(2)
  })

  it("leaves a page behind it that can be written in", async () => {
    function Page() {
      const [open, setOpen] = React.useState(true)
      const [text, setText] = React.useState("")
      const field = React.useRef<HTMLInputElement>(null)
      return (
        <>
          <input aria-label="Message" ref={field} value={text} onChange={(event) => setText(event.target.value)} />
          <output>{text}</output>
          <FlowDialog
            open={open}
            onOpenChange={setOpen}
            title="Jo"
            onClosed={() => fireEvent.change(field.current!, { target: { value: "Send €20 to Jo" } })}
          />
        </>
      )
    }
    render(<Page />)
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Send €20 to Jo"))
  })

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

  it.each([
    ["the whole dialog", false, () => screen.getByRole("dialog").lastElementChild!],
    ["what is in it", true, () => screen.getByText("Rows").parentElement!.parentElement!.parentElement!],
  ])("comes back to a step where it was left, and starts a new one at its top: %s", (_, fixed, find) => {
    const { update } = renderOpen({ step: "payments", fixed, children: <p>Rows</p> })
    const scroller = find()
    const scrollTo = (top: number) => {
      scroller.scrollTop = top
      fireEvent.scroll(scroller)
    }
    scrollTo(300)
    update({ step: "payment" })
    expect(scroller.scrollTop).toBe(0)
    scrollTo(40)
    update({ step: "payments" })
    expect(scroller.scrollTop).toBe(300)
    update({ step: "payment" })
    expect(scroller.scrollTop).toBe(0)
  })

  it("takes the back gesture as one step back, and closes on the first", () => {
    const onBack = vi.fn<() => void>()
    const { onOpenChange, update } = renderOpen({ step: "review", onBack })
    const gesture = () => fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }))
    gesture()
    expect(onBack).toHaveBeenCalledOnce()
    expect(onOpenChange).not.toHaveBeenCalled()
    update({ step: "amount", onBack: undefined })
    gesture()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("is there again when the browser closed it by itself, as with a second back gesture", async () => {
    const { onOpenChange, update } = renderOpen({ children: <input aria-label="Amount" data-autofocus /> })
    const dialog = screen.getByRole<HTMLDialogElement>("dialog")
    const closeIt = () => {
      dialog.close()
      fireEvent(dialog, new Event("close"))
    }
    closeIt()
    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(screen.getByLabelText("Amount"))
    expect(onOpenChange).not.toHaveBeenCalled()
    // Unless it was closed by then.
    update({ open: false })
    closeIt()
    expect(dialog.open).toBe(false)
  })

  it("comes back to what was pressed in a step, unless the step says where it starts", async () => {
    const rows = ["One", "Two", "Three"].map((row) => (
      <button key={row} type="button">
        {row}
      </button>
    ))
    const { user, update } = renderOpen({ fixed: true, step: "list", children: rows })
    await user.click(button("Two"))
    update({ step: "payment 2", children: <button type="button">Pay</button> })
    expect(document.activeElement?.textContent).toBe("Send money")
    update({ step: "list", children: rows })
    expect(document.activeElement).toBe(button("Two"))

    // With a field to start at, that comes first.
    const field = [<input key="amount" aria-label="Amount" data-autofocus />, ...rows]
    update({ step: "amount", children: field })
    await user.click(button("Two"))
    update({ step: "review", children: rows })
    update({ step: "amount", children: field })
    expect(document.activeElement).toBe(screen.getByLabelText("Amount"))
  })

  it("still closes with Escape when what had the focus is gone", async () => {
    const again = <button type="button">Try again</button>
    const onBack = vi.fn<() => void>()
    const { user, onOpenChange, update } = renderOpen({ children: again, onBack })
    button("Try again").focus()
    update({ children: "There it is" })
    expect(document.activeElement).toBe(document.body)
    await user.keyboard("{Escape}")
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onBack).not.toHaveBeenCalled()
  })

  it("is described by its line whatever the step is called", () => {
    renderOpen({ step: "payment 2", description: "To Theo" })
    const about = screen.getByRole("dialog").getAttribute("aria-describedby") ?? ""
    expect(document.getElementById(about)?.textContent).toBe("To Theo")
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
