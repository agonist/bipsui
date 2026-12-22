import { renderToString } from "react-dom/server"
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { TransferTracker, type TransferStep, type TransferTrackerProps } from "./transfer-tracker"

const STEPS: TransferStep[] = [
  { id: "sent", title: "You sent €500", description: "From Checking", time: "2026-12-14T09:12:00Z" },
  { id: "converted", title: "Converted", description: "At 0.8391" },
  { id: "arrived", title: "Jo has it", description: "Enjoy", time: "2026-12-15" },
]

function Tracker(props: Partial<TransferTrackerProps>) {
  return <TransferTracker steps={STEPS} done={1} timeZone="Europe/Paris" locale="en-GB" {...props} />
}

const states = () => screen.getAllByRole("listitem").map((item) => item.dataset.state)
const plain = (text: string | null | undefined) => text?.replace(/\s/g, " ")

describe("TransferTracker", () => {
  it("marks what is done, what is in progress and what is still to come", () => {
    render(<Tracker />)
    expect(states()).toEqual(["done", "current", "next"])
    expect(screen.getAllByRole("listitem")[1].getAttribute("aria-current")).toBe("step")
    expect(screen.getByText("Converted").textContent).toBe("Converted, in progress")
  })

  it("is all done when the money is there, and copes with more steps done than there are", () => {
    render(<Tracker done={9} />)
    expect(states()).toEqual(["done", "done", "done"])
  })

  it("puts a problem on the step it holds up, instead of its description", () => {
    render(<Tracker problem={{ message: "We need a document.", action: <button>Send it</button> }} />)
    expect(states()).toEqual(["done", "warning", "next"])
    expect(screen.getAllByRole("listitem")[1].textContent).toContain("We need a document.")
    expect(screen.queryByText("At 0.8391")).toBeNull()
    expect(screen.getByRole("button", { name: "Send it" })).toBeTruthy()
  })

  it("shows a stopped transfer as an error", () => {
    render(<Tracker problem={{ message: "Refused.", tone: "error" }} />)
    expect(states()[1]).toBe("error")
  })

  it("keeps its shape as steps complete: every description and every time has its place from the start", () => {
    const { container, rerender } = render(<Tracker done={0} />)
    const shape = () =>
      Array.from(container.querySelectorAll("li"), (step) => step.querySelectorAll("p, .ms-auto").length)
    const before = shape()
    expect(screen.getByText("Enjoy")).toBeTruthy()
    rerender(<Tracker done={3} />)
    expect(shape()).toEqual(before)
    // Without a single time there is no room to keep.
    rerender(<Tracker steps={STEPS.map(({ id, title }) => ({ id, title }))} />)
    expect(shape()).toEqual([0, 0, 0])
  })

  it("writes a moment in the zone given, a day as that day, and words as they are", () => {
    const { container } = render(
      <Tracker
        timeZone="Pacific/Honolulu"
        steps={[STEPS[0], STEPS[2], { id: "w", title: "W", time: "Tomorrow" }, { id: "x", title: "X", time: "" }]}
      />
    )
    expect(Array.from(container.querySelectorAll("time")).map((time) => plain(time.textContent))).toEqual([
      "13 Dec, 23:12",
      "15 Dec",
      "Tomorrow",
    ])
  })

  it("announces a completed step, but nothing when it first appears", () => {
    const { rerender } = render(<Tracker />)
    expect(screen.getByRole("status").textContent).toBe("")
    rerender(<Tracker done={2} />)
    expect(screen.getByRole("status").textContent).toBe("Jo has it")
    rerender(<Tracker done={3} />)
    expect(screen.getByRole("status").textContent).toBe("Jo has it, done")
  })

  it("keeps the hour unseen on the server when the viewer's zone isn't known", () => {
    expect(renderToString(<TransferTracker steps={STEPS} done={1} />)).toContain("invisible")
    expect(renderToString(<Tracker />)).not.toContain("invisible")
  })
})
