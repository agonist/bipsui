// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { SwapWidget, type SwapQuote, type SwapRequest, type SwapWidgetProps } from "./swap-widget"
import type { TokenOption } from "./token-select"

const ETH: TokenOption = {
  symbol: "ETH",
  name: "Ether",
  decimals: 18,
  usdPrice: 3000,
  balance: "2.481937402",
  reserve: "0.002",
}
const USDC: TokenOption = {
  symbol: "USDC",
  name: "USD Coin",
  decimals: 6,
  address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
  usdPrice: 1,
  balance: "5000",
}
const WBTC: TokenOption = {
  symbol: "WBTC",
  name: "Wrapped Bitcoin",
  decimals: 8,
  address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
  usdPrice: 97000,
  balance: "0.5",
}
const TOKENS = [ETH, USDC, WBTC]

type GetQuote = (request: SwapRequest) => Promise<SwapQuote>
type OnSwap = NonNullable<SwapWidgetProps["onSwap"]>

const QUOTE: SwapQuote = { amountOut: "4486.5", priceImpact: 0.04, networkFeeUsd: 1.84 }

// Motion keeps the requestAnimationFrame it finds when it loads, so the fake clock goes in before the
// imports and stays for the whole file: animation frames, the quote delay and the swap's reset then all
// move only when a test moves the clock. Swapping clocks between tests would strand Motion on a frame
// that never comes.
vi.hoisted(() => {
  vi.useFakeTimers()
})

beforeEach(() => {
  // Testing Library ends every user-event call on a setTimeout(0), which it moves on only under
  // Jest's fake timers. Pointing it at Vitest's keeps user-event from waiting forever.
  vi.stubGlobal("jest", { advanceTimersByTime: vi.advanceTimersByTime })
  // Motion puts the scroll back after measuring a height; jsdom has no scrollTo and logs about it.
  vi.spyOn(window, "scrollTo").mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderSwap(props: Partial<SwapWidgetProps> = {}) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const result = render(<SwapWidget tokens={TOKENS} {...props} />)
  return { user, ...result }
}

/** Lets `ms` pass on the fake clock, settling the promises (a quote, a swap) that resolve on the way. */
async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

/** The text a screen reader reads: Rolling Number hides its digit reels and gives the value once. */
function spokenText(element: Element): string {
  return Array.from(element.childNodes)
    .map((node) =>
      node instanceof Element
        ? node.getAttribute("aria-hidden") === "true"
          ? ""
          : spokenText(node)
        : (node.textContent ?? "")
    )
    .join("")
}

const payField = (symbol: string) =>
  screen.getByRole("textbox", { name: `Amount of ${symbol} to pay` }) as HTMLInputElement
const received = (symbol: string) => spokenText(screen.getByRole("status", { name: `Amount of ${symbol} to receive` }))
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement
/** The Swap button is never `disabled`, which would drop the focus of whoever pressed it. */
const isOff = (element: HTMLElement) => element.getAttribute("aria-disabled") === "true"
const flipButton = () => button("Switch the tokens you pay and receive")
/** Records what moves in the wells after a flip: which side it was, and how it starts. jsdom has no animate(). */
function watchEntrances() {
  const entrances: { side: "pay" | "receive"; from: Keyframe }[] = []
  const prototype = HTMLDivElement.prototype as { animate?: unknown }
  prototype.animate = function (this: HTMLDivElement, [from]: Keyframe[]) {
    entrances.push({ side: this.querySelector("input") ? "pay" : "receive", from })
  }
  onTestFinished(() => {
    delete prototype.animate
  })
  return entrances
}
/** A row of the details list: the value next to its label. */
const detail = (label: string) => screen.getByText(label).nextElementSibling?.textContent

async function pickToken(user: ReturnType<typeof userEvent.setup>, current: string, next: string) {
  await user.click(button(new RegExp(`^(Pay with|Receive) ${current}$`)))
  const list = screen.getByRole("listbox", { name: "Tokens" })
  await user.click(within(list).getByRole("option", { name: new RegExp(`^${next}\\b`) }))
  // The list fades out before it leaves the page.
  await wait(200)
}

describe("SwapWidget", () => {
  it("prices the default amount 250 ms after mounting, then shows what you receive and enables Swap", async () => {
    const getQuote = vi.fn<GetQuote>(async () => QUOTE)
    renderSwap({ defaultAmount: "1.5", getQuote })

    expect(payField("ETH").value).toBe("1.5")
    expect(received("USDC")).toBe("0")
    expect(isOff(button("Swap"))).toBe(true)

    await wait(249)
    expect(getQuote).not.toHaveBeenCalled()
    await wait(1)
    expect(getQuote.mock.calls).toEqual([[{ from: ETH, to: USDC, amountIn: "1.5" }]])
    expect(received("USDC")).toBe("4,486.5")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("asks for a quote only once typing has paused for 250 ms", async () => {
    const getQuote = vi.fn<GetQuote>(async () => ({ amountOut: "748.125" }))
    const { user } = renderSwap({ getQuote })
    expect(isOff(button("Enter an amount"))).toBe(true)

    await user.type(payField("ETH"), "0.2")
    await wait(200)
    await user.type(payField("ETH"), "5")
    await wait(249)
    expect(getQuote).not.toHaveBeenCalled()

    await wait(1)
    expect(getQuote.mock.calls).toEqual([[{ from: ETH, to: USDC, amountIn: "0.25" }]])
    expect(received("USDC")).toBe("748.125")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("drops a quote that arrives after the amount changed", async () => {
    const answers: ((quote: SwapQuote) => void)[] = []
    const getQuote = vi.fn<GetQuote>(() => new Promise((resolve) => answers.push(resolve)))
    const { user } = renderSwap({ getQuote })

    await user.type(payField("ETH"), "0.1")
    await wait(250)
    await user.type(payField("ETH"), "5")
    await act(async () => answers[0]({ amountOut: "299.1" }))
    expect(received("USDC")).toBe("0")
    expect(isOff(button("Swap"))).toBe(true)

    await wait(250)
    expect(getQuote).toHaveBeenLastCalledWith({ from: ETH, to: USDC, amountIn: "0.15" })
    await act(async () => answers[1]({ amountOut: "448.65" }))
    expect(received("USDC")).toBe("448.65")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("says Not enough ETH for an amount above the balance, to the last decimal", async () => {
    const { user } = renderSwap({ getQuote: async () => QUOTE })

    await user.type(payField("ETH"), "2.481937402")
    await wait(250)
    expect(isOff(button("Swap"))).toBe(false)

    await user.type(payField("ETH"), "1")
    expect(payField("ETH").value).toBe("2.4819374021")
    expect(isOff(button("Not enough ETH"))).toBe(true)
    // A price does not make it swappable.
    await wait(250)
    expect(isOff(button("Not enough ETH"))).toBe(true)
  })

  it("says it couldn't get a price when getQuote fails, and asks again for a new amount", async () => {
    const getQuote = vi
      .fn<GetQuote>()
      .mockRejectedValueOnce(new Error("No route"))
      .mockResolvedValue({ amountOut: "4516.41" })
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote })

    await wait(250)
    expect(isOff(button("Try again"))).toBe(false)
    expect(screen.getAllByText("Couldn't get a price.")).toHaveLength(2)
    expect(received("USDC")).toBe("0")

    await user.type(payField("ETH"), "1")
    await wait(250)
    expect(getQuote).toHaveBeenLastCalledWith({ from: ETH, to: USDC, amountIn: "1.51" })
    expect(received("USDC")).toBe("4,516.41")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("shows a later price for an amount whose first quote failed", async () => {
    const getQuote = vi.fn<GetQuote>().mockRejectedValueOnce(new Error("No route")).mockResolvedValue(QUOTE)
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote })
    await wait(250)

    await user.type(payField("ETH"), "1{Backspace}")
    await wait(250)
    expect(getQuote).toHaveBeenLastCalledWith({ from: ETH, to: USDC, amountIn: "1.5" })
    expect(received("USDC")).toBe("4,486.5")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("flips the tokens and carries the received amount over, cut to six decimals, until the new pair is priced", async () => {
    const getQuote = vi.fn<GetQuote>(async ({ from }) => ({
      amountOut: from.symbol === "ETH" ? "0.04612345" : "1.4998",
    }))
    // defaultTo finds a token by its address, in any case.
    const { user } = renderSwap({ defaultTo: WBTC.address?.toLowerCase(), defaultAmount: "1.5", getQuote })
    await wait(250)
    expect(received("WBTC")).toBe("0.046123")

    await user.click(flipButton())
    expect(payField("WBTC").value).toBe("0.046123")
    // The amounts go along with their tokens, but that stand-in is not a price and can't be swapped.
    expect(received("ETH")).toBe("1.5")
    expect(isOff(button("Swap"))).toBe(true)

    await wait(250)
    expect(getQuote).toHaveBeenLastCalledWith({ from: WBTC, to: ETH, amountIn: "0.046123" })
    expect(received("ETH")).toBe("1.4998")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("keeps each side in its own box on a flip: what is new comes in from close by", async () => {
    const entrances = watchEntrances()
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote: async () => QUOTE })
    await wait(250)

    await user.click(flipButton())
    expect(entrances).toEqual([
      { side: "pay", from: { opacity: 0.3, transform: "translateY(0.5rem)" } },
      { side: "receive", from: { opacity: 0.3, transform: "translateY(-0.5rem)" } },
    ])

    // From the keyboard it is there at once.
    entrances.length = 0
    flipButton().focus()
    await user.keyboard("{Enter}")
    expect(payField("ETH")).toBeTruthy()
    expect(entrances).toEqual([])

    // Where the token was just picked, it changes under the list that closes.
    await pickToken(user, "ETH", "USDC")
    expect(entrances.map(({ side }) => side)).toEqual(["receive"])
  })

  it("under reduced motion, only fades the wells in after a flip", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList
    )
    const entrances = watchEntrances()
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote: async () => QUOTE })
    await wait(250)

    await user.click(flipButton())
    expect(entrances.map(({ from }) => from)).toEqual([{ opacity: 0.3 }, { opacity: 0.3 }])
  })

  it("leaves the amount empty when flipped before the price arrives", async () => {
    const getQuote = vi.fn<GetQuote>(async () => QUOTE)
    const { user } = renderSwap({ getQuote })

    await user.type(payField("ETH"), "1.5")
    await user.click(flipButton())
    expect(payField("USDC").value).toBe("")
    expect(received("ETH")).toBe("0")

    await wait(250)
    expect(getQuote).not.toHaveBeenCalled()
    expect(isOff(button("Enter an amount"))).toBe(true)
  })

  it("flips the pair when the token on the other side is picked, and prices a newly picked token", async () => {
    const getQuote = vi.fn<GetQuote>(async () => QUOTE)
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote })
    await wait(250)

    await pickToken(user, "ETH", "USDC")
    expect(payField("USDC").value).toBe("4486.5")
    expect(received("ETH")).toBe("1.5")

    // Any other token replaces only its own side.
    await pickToken(user, "ETH", "WBTC")
    expect(payField("USDC").value).toBe("4486.5")
    await wait(250)
    expect(getQuote.mock.calls).toEqual([
      [{ from: ETH, to: USDC, amountIn: "1.5" }],
      [{ from: USDC, to: WBTC, amountIn: "4486.5" }],
    ])
    expect(received("WBTC")).toBe("4,486.5")
  })

  it("fills Max with the balance less the reserve kept for network fees", async () => {
    const { user } = renderSwap({ getQuote: async () => QUOTE })

    const max = button("Max")
    expect(max.title).toBe("Keeps 0.002 ETH for network fees")
    await user.click(max)
    expect(payField("ETH").value).toBe("2.479937402")
  })

  it("hands onSwap the request and its quote, shows the progress, then clears the amount", async () => {
    let finish: (() => void) | undefined
    const onSwap = vi.fn<OnSwap>(() => new Promise((resolve) => (finish = resolve)))
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote: async () => QUOTE, onSwap })
    await wait(250)

    await user.click(button("Swap"))
    expect(onSwap.mock.calls).toEqual([[{ from: ETH, to: USDC, amountIn: "1.5", quote: QUOTE }]])

    // Each step's label crossfades in.
    await wait(200)
    const swapping = button("Swapping")
    expect(swapping.getAttribute("aria-disabled")).toBe("true")
    expect(payField("ETH").disabled).toBe(true)
    expect(flipButton().disabled).toBe(true)
    expect(button("Pay with ETH").disabled).toBe(true)

    // Pressed again while it runs, it does not swap twice.
    await user.click(swapping)
    expect(onSwap).toHaveBeenCalledTimes(1)

    await act(async () => finish?.())
    await wait(200)
    expect(button("Swapped").getAttribute("aria-disabled")).toBe("true")

    // It resets 1.8 s later; the new label then crossfades in.
    await wait(1800)
    await wait(200)
    expect(payField("ETH").value).toBe("")
    expect(payField("ETH").disabled).toBe(false)
    const reset = button("Enter an amount")
    expect(isOff(reset)).toBe(true)
    // Whoever pressed it from the keyboard is still on it.
    expect(document.activeElement).toBe(reset)
  })

  it("fades the amounts out after a swap, then empties the field", async () => {
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote: async () => QUOTE, onSwap: async () => {} })
    await wait(250)
    const output = screen.getByRole("status", { name: "Amount of USDC to receive" })
    const worths = ["$4,500.00", "$4,486.50"].map((worth) => screen.getByText(worth).parentElement!)

    await user.click(button("Swap"))
    await wait(1790)
    expect(payField("ETH").classList.contains("opacity-0")).toBe(false)

    // First the amounts fade out where they are...
    await wait(60)
    expect(payField("ETH").value).toBe("1.5")
    expect(received("USDC")).toBe("4,486.5")
    for (const faded of [payField("ETH"), output, ...worths]) expect(faded.classList.contains("opacity-0")).toBe(true)

    // ...then the field empties and its placeholder fades back in.
    await wait(120)
    expect(payField("ETH").value).toBe("")
    expect(received("USDC")).toBe("0")
    expect(payField("ETH").classList.contains("opacity-0")).toBe(false)
    expect(output.classList.contains("opacity-0")).toBe(false)
  })

  it("keeps the Swap button's look while the same pair is priced again, still off", async () => {
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote: async () => QUOTE })
    await wait(250)
    expect(button("Swap").classList.contains("bg-primary")).toBe(true)

    await user.type(payField("ETH"), "1")
    const swap = button("Swap")
    expect(isOff(swap)).toBe(true)
    expect(swap.classList.contains("bg-primary")).toBe(true)

    await wait(250)
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("goes back to Swap, keeping the amount, when onSwap fails", async () => {
    const onSwap = vi.fn<OnSwap>().mockRejectedValue(new Error("Rejected in wallet"))
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote: async () => QUOTE, onSwap })
    await wait(250)

    await user.click(button("Swap"))
    await wait(200)
    expect(onSwap).toHaveBeenCalledTimes(1)
    expect(isOff(button("Swap"))).toBe(false)
    expect(payField("ETH").value).toBe("1.5")
    expect(screen.getAllByText("The swap didn't go through.")).toHaveLength(2)

    // It was about that swap: another amount takes it away.
    await user.type(payField("ETH"), "1")
    expect(screen.queryAllByText("The swap didn't go through.")).toHaveLength(0)
  })

  it("details the quote: the rate, which turns over when pressed, and the minimum received after slippage", async () => {
    const { user } = renderSwap({ defaultAmount: "1.5", slippage: 1, getQuote: async () => QUOTE })
    await wait(250)

    const rate = button(/^1 ETH =/)
    expect(spokenText(rate)).toBe("1 ETH = 2,991 USDC ($3,000.00)")
    await user.click(rate)
    expect(spokenText(rate)).toBe("1 USDC = 0.0003343 ETH ($1.00)")

    const more = button("Network fee $1.84, details")
    expect(more.getAttribute("aria-expanded")).toBe("false")
    await user.click(more)
    expect(more.getAttribute("aria-expanded")).toBe("true")
    expect(detail("Price impact")).toBe("0.04%")
    expect(detail("Max slippage")).toBe("1.00%")
    // 4,486.5 less 1%, in USDC's six decimals.
    expect(detail("Minimum received")).toBe("4,441.635 USDC")
    expect(detail("Network fee")).toBe("$1.84")
  })

  it("keeps the quoted rate while the next amount is priced", async () => {
    const { user } = renderSwap({ defaultAmount: "1", getQuote: async () => ({ amountOut: "2991" }) })
    await wait(250)
    expect(spokenText(button(/^1 ETH =/))).toBe("1 ETH = 2,991 USDC ($3,000.00)")

    await user.type(payField("ETH"), ".5")
    expect(spokenText(button(/^1 ETH =/))).toBe("1 ETH = 2,991 USDC ($3,000.00)")
  })
  it("asks for the amount a trailing decimal point means", async () => {
    const getQuote = vi.fn<GetQuote>(async () => QUOTE)
    const { user } = renderSwap({ getQuote })
    await user.type(payField("ETH"), "1.")
    await wait(250)
    expect(getQuote).toHaveBeenCalledTimes(1)
    expect(getQuote.mock.calls[0][0].amountIn).toBe("1")
  })

  it("names the details button, with the network fee when the quote has one", async () => {
    const { user, unmount } = renderSwap({ defaultAmount: "1", getQuote: async () => QUOTE })
    await wait(250)
    expect(button("Network fee $1.84, details").getAttribute("aria-expanded")).toBe("false")
    unmount()

    renderSwap({ defaultAmount: "1", getQuote: async () => ({ amountOut: "2991" }) })
    await wait(250)
    await user.click(button("Details"))
    expect(button("Details").getAttribute("aria-expanded")).toBe("true")
  })

  it("never swaps at a price from before the amount was cleared", async () => {
    const answers: ((quote: SwapQuote) => void)[] = []
    const getQuote = vi.fn<GetQuote>(() => new Promise((resolve) => answers.push(resolve)))
    const { user } = renderSwap({ defaultAmount: "1", getQuote })
    await wait(250)
    await act(async () => answers[0]({ amountOut: "3000" }))
    expect(isOff(button("Swap"))).toBe(false)

    await user.clear(payField("ETH"))
    await user.type(payField("ETH"), "1")
    expect(isOff(button("Swap"))).toBe(true)
    await wait(250)
    await act(async () => answers[1]({ amountOut: "2500" }))
    expect(received("USDC")).toBe("2,500")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("asks for the price again every 15 seconds, but not under a swap", async () => {
    let price = 3000
    const getQuote = vi.fn<GetQuote>(async () => ({ amountOut: String(price) }))
    const onSwap = vi.fn<OnSwap>(() => new Promise(() => {}))
    const { user } = renderSwap({ defaultAmount: "1", getQuote, onSwap })
    await wait(250)
    price = 2990
    await wait(15_000)
    expect(getQuote).toHaveBeenCalledTimes(2)
    expect(received("USDC")).toBe("2,990")

    await user.click(button("Swap"))
    await wait(45_000)
    expect(getQuote).toHaveBeenCalledTimes(2)
  })

  it("stops offering the last price when asking again fails, and picks up once it works", async () => {
    const getQuote = vi
      .fn<GetQuote>()
      .mockResolvedValueOnce(QUOTE)
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValue({ amountOut: "4500" })
    const { user } = renderSwap({ defaultAmount: "1.5", getQuote })
    await wait(250 + 15_000)
    expect(received("USDC")).toBe("0")

    await user.click(button("Try again"))
    await wait(250)
    expect(received("USDC")).toBe("4,500")
    expect(isOff(button("Swap"))).toBe(false)
  })

  it("reads a quote written with an exponent, and refuses one that pays nothing", async () => {
    const { unmount } = renderSwap({
      defaultAmount: "1",
      defaultTo: "WBTC",
      getQuote: async () => ({ amountOut: "1.5e-5" }),
    })
    await wait(250)
    expect(received("WBTC")).toBe("0.000015")
    unmount()

    for (const amountOut of ["0", "-1", "n/a"]) {
      const view = renderSwap({ defaultAmount: "1", getQuote: async () => ({ amountOut }) })
      await wait(250)
      expect(isOff(button("Try again"))).toBe(false)
      view.unmount()
    }
  })

  it("never puts one token on both sides", () => {
    const view = renderSwap({ defaultTo: "ETH" })
    expect(payField("USDC")).toBeDefined()
    expect(received("ETH")).toBe("0")
    view.unmount()

    renderSwap({ defaultFrom: "USDC" })
    expect(payField("USDC")).toBeDefined()
    expect(received("ETH")).toBe("0")
  })

  it("applies the defaults once the tokens arrive, then keeps the pair", () => {
    const { rerender } = render(<SwapWidget tokens={[]} defaultFrom="WBTC" defaultTo="USDC" />)
    expect(screen.getAllByRole("button", { name: /^Select the token to/ })).toHaveLength(2)

    rerender(<SwapWidget tokens={TOKENS} defaultFrom="WBTC" defaultTo="USDC" />)
    expect(payField("WBTC")).toBeDefined()
    expect(received("USDC")).toBe("0")

    // Sorted again by balance, say.
    rerender(<SwapWidget tokens={[USDC, WBTC, ETH]} defaultFrom="WBTC" defaultTo="USDC" />)
    expect(payField("WBTC")).toBeDefined()
  })

  it("cuts the amount to the decimals of the token it moves to", async () => {
    const { user } = renderSwap({ defaultTo: "WBTC", getQuote: async () => QUOTE })
    await user.click(button("Max"))
    expect(payField("ETH").value).toBe("2.479937402")
    await pickToken(user, "ETH", "USDC")
    expect(payField("USDC").value).toBe("2.479937")
    await user.type(payField("USDC"), "{Backspace}")
    expect(payField("USDC").value).toBe("2.47993")
  })

  it("says beside the amount received what a costly price takes, without opening the details", async () => {
    renderSwap({ defaultAmount: "1.5", getQuote: async () => ({ ...QUOTE, priceImpact: 5.46 }) })
    await wait(250)
    expect(screen.getByText("(-5.46%)").parentElement?.classList.contains("text-negative")).toBe(true)
  })

  it("keeps quiet about a price impact that hardly matters", async () => {
    renderSwap({ defaultAmount: "1.5", getQuote: async () => ({ ...QUOTE, priceImpact: 0.4 }) })
    await wait(250)
    expect(screen.queryByText(/^\(-/)).toBeNull()
  })

  it("leaves the price impact out when the quote has none", async () => {
    const { user } = renderSwap({ defaultAmount: "1", getQuote: async () => ({ amountOut: "2991" }) })
    await wait(250)
    await user.click(button("Details"))
    expect(screen.queryByText("Price impact")).toBeNull()
    expect(screen.getByText("Minimum received")).toBeDefined()
  })

  it("tells the app about the pair, the amount and the price, and takes its own action button", async () => {
    const onChange = vi.fn<NonNullable<SwapWidgetProps["onChange"]>>()
    const { user } = renderSwap({
      getQuote: async () => QUOTE,
      onChange,
      action: <button type="button">Connect wallet</button>,
    })
    expect(onChange).toHaveBeenLastCalledWith({ from: ETH, to: USDC, amountIn: "", quote: null })
    await user.type(payField("ETH"), "1.5")
    expect(onChange).toHaveBeenLastCalledWith({ from: ETH, to: USDC, amountIn: "1.5", quote: null })
    await wait(250)
    expect(onChange).toHaveBeenLastCalledWith({ from: ETH, to: USDC, amountIn: "1.5", quote: QUOTE })
    expect(button("Connect wallet")).toBeDefined()
    expect(screen.queryByRole("button", { name: "Swap" })).toBeNull()
  })
})
