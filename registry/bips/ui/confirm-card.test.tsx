// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ConfirmCard, type ConfirmCardProps } from "./confirm-card"

function show(props: Partial<ConfirmCardProps> = {}) {
  const onYes = vi.fn<() => void>()
  const onNo = vi.fn<() => void>()
  const card = (more: Partial<ConfirmCardProps> = {}) => (
    <ConfirmCard question="Send €20.00 to Theo?" onYes={onYes} onNo={onNo} {...props} {...more} />
  )
  const { rerender, container } = render(card())
  return { onYes, onNo, container, update: (more: Partial<ConfirmCardProps>) => rerender(card(more)) }
}
// The label on its way out is still there for a moment.
const yes = () => screen.getByRole("button", { name: /^Yes/ })

describe("ConfirmCard", () => {
  it("asks, and takes yes or no", async () => {
    const { onYes, onNo } = show({ details: [{ label: "Arrives", value: "In seconds" }] })
    expect(screen.getByRole("region", { name: "Send €20.00 to Theo?" })).toBeTruthy()
    expect(screen.getByText("In seconds")).toBeTruthy()
    await userEvent.click(screen.getByRole("button", { name: "No" }))
    expect(onNo).toHaveBeenCalledTimes(1)
    expect(onYes).not.toHaveBeenCalled()
  })

  it("says yes once, however fast it is pressed", () => {
    const { onYes, onNo } = show()
    fireEvent.click(yes())
    fireEvent.click(yes())
    fireEvent.click(screen.getByRole("button", { name: "No" }))
    expect(onYes).toHaveBeenCalledTimes(1)
    expect(onNo).not.toHaveBeenCalled()
  })

  it("can be asked again", () => {
    const { onYes, update } = show()
    fireEvent.click(yes())
    update({ state: "failed" })
    update({ state: "waiting" })
    fireEvent.click(yes())
    expect(onYes).toHaveBeenCalledTimes(2)
  })

  it("takes no answer while it runs, and keeps the focus on its button", async () => {
    const { onYes, onNo, update } = show({ runningLabel: "Sending" })
    yes().focus()
    await userEvent.keyboard("{Enter}")
    update({ state: "running" })
    const button = screen.getByRole("button", { name: /Sending/ })
    expect(document.activeElement).toBe(button)
    expect(button.getAttribute("aria-disabled")).toBe("true")
    await userEvent.keyboard("{Enter}")
    fireEvent.click(screen.getByRole("button", { name: "No" }))
    expect(onYes).toHaveBeenCalledTimes(1)
    expect(onNo).not.toHaveBeenCalled()
  })

  it("hands the focus to what came of it, and only if it had it", () => {
    const { update } = show()
    yes().focus()
    update({ state: "running" })
    update({ state: "done", outcome: "Sent just now" })
    expect(document.activeElement?.textContent).toContain("Sent just now")
    update({ state: "waiting" })
    ;(document.activeElement as HTMLElement).blur()
    update({ state: "done" })
    expect(document.activeElement).toBe(document.body)
  })

  it("puts its buttons out of reach once it is over", () => {
    const { container, update } = show()
    update({ state: "declined" })
    expect(container.querySelector("button")?.closest("[inert]")).toBeTruthy()
    expect(screen.getByText("You said no. Nothing was done.")).toBeTruthy()
  })

  it("shows the receipt only when it is done", () => {
    const { update } = show({ action: <a href="#r">Receipt</a> })
    update({ state: "failed" })
    expect(screen.queryByText("Receipt")).toBeNull()
    update({ state: "done" })
    expect(screen.getByText("Receipt")).toBeTruthy()
  })

  it("tells the thread what to read out: the question, then what came of it", () => {
    const { container, update } = show()
    const said = () => container.querySelector("[data-announce]")?.getAttribute("data-announce")
    expect(said()).toBe("Send €20.00 to Theo?")
    update({ state: "unknown" })
    expect(said()).toMatch(/^It may have gone through/)
  })
})
