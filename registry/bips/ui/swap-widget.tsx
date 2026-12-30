"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatFiat,
  formatPercent,
  formatPrice,
  formatUnits,
  isZeroAmount,
  maxSpendable,
  parseUnits,
  sanitizeAmountInput,
  toDecimalString,
} from "@/registry/bips/lib/crypto-format"
import {
  DRAW_INLINE,
  EASE_OUT,
  EASE_OUT_CSS,
  HIGHLIGHT,
  SPIN_DURATION,
  labelSwap,
  placePopover,
  popoverMotion,
  usePrefersReducedMotion,
} from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { tokenKey } from "@/registry/bips/ui/token-icon"
import { TokenSelect, type TokenOption } from "@/registry/bips/ui/token-select"

export interface SwapRequest {
  /** The token to pay with. */
  from: TokenOption
  /** The token to receive. */
  to: TokenOption
  /** Amount to pay, as a decimal string. */
  amountIn: string
}

export interface SwapQuote {
  /** Amount received, as a decimal string. */
  amountOut: string
  /** How far the trade moves the price, in percent. */
  priceImpact?: number
  /** Network fee in USD. */
  networkFeeUsd?: number
}

/** What the widget holds, for `onChange`. */
export interface SwapState {
  /** The token to pay with. */
  from: TokenOption | null
  /** The token to receive. */
  to: TokenOption | null
  /** Amount to pay, as a decimal string. Empty while nothing is typed. */
  amountIn: string
  /** The price for exactly this pair and amount. Null while there is none to swap at. */
  quote: SwapQuote | null
}

export interface SwapWidgetProps extends Omit<React.ComponentProps<"div">, "children" | "onChange" | "title"> {
  /** Tokens the person can swap between. They can arrive after the first render. */
  tokens: TokenOption[]
  /** Key (address or symbol) of the token to pay with at first. Default: the first token `defaultTo` leaves. */
  defaultFrom?: string
  /** Key of the token to receive at first. Default: the first token that isn't being paid with. */
  defaultTo?: string
  /** Amount to pay at first, as a decimal string. It is priced as soon as the widget mounts. */
  defaultAmount?: string
  /**
   * Prices a swap. Called 250 ms after the amount or tokens stop changing.
   * Default: an estimate from each token's `usdPrice`, for demos only.
   */
  getQuote?: (request: SwapRequest) => SwapQuote | Promise<SwapQuote>
  /** Asks for the price again this often, in milliseconds, while the page is visible. Default 15000; 0 never does. */
  refreshInterval?: number
  /** Runs the swap. The button shows progress until the promise settles. Throw to show that it failed. */
  onSwap?: (request: SwapRequest & { quote: SwapQuote }) => void | Promise<void>
  /** Called after the first render and when the pair, the amount or the price changes. */
  onChange?: (state: SwapState) => void
  /** Text at the top. Default "Swap". Null leaves the row out where something else says it, such as a dialog's title. */
  title?: React.ReactNode
  /** Maximum slippage in percent, used for "Minimum received". Default 0.5. */
  slippage?: number
  /** Replaces the slippage shown in the corner, for example with a button that opens SlippageSettings. */
  settings?: React.ReactNode
  /** Replaces the Swap button, for example with "Connect wallet" or an ApproveButton. */
  action?: React.ReactNode
}

type Side = "pay" | "receive"
type Phase = "idle" | "swapping" | "done"

// In rem, like the type inside, so the card grows with the browser's text size.
const WELL_HEIGHT = "7.75rem"
const QUOTE_DELAY = 250

// --warning is too light for text on a light card. Mixing in the foreground darkens it there
// and lightens it on a dark card.
const CAUTION_TEXT = "text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-foreground))]"
// Price impact, in percent, worth a second look.
const COSTLY = 1

// After a flip, what a well now holds comes a little way from the side of the other one. It never leaves its well.
const ENTER_FROM = { pay: "translateY(0.5rem)", receive: "translateY(-0.5rem)" }

/**
 * A token swap card. Flip the pair and the amounts change places with their
 * tokens; the quote rolls into place as prices arrive.
 */
export function SwapWidget({
  tokens,
  defaultFrom,
  defaultTo,
  defaultAmount = "",
  getQuote = estimateQuote,
  refreshInterval = 15_000,
  onSwap,
  onChange,
  title = "Swap",
  slippage = 0.5,
  settings,
  action,
  className,
  ...props
}: SwapWidgetProps) {
  const reduceMotion = usePrefersReducedMotion()
  const [pair, setPair] = React.useState<Pair>({ pay: null, receive: null })
  // Filled once the tokens are here, then kept: a list that is sorted again doesn't change the pair.
  const filled = fillPair(pair, tokens, defaultFrom, defaultTo)
  if (filled !== pair) setPair(filled)
  const [amountIn, setAmountIn] = React.useState(defaultAmount)
  // `amountIn`: what the quote was for, which the rate is worked out from while the next one loads.
  // `provisional`: a flip's stand-in, where the amounts traded places but no price was asked yet, or
  // a price from before the amount changed. It shows as loading and can't be swapped.
  const [quoteState, setQuoteState] = React.useState<{
    key: string
    amountIn: string
    quote: SwapQuote
    provisional?: boolean
  } | null>(null)
  // The request whose quote failed, so the button can say why it is off instead of waiting forever.
  const [quoteError, setQuoteError] = React.useState<string | null>(null)
  // The request whose swap failed. Editing the amount or the pair takes the message away.
  const [swapError, setSwapError] = React.useState<string | null>(null)
  // Counts "Try again", which asks for the same request once more.
  const [attempt, setAttempt] = React.useState(0)
  // Half a turn for each flip. One from the keyboard happens at once.
  const [arrows, setArrows] = React.useState({ rotate: 0, instant: false })
  const [inverted, setInverted] = React.useState(false)
  const [phase, setPhase] = React.useState<Phase>("idle")
  // After a swap, the amounts fade out before the field empties, so nothing snaps.
  const [clearing, setClearing] = React.useState(false)
  const [payFocused, setPayFocused] = React.useState(false)
  // One timer at a time, for both steps of the reset, so unmounting clears whichever is pending.
  const resetTimer = React.useRef<number | undefined>(undefined)
  const rows = React.useRef<Record<Side, HTMLDivElement | null>>({ pay: null, receive: null })

  const find = (key: string | null) => tokens.find((token) => tokenKey(token) === key) ?? null
  const from = find(filled.pay)
  const to = find(filled.receive)

  const hasAmount = amountIn !== "" && !isZeroAmount(amountIn)
  // "1." is still being typed: the request carries the amount it means.
  const request: SwapRequest | null = from && to && hasAmount ? { from, to, amountIn: toDecimalString(amountIn) } : null
  const requestKey = request ? quoteKey(request.from, request.to, request.amountIn) : null

  // The effects read the newest props without re-running on every render.
  const latest = React.useRef({ request, getQuote, refreshInterval, onChange, busy: phase !== "idle" })
  React.useEffect(() => {
    latest.current = { request, getQuote, refreshInterval, onChange, busy: phase !== "idle" }
  })
  React.useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  React.useEffect(() => {
    if (!requestKey) return
    let cancelled = false
    let timer = window.setTimeout(ask, QUOTE_DELAY)
    let pricedAt = 0

    async function ask() {
      const { request: current, getQuote: quote } = latest.current
      if (!current) return
      try {
        const result = readQuote(await quote(current))
        if (cancelled) return
        pricedAt = Date.now()
        setQuoteState({ key: requestKey!, amountIn: current.amountIn, quote: result })
        setQuoteError(null)
      } catch {
        if (cancelled) return
        // Of a refresh too: the price on screen is one nobody stands behind any more.
        setQuoteError(requestKey)
      }
      askLater()
    }
    function askLater() {
      const interval = latest.current.refreshInterval
      window.clearTimeout(timer)
      if (interval > 0) timer = window.setTimeout(refresh, interval)
    }
    function refresh() {
      // Not under a swap that is running at this price, nor for a page no one is looking at.
      if (latest.current.busy) askLater()
      else if (!document.hidden) void ask()
    }
    function onVisible() {
      const interval = latest.current.refreshInterval
      if (document.hidden || pricedAt === 0 || interval <= 0 || Date.now() - pricedAt < interval) return
      window.clearTimeout(timer)
      if (!latest.current.busy) expire()
      refresh()
    }
    // A price holds only as long as its request does: back on the same amount, it is asked again.
    function expire() {
      setQuoteState((state) => (state?.key === requestKey ? { ...state, provisional: true } : state))
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
      expire()
      setQuoteError((failed) => (failed === requestKey ? null : failed))
    }
  }, [requestKey, attempt])

  const quoteFailed = requestKey !== null && quoteError === requestKey
  const activeQuote = quoteState && quoteState.key === requestKey ? quoteState.quote : null
  const provisional = Boolean(activeQuote && quoteState?.provisional)
  const loading = Boolean(request) && !quoteFailed && (!activeQuote || provisional)
  const samePair = Boolean(from && to && quoteState?.key.startsWith(`${tokenKey(from)}>${tokenKey(to)}:`))
  const shownQuote = quoteFailed ? null : (activeQuote ?? (loading && samePair ? quoteState?.quote : null))
  const amountOut = hasAmount && shownQuote ? shownQuote.amountOut : ""

  const insufficient = Boolean(
    // Once swapped, what is left can be less than what was just paid: that isn't a problem.
    phase === "idle" && from?.balance !== undefined && hasAmount && compareAmounts(amountIn, from.balance) > 0
  )
  // Only a real quote for exactly this request can be swapped: never a stand-in or an old price.
  const canSwap = Boolean(request && activeQuote && !provisional && !quoteFailed && !insufficient && phase === "idle")
  const canRetry = quoteFailed && !insufficient && phase === "idle"
  const swapFailed = requestKey !== null && swapError === requestKey && phase === "idle"

  const price = activeQuote && !provisional && !quoteFailed ? activeQuote : null
  const state = React.useRef<SwapState>({ from, to, amountIn, quote: price })
  React.useEffect(() => {
    state.current = { from, to, amountIn, quote: price }
  })
  const fromKey = from && tokenKey(from)
  const toKey = to && tokenKey(to)
  React.useEffect(() => {
    latest.current.onChange?.(state.current)
  }, [fromKey, toKey, amountIn, price])
  // Every keystroke re-prices the pair. Meanwhile the button keeps its look, still off, rather
  // than blinking muted at each pause in typing.
  const refreshing = phase === "idle" && hasAmount && !insufficient && loading && samePair && shownQuote !== null

  const label =
    phase === "swapping"
      ? "Swapping"
      : phase === "done"
        ? "Swapped"
        : !from || !to
          ? "Select a token"
          : !hasAmount
            ? "Enter an amount"
            : insufficient
              ? `Not enough ${from.symbol}`
              : quoteFailed
                ? "Try again"
                : "Swap"
  const message = canRetry ? "Couldn't get a price." : swapFailed ? "The swap didn't go through." : ""
  // Said out loud when it changes: the steps of a swap, and what is in its way.
  const announcement = phase !== "idle" || insufficient ? label : message

  /** `picked`: the side whose list a token was just picked from. It changes in place, under the list that closes. */
  function flip(keyboard: boolean, picked?: Side) {
    // Only the quote for exactly this amount travels: an older one, still on screen while the
    // next loads, was for a different amount.
    const settled = hasAmount && activeQuote ? activeQuote.amountOut : ""
    const nextAmountIn = settled ? cutDecimals(settled, Math.min(to?.decimals ?? 6, 6)) : ""
    setPair({ pay: filled.receive, receive: filled.pay })
    setArrows(({ rotate }) => ({ rotate: rotate + 180, instant: keyboard }))
    if (!keyboard) {
      if (picked !== "pay") enter("pay")
      if (picked !== "receive") enter("receive")
    }
    setAmountIn(nextAmountIn)
    if (from && to && nextAmountIn && activeQuote) {
      // A stand-in so the amounts go along with their tokens. It shows as loading and can't be
      // swapped: the real quote for the reversed pair replaces it.
      setQuoteState({
        key: quoteKey(to, from, nextAmountIn),
        amountIn: nextAmountIn,
        quote: { ...activeQuote, amountOut: amountIn },
        provisional: true,
      })
    }
  }

  function enter(side: Side) {
    const row = rows.current[side]
    // jsdom has no animate().
    if (!row || typeof row.animate !== "function") return
    // Not from nothing: with both wells empty for a frame, the card would blink.
    const start: Keyframe = reduceMotion ? { opacity: 0.3 } : { opacity: 0.3, transform: ENTER_FROM[side] }
    row.animate([start, reduceMotion ? { opacity: 1 } : { opacity: 1, transform: "none" }], {
      duration: 200,
      easing: EASE_OUT_CSS,
    })
  }

  function pick(side: Side, token: TokenOption, keyboard: boolean) {
    const key = tokenKey(token)
    if (filled[side === "pay" ? "receive" : "pay"] === key) {
      flip(keyboard, side)
      return
    }
    setPair((current) => ({ ...current, [side]: key }))
    // 2.479937402 ETH isn't an amount of USDC, which has six decimals.
    if (side === "pay" && (amountIn.split(".")[1]?.length ?? 0) > token.decimals) {
      setAmountIn(cutDecimals(amountIn, token.decimals))
    }
  }

  async function swap() {
    // The button stays focusable while it is off, so presses still arrive.
    if (canRetry) setAttempt((count) => count + 1)
    if (!canSwap || !request || !activeQuote) return
    setPhase("swapping")
    setSwapError(null)
    try {
      await onSwap?.({ ...request, quote: activeQuote })
    } catch {
      setSwapError(requestKey)
      setPhase("idle")
      return
    }
    setPhase("done")
    window.clearTimeout(resetTimer.current)
    resetTimer.current = window.setTimeout(() => {
      setClearing(true)
      // As long as the amounts take to fade out (FADE_OUT); the empty field then fades in.
      resetTimer.current = window.setTimeout(() => {
        setPhase("idle")
        setAmountIn("")
        setClearing(false)
      }, 120)
    }, 1800)
  }

  const busy = phase !== "idle"
  // The amounts fade out quickly after a swap, and the empty field fades back in at the usual pace.
  const clearFade = cn(
    "transition-opacity ease-[cubic-bezier(0.23,1,0.32,1)]",
    clearing ? "opacity-0 duration-[120ms]" : "duration-200"
  )

  return (
    <div
      {...props}
      className={cn(
        "relative flex w-full max-w-[26rem] flex-col rounded-4xl border bg-card p-2 text-card-foreground shadow-sm",
        className
      )}
    >
      {(title !== null || settings) && (
        <div className="flex min-h-9 items-center justify-between gap-3 px-3 pb-2">
          <h3 className="text-base font-semibold">{title}</h3>
          {settings ?? (
            <span className="rounded-4xl bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
              {formatPercent(slippage, { signed: false })} slippage
            </span>
          )}
        </div>
      )}

      <div className="relative flex shrink-0 flex-col gap-1">
        {(["pay", "receive"] as const).map((side) => {
          const isPay = side === "pay"
          const token = isPay ? from : to
          const amount = isPay ? amountIn : amountOut
          const worth = amount && token?.usdPrice !== undefined ? Number(amount) * token.usdPrice : undefined
          const impact = !isPay && amount ? (shownQuote?.priceImpact ?? 0) : 0
          return (
            <div
              key={side}
              // Raised while its token list is open or closing, which would otherwise end up under the other well.
              className={cn(
                "@container relative flex flex-col justify-between rounded-2xl border bg-muted/60 p-3.5 transition-colors duration-200 has-[[role=dialog]]:z-20",
                isPay && payFocused ? "border-ring/40 bg-muted/40" : "border-transparent"
              )}
              style={{ height: WELL_HEIGHT }}
            >
              <span aria-hidden className="text-sm text-muted-foreground">
                {isPay ? "You pay" : "You receive"}
              </span>
              <div
                ref={(node) => {
                  rows.current[side] = node
                }}
                className="flex flex-col gap-1.5"
              >
                <div className="flex items-center gap-3">
                  <div
                    // Room for every digit at the smallest size (0.45rem each): a long symbol gives way first.
                    className="@container min-w-[min(50%,calc(var(--chars)*0.45rem))] flex-1"
                    style={{ "--chars": digitWidths(isPay ? amount : formatOut(amount)) } as React.CSSProperties}
                  >
                    <div
                      // Amounts are never cut: the type shrinks until the digits fit, from 2rem down to 0.75rem.
                      className="h-10 text-[length:clamp(0.75rem,calc(100cqi/var(--chars)*1.6),2rem)] leading-10 font-medium tracking-tight"
                    >
                      {isPay ? (
                        <input
                          inputMode="decimal"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="0"
                          disabled={busy}
                          aria-label={token ? `Amount of ${token.symbol} to pay` : "Amount to pay"}
                          value={amountIn}
                          onFocus={() => setPayFocused(true)}
                          onBlur={() => setPayFocused(false)}
                          onChange={(event) => {
                            const clean = sanitizeAmountInput(event.target.value, token?.decimals ?? 18, amountIn)
                            keepCaret(event.currentTarget, event.target.value, clean)
                            setAmountIn(clean)
                          }}
                          onPaste={(event) => {
                            // Pasted amounts may be grouped or carry a symbol: "1,234.56", "1.234,56", "2.5 ETH".
                            event.preventDefault()
                            const input = event.currentTarget
                            const start = input.selectionStart ?? amountIn.length
                            const end = input.selectionEnd ?? amountIn.length
                            const text =
                              amountIn.slice(0, start) + event.clipboardData.getData("text") + amountIn.slice(end)
                            const clean = sanitizeAmountInput(text, token?.decimals ?? 18, amountIn, { pasted: true })
                            setAmountIn(clean)
                            // The caret goes after what was pasted, not to the end.
                            const after = clean.length - (amountIn.length - end)
                            requestAnimationFrame(() => input.setSelectionRange(after, after))
                          }}
                          className={cn(
                            "w-full bg-transparent tabular-nums outline-none placeholder:text-muted-foreground/60",
                            clearFade
                          )}
                        />
                      ) : (
                        <output
                          aria-label={token ? `Amount of ${token.symbol} to receive` : "Amount to receive"}
                          className={cn(
                            "block",
                            loading && "opacity-45",
                            clearFade,
                            !amount && "text-muted-foreground/60"
                          )}
                        >
                          {/* Quotes that follow typing change in place; the roll is for the rest. */}
                          {amount ? (
                            // Another token's amount is another number: it is there at once.
                            <RollingNumber key={toKey} value={amount} format={formatOut} animated={!payFocused} />
                          ) : (
                            "0"
                          )}
                        </output>
                      )}
                    </div>
                  </div>
                  <TokenSelect
                    tokens={tokens}
                    value={token}
                    onValueChange={(next, { keyboard }) => pick(side, next, keyboard)}
                    align="end"
                    disabled={busy}
                    aria-label={
                      token
                        ? `${isPay ? "Pay with" : "Receive"} ${token.symbol}`
                        : `Select the token to ${isPay ? "pay with" : "receive"}`
                    }
                  />
                </div>
                <div
                  className={cn(
                    // One line. Where both sides don't fit, the second wraps out of sight: what the amount is worth
                    // on the side you pay, the balance on the side you receive, but never what the price costs you.
                    "flex h-5 flex-wrap items-center justify-between gap-3 text-[0.8125rem] text-muted-foreground tabular-nums [clip-path:inset(-0.75rem)]",
                    isPay && "flex-row-reverse"
                  )}
                >
                  <span className={cn("me-auto whitespace-nowrap", clearFade)}>
                    {worth !== undefined && <bdi>{formatFiat(worth, { compact: worth >= 1e9 })}</bdi>}
                    {/* A price that costs this much is said here, not only in the details below. */}
                    {impact >= COSTLY && (
                      <span className={cn("ms-1", impactTone(impact))}>
                        <span className="sr-only">price impact </span>
                        <bdi>({formatPercent(-impact)})</bdi>
                      </span>
                    )}
                  </span>
                  {token?.balance !== undefined && (
                    <span className={cn("flex shrink-0 items-center gap-1.5", isPay && "order-first")}>
                      <span className={cn(isPay && insufficient && "text-negative")}>
                        {/* With very large text the number needs the room. */}
                        <span className="@max-[10rem]:sr-only">Balance</span>{" "}
                        <bdi>{formatAmount(token.balance, { maximumFractionDigits: 4, compact: true })}</bdi>
                      </span>
                      {isPay && !isZeroAmount(token.balance) && (
                        <button
                          type="button"
                          // Keeps the token's reserve back, so the swap can still pay its network fee.
                          disabled={busy || isZeroAmount(maxSpendable(token.balance, token.reserve, token.decimals))}
                          title={
                            token.reserve
                              ? `Keeps ${formatAmount(token.reserve)} ${token.symbol} for network fees`
                              : undefined
                          }
                          onClick={() => setAmountIn(maxSpendable(token.balance ?? "0", token.reserve, token.decimals))}
                          // The before: box gives a finger more to hit than the word, short of the token pill above.
                          className={cn(
                            "relative cursor-pointer touch-manipulation rounded-md px-1.5 py-0.5 text-xs font-semibold text-foreground select-none disabled:cursor-default",
                            "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97] active:bg-accent",
                            "before:absolute before:-inset-x-2 before:-top-1.5 before:-bottom-3"
                          )}
                        >
                          Max
                        </button>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )
        })}

        <motion.button
          type="button"
          onClick={(event) => flip(event.detail === 0)}
          disabled={busy}
          aria-label="Switch the tokens you pay and receive"
          className={cn(
            "absolute left-1/2 z-10 -ml-5 grid size-10 cursor-pointer place-items-center rounded-xl border-4 border-card bg-muted text-foreground disabled:cursor-default",
            "transition-colors duration-150 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:bg-accent disabled:opacity-60"
          )}
          // Centred on the gap: 7.75rem and half of 0.25rem, less half its own 2.5rem.
          style={{ top: "6.625rem" }}
          animate={{ rotate: arrows.rotate }}
          // The press stays under reduced motion: it answers the finger and moves nothing.
          whileTap={{ scale: 0.97 }}
          transition={{
            ...(reduceMotion || arrows.instant ? { duration: 0 } : HIGHLIGHT),
            scale: { duration: 0.15, ease: EASE_OUT },
          }}
        >
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            {/* Two arrows, one each way: it reads the same after every half turn. */}
            <path d="m3 16 4 4 4-4M7 20V4M21 8l-4-4-4 4M17 4v16" />
          </svg>
        </motion.button>
      </div>

      {/* One line that is always there, so the button under it stays put: the price, or why there is none. */}
      <div className="@container relative my-1 flex min-h-9 items-center px-3 text-[0.8125rem] leading-5">
        {message ? (
          <p aria-hidden className="text-negative">
            {message}
          </p>
        ) : from && to && hasAmount && shownQuote ? (
          <SwapDetails
            from={from}
            to={to}
            amountIn={quoteState?.amountIn ?? amountIn}
            quote={shownQuote}
            slippage={slippage}
            inverted={inverted}
            onInvert={() => setInverted((value) => !value)}
            animateRate={!payFocused}
          />
        ) : (
          from?.usdPrice &&
          to?.usdPrice && (
            <p className="[overflow-wrap:anywhere] text-muted-foreground tabular-nums">
              <bdi>
                1 {from.symbol} ≈ {formatRate(from.usdPrice / to.usdPrice)} {to.symbol}
              </bdi>
            </p>
          )
        )}
      </div>

      {action === undefined ? (
        <button
          type="button"
          // Never `disabled`, which would drop the focus of whoever pressed it from the keyboard.
          aria-disabled={!(canSwap || canRetry) || undefined}
          onClick={swap}
          className={cn(
            // Made taller than it is, such as in a dialog, the card keeps its button at the bottom.
            "mt-auto grid h-14 w-full shrink-0 cursor-pointer touch-manipulation place-items-center overflow-hidden rounded-2xl px-4 text-base font-semibold select-none aria-disabled:cursor-default",
            "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] aria-disabled:pointer-events-none",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
            phase === "done"
              ? "bg-positive/15 text-positive"
              : canSwap || refreshing || phase === "swapping"
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : insufficient
                  ? "bg-negative/10 text-negative"
                  : canRetry
                    ? "bg-muted text-foreground hover:bg-muted-foreground/20"
                    : "bg-muted text-muted-foreground"
          )}
        >
          {/* Keyed by phase: labels that change while typing swap in place; only the swap's own steps animate. */}
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={phase}
              className="col-start-1 row-start-1 flex items-center gap-2"
              {...labelSwap(reduceMotion)}
            >
              {phase === "swapping" && <Spinner />}
              {phase === "done" && (
                <svg
                  className="size-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <motion.path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    initial={reduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={DRAW_INLINE}
                  />
                </svg>
              )}
              {label}
            </motion.span>
          </AnimatePresence>
        </button>
      ) : (
        <div className="mt-auto">{action}</div>
      )}
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  )
}

interface SwapDetailsProps {
  from: TokenOption
  to: TokenOption
  amountIn: string
  quote: SwapQuote
  slippage: number
  inverted: boolean
  onInvert: () => void
  animateRate: boolean
}

function SwapDetails({ from, to, amountIn, quote, slippage, inverted, onInvert, animateRate }: SwapDetailsProps) {
  // Whether the last opening or closing came from the keyboard: it then happens at once.
  const [{ open, instant }, setOpen] = React.useState({ open: false, instant: false })
  const root = React.useRef<HTMLDivElement>(null)
  const rate = Number(quote.amountOut) / Number(amountIn)
  const shownRate = inverted ? 1 / rate : rate
  const base = inverted ? to : from
  const counter = inverted ? from : to
  // In base units, so the minimum is cut like any amount and never goes through a float.
  const decimals = to.decimals
  const minimum = formatUnits(
    (parseUnits(quote.amountOut, decimals) * BigInt(Math.round((100 - slippage) * 1e4))) / BigInt(1e6),
    decimals
  )
  const impact = quote.priceImpact
  const detailsId = React.useId()
  const reduceMotion = usePrefersReducedMotion()
  const popover = popoverMotion({ reduceMotion, openInstant: instant, closeInstant: instant })

  React.useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen({ open: false, instant: false })
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [open])

  return (
    // The list opens against the row, which is `relative`: over the card, not in it, so nothing moves to make room.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape from the button or the list inside
    <div
      ref={root}
      className="w-full min-w-0"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return
        event.preventDefault()
        setOpen({ open: false, instant: true })
      }}
      onBlur={(event) => {
        if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen({ open: false, instant: true })
      }}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <button
          type="button"
          onClick={onInvert}
          // Wraps rather than cuts: "1 PT-sUSDE-27MAR2025 = …" must still show the rate.
          className="min-w-0 flex-1 basis-32 cursor-pointer text-start [overflow-wrap:anywhere] text-muted-foreground tabular-nums transition-colors duration-150 hover:text-foreground active:text-foreground"
        >
          1 {base.symbol} ={" "}
          <RollingNumber
            // The rate the other way round is another number, not a new value of this one: it doesn't roll there.
            key={`${tokenKey(base)}>${tokenKey(counter)}`}
            value={shownRate}
            format={(value) => formatRate(Number(value))}
            animated={animateRate}
          />{" "}
          {counter.symbol}
          {base.usdPrice !== undefined && (
            // Left out on a narrow card, where it would take a second line.
            <span className="hidden text-muted-foreground/70 @min-[21rem]:inline"> ({formatPrice(base.usdPrice)})</span>
          )}
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={detailsId}
          // Named in full: the fee alone, or nothing at all without one, says little about what it opens.
          aria-label={
            quote.networkFeeUsd !== undefined ? `Network fee ${formatFiat(quote.networkFeeUsd)}, details` : "Details"
          }
          onClick={(event) => setOpen({ open: !open, instant: event.detail === 0 })}
          className="ms-auto flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1 text-muted-foreground transition-colors duration-150 hover:text-foreground active:text-foreground"
        >
          {quote.networkFeeUsd !== undefined && (
            <>
              <GasIcon />
              <bdi className="tabular-nums">{formatFiat(quote.networkFeeUsd)}</bdi>
            </>
          )}
          <svg
            className={cn(
              "size-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
              instant && "transition-none",
              open && "rotate-180"
            )}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>
      <AnimatePresence custom={popover.custom}>
        {open && (
          <motion.div
            id={detailsId}
            {...popover.props}
            ref={placePopover}
            className="absolute inset-x-0 top-full z-50 mt-1 rounded-2xl border bg-popover px-4 py-3 text-popover-foreground shadow-xl shadow-black/5"
          >
            <dl className="space-y-1.5 tabular-nums">
              {/* Not known isn't the same as none: without a figure there is no row. */}
              {impact !== undefined && Number.isFinite(impact) && (
                <DetailRow label="Price impact">
                  <span className={impactTone(impact)}>
                    {impact < 0.01 ? "<0.01%" : formatPercent(impact, { signed: false })}
                  </span>
                </DetailRow>
              )}
              <DetailRow label="Max slippage">{formatPercent(slippage, { signed: false })}</DetailRow>
              <DetailRow label="Minimum received">
                {formatAmount(minimum, { maximumFractionDigits: 6 })} {to.symbol}
              </DetailRow>
              {quote.networkFeeUsd !== undefined && (
                <DetailRow label="Network fee">{formatFiat(quote.networkFeeUsd)}</DetailRow>
              )}
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">
        <bdi>{children}</bdi>
      </dd>
    </div>
  )
}

function Spinner() {
  const reduceMotion = usePrefersReducedMotion()
  return (
    <svg
      className={cn("size-4", reduceMotion ? "animate-pulse" : "animate-spin")}
      style={reduceMotion ? undefined : { animationDuration: SPIN_DURATION }}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

function GasIcon() {
  return (
    <svg
      className="size-3.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M15 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h5" />
    </svg>
  )
}

/** Finds a token by address (any case) or symbol and returns its key. */
function resolveKey(tokens: TokenOption[], wanted: string | undefined) {
  if (!wanted) return null
  const match = tokens.find((token) => token.address?.toLowerCase() === wanted.toLowerCase() || token.symbol === wanted)
  return match ? tokenKey(match) : null
}

type Pair = Record<Side, string | null>

/** Gives each empty side its default, or the first token the other side doesn't have. */
function fillPair(pair: Pair, tokens: TokenOption[], defaultFrom?: string, defaultTo?: string): Pair {
  if ((pair.pay && pair.receive) || tokens.length === 0) return pair
  const firstBut = (taken: string | null) => {
    const token = tokens.find((candidate) => tokenKey(candidate) !== taken)
    return token ? tokenKey(token) : null
  }
  const wantedTo = resolveKey(tokens, defaultTo)
  const pay = pair.pay ?? resolveKey(tokens, defaultFrom) ?? firstBut(pair.receive ?? wantedTo)
  const receive = pair.receive ?? (wantedTo !== pay ? wantedTo : null) ?? firstBut(pay)
  return pay === pair.pay && receive === pair.receive ? pair : { pay, receive }
}

/** Checks a quote as it arrives, while a bad one can still be reported as no price. */
function readQuote(quote: SwapQuote): SwapQuote {
  const amountOut = toDecimalString(quote.amountOut)
  if (amountOut.startsWith("-") || isZeroAmount(amountOut)) throw new Error("The quote pays nothing out.")
  return { ...quote, amountOut }
}

/**
 * A refused keystroke, or a comma turned into a point, makes React write the value back,
 * which sends the caret to the end. This puts it back where the person was typing.
 */
function keepCaret(input: HTMLInputElement, raw: string, clean: string) {
  if (clean === raw) return
  const position = Math.max(0, (input.selectionStart ?? clean.length) - (raw.length - clean.length))
  requestAnimationFrame(() => {
    if (document.activeElement === input) input.setSelectionRange(position, position)
  })
}

function quoteKey(from: TokenOption, to: TokenOption, amountIn: string) {
  return `${tokenKey(from)}>${tokenKey(to)}:${toDecimalString(amountIn)}`
}

function cutDecimals(value: string, decimals: number) {
  const [whole, fraction = ""] = value.split(".")
  const cut = fraction.slice(0, decimals).replace(/0+$/, "")
  return cut ? `${whole}.${cut}` : whole
}

/** About ten significant digits: 1.234567 and 3,402.31235, but 72,098,053.35 and 6,981,086,641. */
function formatOut(value: number | string) {
  if (value === "") return ""
  const wholeDigits = toDecimalString(value).replace("-", "").split(".")[0].replace(/^0+/, "").length
  // Past 12 whole digits no font size fits a narrow card: 3,365.13T, cut toward zero like the balances.
  if (wholeDigits > 12) return formatAmount(value, { compact: true })
  return formatAmount(value, { maximumFractionDigits: Math.min(6, Math.max(0, 10 - wholeDigits)) })
}

function impactTone(impact: number) {
  return impact >= 3 ? "text-negative" : impact >= COSTLY ? CAUTION_TEXT : "text-foreground"
}

/** Width of an amount in digits: grouping and decimal marks are about half as wide. Never below 4. */
function digitWidths(text: string) {
  const digits = text.replace(/\D/g, "").length
  return Math.max(digits + (text.length - digits) * 0.5, 4)
}

function formatRate(rate: number) {
  if (!Number.isFinite(rate)) return "–"
  if (rate >= 1) return formatAmount(toDecimalString(rate), { maximumFractionDigits: rate >= 1000 ? 2 : 4 })
  // Four significant digits below one, so a memecoin's price in ETH is still a number.
  return new Intl.NumberFormat("en-US", { maximumSignificantDigits: 4 }).format(rate)
}

/** Demo pricing from each token's `usdPrice`, with a 0.3% pool fee. Pass `getQuote` in real apps. */
function estimateQuote({ from, to, amountIn }: SwapRequest): SwapQuote {
  if (!from.usdPrice || !to.usdPrice) throw new Error("Both tokens need a usdPrice to estimate a quote.")
  const valueUsd = Number(amountIn) * from.usdPrice
  const out = (valueUsd / to.usdPrice) * 0.997
  return {
    amountOut: cutDecimals(out.toFixed(Math.min(to.decimals, 8)), to.decimals),
    priceImpact: Math.min((valueUsd / 4_000_000) * 100, 25),
    networkFeeUsd: 1.84,
  }
}
