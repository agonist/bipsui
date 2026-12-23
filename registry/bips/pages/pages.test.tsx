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

/** What is in the dialog that is open. */
const dialog = () => within(screen.getByRole("dialog"))
/** The name of the step it is on. */
const step = () => dialog().getByRole("heading", { level: 2 }).textContent

/** Types what the bank texted. */
const code = (value: string) => fireEvent.change(dialog().getByRole("textbox"), { target: { value } })

/** Where the next price goes: 0 falls by $1.50, 1 rises by it. */
const feed = (random: number) => vi.spyOn(Math, "random").mockReturnValue(random)

const valueOf = (name: string | RegExp) => screen.getByRole<HTMLInputElement>("textbox", { name }).value

/** Leaves the dialog that is open. */
async function escape() {
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
  await closed()
}

/** Waits for a dialog to leave, which is when the focus goes back. */
async function closed() {
  await advance(500)
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
}

describe("the wallet page", () => {
  it("sends, and takes what was sent out of the balance", async () => {
    await open(<WalletPage />)
    press("Send")
    expect(dialog().getByRole("button", { name: "Enter an amount" })).toBeTruthy()

    type("You send", "0.5")
    fireEvent.click(within(screen.getByRole("list", { name: "Known addresses" })).getAllByRole("button")[0])
    await advance(500)
    press("Continue")
    expect(step()).toBe("Check and send")
    await hold("Hold to send")

    expect(document.activeElement?.textContent).toBe("On its way")
    const newest = within(region("Activity").getAllByRole("listitem")[0])
    expect(newest.getByText(/^Send to/)).toBeTruthy()
    expect(newest.getByText(/^-0\.5 /)).toBeTruthy()

    press("Done")
    await closed()
    expect(document.activeElement).toBe(button("Send"))
  })

  it("can't be closed or changed while the money leaves", async () => {
    await open(<WalletPage />)
    press("Send")
    type("You send", "0.5")
    fireEvent.click(within(screen.getByRole("list", { name: "Known addresses" })).getAllByRole("button")[0])
    await advance(500)
    press("Continue")
    fireEvent.pointerDown(button("Hold to send"), { isPrimary: true, button: 0, pointerId: 1 })
    await advance(1500)
    press("Close")
    press("Back")
    expect(step()).toBe("Check and send")
    expect(dialog().getByText("Network fee").closest("[inert]")).toBeTruthy()
    await advance(1500)
    expect(step()).toBe("On its way")
  })

  it("keeps an amount that wasn't sent, and gives the focus back to what opened it", async () => {
    await open(<WalletPage />)
    press("Send")
    type("You send", "0.5")
    await escape()
    expect(document.activeElement).toBe(button("Send"))
    press("Send")
    expect(valueOf("You send")).toBe("0.5")
    await escape()
    // Something else was opened since, so this is a new payment.
    press("Swap")
    await escape()
    press("Send")
    expect(valueOf("You send")).toBe("")
  })

  it("goes from a token to swapping it, and back", async () => {
    await open(<WalletPage />)
    press(region("Tokens").getAllByRole("button")[1])
    const name = step()
    fireEvent.click(dialog().getByRole("button", { name: "Swap" }))
    expect(step()).toBe("Swap")
    press("Back")
    expect(step()).toBe(name)
  })
})

describe("the wallet page, switching network", () => {
  it("holds the page still meanwhile, and keeps the chart's range", async () => {
    await open(<WalletPage />)
    fireEvent.click(screen.getByRole("radio", { name: /1Y/ }))
    expect(button("Send").closest("[inert]")).toBeNull()
    press(/Base/)
    fireEvent.click(screen.getByRole("option", { name: /Ethereum/ }))
    await advance(100)
    expect(button("Send").closest("[inert]")).toBeTruthy()
    await advance(1500)
    expect(button("Send").closest("[inert]")).toBeNull()
    expect(screen.getByText("Balance on Ethereum")).toBeTruthy()
    expect(screen.getByRole("radio", { name: /1Y/ }).getAttribute("aria-checked")).toBe("true")
  })
})

/** Starts a payment to the first person on the bank page. */
function toAmount() {
  press("Send")
  expect(step()).toBe("Who is it for?")
  press(dialog().getAllByRole("listitem")[0].querySelector("button")!)
}
/** Sends the form a field is in. */
const submit = (field: string) => fireEvent.submit(screen.getByRole("textbox", { name: field }).closest("form")!)
const transactions = () => region("Transactions").getAllByRole("button").length

describe("the bank page", () => {
  it("counts a payment in the balance, the month and the list", async () => {
    await open(<BankPage />)
    const balance = () =>
      Number(region("Balance").getByText(/^€/, { selector: ".sr-only" }).textContent!.replace(/[€,]/g, ""))
    const before = balance()

    toAmount()
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Amount" }))
    type("Amount", "20.50")
    submit("Amount")
    await advance(1000)

    expect(step()).toBe("Sent")
    expect(balance()).toBeCloseTo(before - 20.5, 2)
    expect(region("Transactions").getAllByText("Sent by you").length).toBeGreaterThan(0)
    press("Done")
    await closed()
    expect(document.activeElement).toBe(button("Send"))
  })

  it("won't send more than there is", async () => {
    await open(<BankPage />)
    toAmount()
    type("Amount", "999999")
    submit("Amount")
    await advance(1000)
    expect(button("Not enough money")).toBeTruthy()
    expect(region("Transactions").queryByText("Sent by you")).toBeNull()
  })

  it("keeps a payment that wasn't sent, and starts a new one after one that was", async () => {
    await open(<BankPage />)
    toAmount()
    type("Amount", "20.50")
    await escape()
    press("Send")
    expect(valueOf("Amount")).toBe("20.50")
    submit("Amount")
    await advance(1000)
    press("Done")
    await closed()
    press("Send")
    expect(step()).toBe("Who is it for?")
  })

  it("takes no limit over the highest, not with Enter either", async () => {
    await open(<BankPage />)
    press(region("Card limit").getByRole("button"))
    type("Each month", "10000.01")
    submit("Each month")
    await advance(1000)
    expect(step()).toBe("Card limit")
    type("Each month", "10000")
    submit("Each month")
    await closed()
    expect(region("Card limit").getByText(/€10,000/)).toBeTruthy()
  })

  it("changes the card's limit", async () => {
    await open(<BankPage />)
    press(region("Card limit").getByRole("button"))
    type("Each month", "900")
    press("Save")
    await closed()
    expect(region("Card limit").getByText(/€900/)).toBeTruthy()
  })

  it("shows money in, money out, or both", async () => {
    await open(<BankPage />)
    const all = transactions()
    fireEvent.click(screen.getByRole("radio", { name: "In" }))
    const income = transactions()
    fireEvent.click(screen.getByRole("radio", { name: "Out" }))
    expect(income).toBeGreaterThan(0)
    expect(income + transactions()).toBe(all)
  })
})

const pick = () => press(dialog().getByRole("button", { name: /Jo Lindqvist/ }))

describe("the transfer page", () => {
  it("goes from an amount to a transfer on its way", async () => {
    await open(<TransferPage />)
    press("Continue")
    expect(document.activeElement?.textContent).toBe("Who is it for?")
    pick()
    expect(document.activeElement?.textContent).toBe("Check and send")
    // €500 less a fee of €2, at 0.8391.
    expect(dialog().getByText("£417.87")).toBeTruthy()
    expect(dialog().getByText("€498.00")).toBeTruthy()

    await hold("Hold to send €500.00")
    expect(document.activeElement?.textContent).toBe("On its way")
    expect(within(region("Your transfers").getAllByRole("listitem")[0]).getByText("£417.87")).toBeTruthy()
    await advance(20_000)
    expect(step()).toBe("It's there")
    expect(dialog().getByText("Jo Lindqvist has £417.87")).toBeTruthy()
  })

  it("doesn't go back while the money is leaving", async () => {
    await open(<TransferPage />)
    press("Continue")
    pick()
    fireEvent.pointerDown(button("Hold to send €500.00"), { isPrimary: true, button: 0, pointerId: 1 })
    await advance(1500)
    press("Back")
    press("Close")
    expect(step()).toBe("Check and send")
    await advance(1500)
    expect(dialog().getByText("Paid out to Jo Lindqvist's bank")).toBeTruthy()
  })

  it("takes what was sent out of the balance, and starts a new one next time", async () => {
    await open(<TransferPage />)
    expect(region("Amount").getByText(/3,837\.16/)).toBeTruthy()
    press("Continue")
    pick()
    await hold("Hold to send €500.00")
    expect(region("Amount").getByText(/3,337\.16/)).toBeTruthy()
    press("Done")
    await closed()
    press("Continue")
    expect(step()).toBe("Who is it for?")
  })

  it("sends a transfer again, at the rate of today", async () => {
    await open(<TransferPage />)
    press("Send again")
    expect(button("Getting a rate")).toBeTruthy()
    await advance(500)
    expect(step()).toBe("Check and send")
    // £900 less a fee of £3.60, at 1.1918.
    expect(dialog().getByText("€1,068.32")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull()
    await hold("Hold to send £900.00")
    expect(step()).toBe("On its way")
    press("Done")
    await closed()
    // £520.40 is left.
    expect(button("Not enough GBP").getAttribute("aria-disabled")).toBe("true")
  })

  it("keeps what was filled in on the way back, and asks for a new rate when it has run out", async () => {
    await open(<TransferPage />)
    press("Continue")
    press("Someone new")
    type("Full name", "Mara Okafor")
    type("IBAN", "DE89370400440532013000")
    submit("Full name")
    expect(dialog().getByText("Mara Okafor gets")).toBeTruthy()

    vi.setSystemTime(NOW.getTime() + 11 * 60_000)
    await hold(/^Hold to send/)
    expect(dialog().getByRole("status").textContent).toBe("That rate ran out. Check the new amount.")
    expect(step()).toBe("Check and send")

    press("Back")
    expect(valueOf("Full name")).toBe("Mara Okafor")
    submit("Full name")
    // The rate is fresh, so this one goes through.
    await hold(/^Hold to send/)
    expect(step()).toBe("On its way")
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
    await closed()
    await advance(1000)
    expect(document.activeElement?.textContent).toBe("You paid €48.25")
  })

  it("charges nothing when the payment is cancelled right after the code", async () => {
    await open(<CheckoutPage />)
    press("Pay €48.25")
    code("424242")
    await advance(700)
    press("Cancel payment")
    await advance(5000)
    expect(screen.getByRole("alert").textContent).toBe("You cancelled at your bank. Nothing was charged.")
    expect(button("Pay €48.25")).toBeTruthy()
  })

  it("doesn't take a code from a cancelled payment for the next one", async () => {
    await open(<CheckoutPage />)
    press("Pay €48.25")
    code("424242")
    await advance(700)
    press("Cancel payment")
    // Within the half second a right code is shown for.
    press("Pay €48.25")
    await advance(5000)
    expect(step()).toBe("Confirm €48.25")
    expect(button("Pay €48.25")).toBeTruthy()
  })

  it("wants more than spaces for an address", async () => {
    await open(<CheckoutPage />)
    press("Change deliver to")
    type("Street", "   ")
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Street" }).validity.valid).toBe(false)
    type("Street", "4 Quay Road")
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Street" }).validity.valid).toBe(true)
  })

  it("saves another address", async () => {
    await open(<CheckoutPage />)
    press("Change deliver to")
    type("Street", "4 Quay Road")
    submit("Street")
    await closed()
    expect(region("Deliver to").getByText(/^4 Quay Road,/)).toBeTruthy()
    expect(document.activeElement).toBe(button("Change deliver to"))
  })
})

const PRICE = 3412.5
/** What the exchange did last. */
const news = () => region("Positions and orders").getByRole("status").textContent
/** The open positions or the orders, first to last. */
const rows = () => within(region("Positions and orders").getByRole("table")).getAllByRole("row").slice(1)
const free = (amount: string) =>
  screen.getByRole("region", { name: "New order" }).textContent!.includes(`Available ${amount}`)
/** Opens the dialog from a row and closes a share of it. */
function closeShare(row: HTMLElement, share: string) {
  press(within(row).getByRole("button", { name: /^Close/ }))
  fireEvent.click(dialog().getByRole("radio", { name: share }))
  press(dialog().getByRole("button", { name: share === "100%" ? "Close it all" : `Close ${share}` }))
}

describe("the trading page", () => {
  it("opens at the market and closes, a part and then the rest", async () => {
    feed(0.5)
    await open(<TradePage />)
    type("Margin", "1000")
    press("Long 2.9304 ETH")
    await advance(500)
    expect(news()).toBe("Long 2.9304 ETH opened at $3,412.50")
    expect(free("1,480.5")).toBe(true)

    const mine = rows()[0]
    closeShare(mine, "50%")
    await advance(800)
    await closed()
    expect(news()).toBe("Long 1.4652 ETH closed at $3,412.50")
    expect(document.activeElement).toBe(within(mine).getByRole("button"))

    closeShare(mine, "100%")
    await advance(800)
    await closed()
    expect(mine.isConnected).toBe(false)
    expect(free("2,480.5")).toBe(true)
    expect(document.activeElement?.textContent).toBe("Positions and orders")
  })

  it("fills a limit order once, when the price gets there", async () => {
    feed(0.5)
    await open(<TradePage />)
    const before = rows().length
    fireEvent.click(screen.getByRole("radio", { name: "Limit" }))
    type("Price", "3411.50")
    type("Margin", "100")
    submit("Margin")
    await advance(500)
    expect(news()).toContain("placed at $3,411.50")
    expect(screen.getByRole("radio", { name: "Orders 1" }).getAttribute("aria-checked") ?? "true").toBe("true")

    feed(0)
    await advance(1500)
    expect(news()).toContain("filled at $3,411.50")
    expect(screen.getByRole("radio", { name: "Orders 0" })).toBeTruthy()
    await advance(6000)
    fireEvent.click(screen.getByRole("radio", { name: `Positions ${before + 1}` }))
    expect(rows()).toHaveLength(before + 1)
  })

  it("puts what was just opened first, and what fills by itself last, so no row moves under a finger", async () => {
    feed(0.5)
    await open(<TradePage />)
    const before = rows()
    type("Margin", "100")
    submit("Margin")
    await advance(500)
    expect(rows().slice(1)).toEqual(before)

    const opened = rows()
    fireEvent.click(screen.getByRole("radio", { name: "Limit" }))
    type("Price", "3411.50")
    type("Margin", "100")
    submit("Margin")
    await advance(500)
    feed(0)
    await advance(1500)
    fireEvent.click(screen.getByRole("radio", { name: `Positions ${opened.length + 1}` }))
    expect(
      rows()
        .slice(0, -1)
        .map((row) => row.textContent!.slice(0, 20))
    ).toEqual(opened.map((row) => row.textContent!.slice(0, 20)))
  })

  it("fills in a share of what is available", async () => {
    feed(0.5)
    await open(<TradePage />)
    press("50% of what is available")
    expect(valueOf("Margin")).toBe("1240.25")
    expect(region("New order").getByText("1,240.25 USDC")).toBeTruthy()
  })

  it("forgets a price picked in the book when the ticket is opened for the market", async () => {
    feed(0.5)
    // A phone, where picking a price opens the ticket.
    const real = window.matchMedia.bind(window)
    vi.spyOn(window, "matchMedia").mockImplementation((query) => real(query.includes("min-width") ? "not all" : query))
    await open(<TradePage />)
    fireEvent.click(region("Order book").getAllByRole("button", { name: /3,41/ })[0])
    expect(dialog().getByRole("radio", { name: "Limit" }).getAttribute("aria-checked") ?? "true").toBe("true")
    await escape()
    press("Short")
    expect(dialog().getByRole<HTMLInputElement>("radio", { name: "Market" }).checked).toBe(true)
  })

  it("can't be left while a position closes", async () => {
    feed(0.5)
    await open(<TradePage />)
    closeShare(rows()[0], "50%")
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    press("Close")
    await advance(300)
    expect(dialog().getByRole("button", { name: "Closing" })).toBeTruthy()
    await advance(500)
    await closed()
  })

  it("fills a limit the market already beats at the market", async () => {
    feed(0.5)
    await open(<TradePage />)
    fireEvent.click(screen.getByRole("radio", { name: "Short" }))
    fireEvent.click(screen.getByRole("radio", { name: "Limit" }))
    type("Price", String(PRICE - 100))
    type("Margin", "100")
    submit("Margin")
    await advance(500)
    expect(news()).toContain("opened at $3,412.50")
  })

  it("gives the margin back when an order is cancelled", async () => {
    feed(0.5)
    await open(<TradePage />)
    fireEvent.click(screen.getByRole("radio", { name: "Limit" }))
    type("Price", "3000")
    type("Margin", "480.5")
    submit("Margin")
    await advance(500)
    expect(free("2,000")).toBe(true)
    // The second half of a double-click, which lands on whatever moved up under it.
    const cancel = within(rows()[0]).getByRole("button", { name: "Cancel long at $3,000.00" })
    fireEvent.click(cancel, { detail: 2 })
    expect(free("2,000")).toBe(true)
    press(cancel)
    expect(free("2,480.5")).toBe(true)
    expect(document.activeElement?.textContent).toBe("Positions and orders")
  })
})
