// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { BankPage } from "./bank-page"
import { CheckoutPage } from "./checkout-page"
import { TradePage } from "./trade-page"
import { TransferPage } from "./transfer-page"
import { WalletPage } from "./wallet-page"

const NOW = new Date(2026, 9, 20, 14, 30)

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance", "Date"],
    now: NOW,
  })
  window.scrollTo = vi.fn<() => void>()
  // jsdom knows <dialog> but not how to open one.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const region = (name: string) => within(screen.getByRole("region", { name }))
/** A real press moves the focus too. */
function press(name: string | RegExp | HTMLElement) {
  const target = name instanceof HTMLElement ? name : button(name)
  target.focus()
  fireEvent.click(target)
}
const type = (name: string | RegExp, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } })

/** Presses a hold button until it is satisfied, and waits for what it sends. */
async function hold(name: string | RegExp) {
  fireEvent.pointerDown(button(name), { isPrimary: true, button: 0, pointerId: 1 })
  await advance(1500)
  await advance(1500)
}

async function open(page: React.ReactElement) {
  render(page)
  await advance(1000)
}

/** Types what the bank texted. */
const code = (value: string) =>
  fireEvent.change(within(screen.getByRole("dialog", { hidden: true })).getByRole("textbox", { hidden: true }), {
    target: { value },
  })

/** What the ticket says happened last. */
const news = () => region("New order").getByText(/ETH (opened|placed|filled|cancelled|closed) at/).textContent

/** Where the next price goes: 0 falls by $1.50, 1 rises by it. */
const feed = (random: number) => vi.spyOn(Math, "random").mockReturnValue(random)

const swapAmount = () => screen.getByRole("textbox", { name: /to pay/ })

/** The open positions, first to last. */
const cards = () => within(region("Positions").getAllByRole("list")[0]).getAllByRole("listitem")

describe("the wallet page", () => {
  it("sends, and takes what was sent out of the balance", async () => {
    await open(<WalletPage />)
    fireEvent.click(screen.getByRole("radio", { name: "Send" }))
    const send = region("Send")
    expect(send.getByRole("button", { name: "Enter an amount" })).toBeTruthy()

    type("You send", "0.5")
    fireEvent.click(within(screen.getByRole("list", { name: "Known addresses" })).getAllByRole("button")[0])
    await advance(500)
    await hold(/^Hold to send 0\.5/)

    expect(document.activeElement?.textContent).toMatch(/^0\.5 \w+ is on its way$/)
    expect(region("Activity").getByText(/^Send 0\.5/)).toBeTruthy()

    press("Done")
    expect(document.activeElement?.textContent).toBe("Send")
  })

  it("gives the focus back to the button that opened an action", async () => {
    await open(<WalletPage />)
    const opener = button("Receive")
    opener.focus()
    fireEvent.click(opener)
    expect(document.activeElement?.textContent).toBe("Wallet")
    fireEvent.click(document.activeElement!)
    expect(document.activeElement).toBe(opener)
  })
})

describe("the wallet page, switching network", () => {
  it("holds the form still meanwhile, and keeps the chart's range", async () => {
    await open(<WalletPage />)
    fireEvent.click(screen.getByRole("radio", { name: /1Y/ }))
    expect(swapAmount().closest("[inert]")).toBeNull()
    press(/Base/)
    fireEvent.click(screen.getByRole("option", { name: /Ethereum/ }))
    await advance(100)
    expect(swapAmount().closest("[inert]")).toBeTruthy()
    await advance(1500)
    expect(swapAmount().closest("[inert]")).toBeNull()
    expect(screen.getByText("Balance on Ethereum")).toBeTruthy()
    expect(screen.getByRole("radio", { name: /1Y/ }).getAttribute("aria-checked")).toBe("true")
  })
})

describe("the bank page", () => {
  it("counts a payment in the balance, the month and the list", async () => {
    await open(<BankPage />)
    const balance = () =>
      Number(region("Balance").getByText(/^€/, { selector: ".sr-only" }).textContent!.replace(/[€,]/g, ""))
    const before = balance()

    press("Send")
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Amount" }))
    type("Amount", "20.50")
    fireEvent.submit(screen.getByRole("textbox", { name: "Amount" }).closest("form")!)
    await advance(1000)

    expect(balance()).toBeCloseTo(before - 20.5, 2)
    expect(region("Transactions").getByText("Sent by you")).toBeTruthy()
    expect(document.activeElement).toBe(button("Send"))
  })

  it("won't send more than there is", async () => {
    await open(<BankPage />)
    press("Send")
    type("Amount", "999999")
    fireEvent.submit(screen.getByRole("textbox", { name: "Amount" }).closest("form")!)
    await advance(1000)
    expect(region("Transactions").queryByText("Sent by you")).toBeNull()
  })
})

describe("the transfer page", () => {
  it("goes from an amount to a transfer on its way", async () => {
    await open(<TransferPage />)
    press("Continue")
    expect(document.activeElement?.textContent).toBe("Who is it for?")
    press(/Jo Lindqvist/)
    expect(document.activeElement?.textContent).toBe("Check and send")
    const transfer = region("Transfer")
    // €500 less a fee of €2, at 0.8391.
    expect(transfer.getByText("£417.87")).toBeTruthy()
    expect(transfer.getByText("€498.00")).toBeTruthy()

    await hold("Hold to send €500.00")
    expect(document.activeElement?.textContent).toBe("On its way")
    await advance(20_000)
    expect(screen.getByText("Jo Lindqvist has £417.87")).toBeTruthy()
  })

  it("doesn't go back while the money is leaving", async () => {
    await open(<TransferPage />)
    press("Continue")
    press(/Jo Lindqvist/)
    fireEvent.pointerDown(button("Hold to send €500.00"), { isPrimary: true, button: 0, pointerId: 1 })
    await advance(1500)
    press("Back")
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Check and send")
    await advance(1500)
    expect(screen.getByText("Paid out to Jo Lindqvist's bank")).toBeTruthy()
  })

  it("keeps what was filled in on the way back, and refuses a rate that has run out", async () => {
    await open(<TransferPage />)
    press("Continue")
    type("Full name", "Mara Okafor")
    type("IBAN", "DE89370400440532013000")
    press("Continue")
    expect(screen.getByText("Mara Okafor gets")).toBeTruthy()

    vi.setSystemTime(NOW.getTime() + 11 * 60_000)
    await hold(/^Hold to send/)
    expect(screen.getByRole("status").textContent).toBe("The rate has run out. Go back for a new one.")

    press("Back")
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Full name" }).value).toBe("Mara Okafor")
  })
})

describe("the checkout page", () => {
  it("takes a code off the total and asks the bank before it pays", async () => {
    await open(<CheckoutPage />)
    type("Promo code", "nope")
    press("Apply")
    expect(screen.getByText("That code doesn't work.")).toBeTruthy()
    type("Promo code", "welcome5")
    press("Apply")
    expect(document.activeElement?.textContent).toBe("Remove")

    press("Pay €43.25")
    code("424242")
    await advance(1200)
    await advance(1500)
    expect(document.activeElement?.textContent).toBe("You paid €43.25")

    press("Back to the shop")
    expect(document.activeElement?.textContent).toBe("Checkout")
    expect(button("Pay €48.25")).toBeTruthy()
  })

  it("pays once, and exactly what the button said", async () => {
    await open(<CheckoutPage />)
    press("Pay €48.25")
    code("424242")
    await advance(1200)
    const paying = button("Paying")
    expect(screen.getByRole("radio", { name: /Tomorrow/ }).closest("[inert]")).toBeTruthy()
    expect(screen.getByRole("textbox", { name: "Promo code" }).closest("[inert]")).toBeTruthy()
    // Enter on a button that kept its focus.
    press(paying)
    expect(screen.queryByRole("dialog", { hidden: true })).toBeNull()
    await advance(1500)
    expect(document.activeElement?.textContent).toBe("You paid €48.25")
  })

  it("charges nothing when the payment is cancelled right after the code", async () => {
    await open(<CheckoutPage />)
    press("Pay €48.25")
    code("424242")
    await advance(700)
    fireEvent.click(screen.getByRole("button", { name: "Cancel payment", hidden: true }))
    await advance(5000)
    expect(screen.getByRole("alert").textContent).toBe("You cancelled at your bank. Nothing was charged.")
    expect(button("Pay €48.25")).toBeTruthy()
  })
})

describe("the trading page", () => {
  const PRICE = 3412.5

  it("opens at the market and closes, a part and then the rest", async () => {
    feed(0.5)
    await open(<TradePage />)
    type("Margin", "1000")
    press("Long 2.9304 ETH")
    await advance(500)
    expect(news()).toBe("Long 2.9304 ETH opened at $3,412.50")
    expect(region("New order").getByText("1,480.5")).toBeTruthy()

    const mine = cards().at(-1)!
    fireEvent.click(within(mine).getByRole("button", { name: "Close position" }))
    fireEvent.click(within(mine).getByRole("radio", { name: "50%" }))
    fireEvent.click(within(mine).getByRole("button", { name: "Close 50%" }))
    await advance(800)
    expect(news()).toBe("Long 1.4652 ETH closed at $3,412.50")

    fireEvent.click(within(mine).getByRole("button", { name: "Close position" }))
    fireEvent.click(within(mine).getByRole("radio", { name: "100%" }))
    press(within(mine).getByRole("button", { name: "Close it all" }))
    await advance(800)
    expect(mine.isConnected).toBe(false)
    expect(document.activeElement?.textContent).toBe("Positions")
  })

  it("fills a limit order once, when the price gets there", async () => {
    feed(0.5)
    await open(<TradePage />)
    fireEvent.click(screen.getByRole("radio", { name: "Limit" }))
    type("Price", "3411.50")
    type("Margin", "100")
    fireEvent.submit(screen.getByRole("textbox", { name: "Margin" }).closest("form")!)
    await advance(500)
    expect(news()).toContain("placed at $3,411.50")
    expect(screen.getByText("Waiting for their price")).toBeTruthy()

    feed(0)
    await advance(1500)
    expect(news()).toContain("filled at $3,411.50")
    expect(screen.queryByText("Waiting for their price")).toBeNull()
    await advance(6000)
    expect(
      within(region("Positions").getAllByRole("list")[0]).getAllByRole("button", { name: "Close position" })
    ).toHaveLength(2)
  })

  it("opens a filled order after the others, so none of them moves", async () => {
    feed(0.5)
    await open(<TradePage />)
    const [first] = cards()
    type("Margin", "100")
    fireEvent.submit(screen.getByRole("textbox", { name: "Margin" }).closest("form")!)
    await advance(500)
    expect(cards()).toHaveLength(2)
    expect(cards()[0]).toBe(first)
  })

  it("leaves the focus with someone who went on typing while a position closes", async () => {
    feed(0.5)
    await open(<TradePage />)
    const [mine] = cards()
    for (const share of ["50%", "100%"]) {
      press(within(mine).getByRole("button", { name: "Close position" }))
      fireEvent.click(within(mine).getByRole("radio", { name: share }))
      press(within(mine).getByRole("button", { name: share === "50%" ? "Close 50%" : "Close it all" }))
      const margin = screen.getByRole("textbox", { name: "Margin" })
      margin.focus()
      await advance(800)
      expect(document.activeElement).toBe(margin)
    }
    expect(mine.isConnected).toBe(false)
  })

  it("fills a limit the market already beats at the market", async () => {
    feed(0.5)
    await open(<TradePage />)
    fireEvent.click(screen.getByRole("radio", { name: "Short" }))
    fireEvent.click(screen.getByRole("radio", { name: "Limit" }))
    type("Price", String(PRICE - 100))
    type("Margin", "100")
    fireEvent.submit(screen.getByRole("textbox", { name: "Margin" }).closest("form")!)
    await advance(500)
    expect(news()).toContain("opened at $3,412.50")
  })

  it("gives the margin back when an order is cancelled", async () => {
    feed(0.5)
    await open(<TradePage />)
    fireEvent.click(screen.getByRole("radio", { name: "Limit" }))
    type("Price", "3000")
    type("Margin", "480.5")
    fireEvent.submit(screen.getByRole("textbox", { name: "Margin" }).closest("form")!)
    await advance(500)
    expect(region("New order").getByText("2,000")).toBeTruthy()
    // The second half of a double-click, which lands on whatever moved up under it.
    fireEvent.click(button("Cancel"), { detail: 2 })
    expect(region("New order").getByText("2,000")).toBeTruthy()
    press("Cancel")
    expect(region("New order").getByText("2,480.5")).toBeTruthy()
    expect(document.activeElement?.textContent).toBe("Positions")
  })
})
