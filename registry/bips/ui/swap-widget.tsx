"use client"

import * as React from "react"
import { AnimatePresence, motion, type Transition } from "motion/react"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatFiat,
  formatPercent,
  formatUnits,
  isZeroAmount,
  maxSpendable,
  parseUnits,
  sanitizeAmountInput,
  toDecimalString,
} from "@/registry/bips/lib/crypto-format"
import {
  DRAW,
  EASE_OUT,
  FADE,
  FADE_OUT,
  SPIN_DURATION,
  usePrefersReducedMotion,
} from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { tokenKey } from "@/registry/bips/ui/token-icon"
import { TokenSelect, type TokenOption } from "@/registry/bips/ui/token-select"

export interface SwapRequest {
  from: TokenOption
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

export interface SwapWidgetProps {
  /** Tokens the person can swap between. */
  tokens: TokenOption[]
  /** Key (address or symbol) of the token to pay with at first. Default: the first token. */
  defaultFrom?: string
  /** Key of the token to receive at first. Default: the second token. */
  defaultTo?: string
  /** Amount to pay at first, as a decimal string. It is priced as soon as the widget mounts. */
  defaultAmount?: string
  /**
   * Prices a swap. Called 250 ms after the amount or tokens stop changing.
   * Default: an estimate from each token's `usdPrice`, for demos only.
   */
  getQuote?: (request: SwapRequest) => SwapQuote | Promise<SwapQuote>
  /** Runs the swap. The button shows progress until the promise settles. */
  onSwap?: (request: SwapRequest & { quote: SwapQuote }) => void | Promise<void>
  /** Maximum slippage in percent, used for "Minimum received". Default 0.5. */
  slippage?: number
  className?: string
}

type Slot = "a" | "b"
type Phase = "idle" | "swapping" | "done"

const WELL_HEIGHT = 124
const WELL_GAP = 4
const QUOTE_DELAY = 250

/**
 * A token swap card. Flip the pair and the amounts travel with their tokens
 * between the two wells; the quote rolls into place as prices arrive.
 */
export function SwapWidget({
  tokens,
  defaultFrom,
  defaultTo,
  defaultAmount = "",
  getQuote = estimateQuote,
  onSwap,
  slippage = 0.5,
  className,
}: SwapWidgetProps) {
  const reduceMotion = usePrefersReducedMotion()
  const [slots, setSlots] = React.useState<Record<Slot, string | null>>(() => ({
    a: resolveKey(tokens, defaultFrom) ?? (tokens[0] ? tokenKey(tokens[0]) : null),
    b: resolveKey(tokens, defaultTo) ?? (tokens[1] ? tokenKey(tokens[1]) : null),
  }))
  const [top, setTop] = React.useState<Slot>("a")
  const [amountIn, setAmountIn] = React.useState(defaultAmount)
  // `amountIn`: what the quote was for, which the rate is worked out from while the next one loads.
  // `provisional`: a flip's stand-in, where the amounts traded places but no price was asked yet.
  const [quoteState, setQuoteState] = React.useState<{
    key: string
    amountIn: string
    quote: SwapQuote
    provisional?: boolean
  } | null>(null)
  // The request whose quote failed, so the button can say why it is off instead of waiting forever.
  const [quoteError, setQuoteError] = React.useState<string | null>(null)
  // A flip, an inverted rate or the details opened from the keyboard happen at once.
  const [instant, setInstant] = React.useState(false)
  const [rotation, setRotation] = React.useState(0)
  const [inverted, setInverted] = React.useState(false)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
  const [phase, setPhase] = React.useState<Phase>("idle")
  const [payFocused, setPayFocused] = React.useState(false)
  const resetTimer = React.useRef<number | undefined>(undefined)

  const bottom: Slot = top === "a" ? "b" : "a"
  const find = (key: string | null) => tokens.find((token) => tokenKey(token) === key) ?? null
  const from = find(slots[top])
  const to = find(slots[bottom])

  const hasAmount = amountIn !== "" && !isZeroAmount(amountIn)
  // "1." is still being typed: the request carries the amount it means.
  const request: SwapRequest | null = from && to && hasAmount ? { from, to, amountIn: toDecimalString(amountIn) } : null
  const requestKey = request ? quoteKey(request.from, request.to, request.amountIn) : null

  // The quote effect reads the newest request and getQuote without re-running on every render.
  const latest = React.useRef({ request, getQuote })
  React.useEffect(() => {
    latest.current = { request, getQuote }
  })
  React.useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  React.useEffect(() => {
    if (!requestKey) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const { request: current, getQuote: quote } = latest.current
      if (!current) return
      try {
        const result = await quote(current)
        if (!cancelled) setQuoteState({ key: requestKey, amountIn: current.amountIn, quote: result })
      } catch {
        if (!cancelled) setQuoteError(requestKey)
      }
    }, QUOTE_DELAY)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      // A failure was for that request alone: coming back to the same amount asks again.
      setQuoteError((failed) => (failed === requestKey ? null : failed))
    }
  }, [requestKey])

  const quoteFailed = requestKey !== null && quoteError === requestKey
  const activeQuote = quoteState && quoteState.key === requestKey ? quoteState.quote : null
  const provisional = Boolean(activeQuote && quoteState?.provisional)
  const loading = Boolean(request) && !quoteFailed && (!activeQuote || provisional)
  const samePair = Boolean(from && to && quoteState?.key.startsWith(`${tokenKey(from)}>${tokenKey(to)}:`))
  const shownQuote = quoteFailed ? null : (activeQuote ?? (loading && samePair ? quoteState?.quote : null))
  const amountOut = hasAmount && shownQuote ? shownQuote.amountOut : ""

  const insufficient = Boolean(
    from?.balance !== undefined && hasAmount && compareAmounts(amountIn, from?.balance ?? "0") > 0
  )
  // Only a real quote for exactly this request can be swapped: never a stand-in or an old price.
  const canSwap = Boolean(request && activeQuote && !provisional && !quoteFailed && !insufficient && phase === "idle")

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
                ? "Couldn't get a price"
                : "Swap"

  function flip() {
    // Only the quote for exactly this amount travels: an older one, still on screen while the
    // next loads, was for a different amount.
    const settled = hasAmount && activeQuote ? activeQuote.amountOut : ""
    const nextAmountIn = settled ? cutDecimals(settled, Math.min(to?.decimals ?? 6, 6)) : ""
    setTop(bottom)
    setRotation((value) => value + 180)
    setAmountIn(nextAmountIn)
    if (from && to && nextAmountIn && activeQuote) {
      // A stand-in so the amounts travel with their tokens. It shows as loading and can't be
      // swapped: the real quote for the reversed pair replaces it.
      setQuoteState({
        key: quoteKey(to, from, nextAmountIn),
        amountIn: nextAmountIn,
        quote: { ...activeQuote, amountOut: amountIn },
        provisional: true,
      })
    }
  }

  function pick(slot: Slot, token: TokenOption) {
    const key = tokenKey(token)
    const other = slot === "a" ? "b" : "a"
    if (slots[other] === key) {
      flip()
      return
    }
    setSlots((current) => ({ ...current, [slot]: key }))
  }

  async function swap() {
    // Enter on the focused button still arrives while swapping: the button stays focusable.
    if (!canSwap || !request || !activeQuote) return
    setPhase("swapping")
    try {
      await onSwap?.({ ...request, quote: activeQuote })
    } catch {
      setPhase("idle")
      return
    }
    setPhase("done")
    window.clearTimeout(resetTimer.current)
    resetTimer.current = window.setTimeout(() => {
      setPhase("idle")
      setAmountIn("")
    }, 1800)
  }

  const slide: Transition = reduceMotion || instant ? { duration: 0 } : { type: "spring", duration: 0.5, bounce: 0.12 }
  const busy = phase !== "idle"

  return (
    <div
      className={cn(
        "w-full max-w-[26rem] rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm",
        className
      )}
      onPointerDownCapture={() => setInstant(false)}
    >
      <div className="flex items-center justify-between px-3 pt-1.5 pb-3">
        <h3 className="text-base font-semibold">Swap</h3>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
          {formatPercent(slippage, { signed: false })} slippage
        </span>
      </div>

      <div className="relative" style={{ height: WELL_HEIGHT * 2 + WELL_GAP }}>
        {(["pay", "receive"] as const).map((role, index) => (
          <div
            key={role}
            aria-hidden
            className={cn(
              "absolute inset-x-0 rounded-2xl border bg-muted/60 px-4 pt-3.5 text-sm text-muted-foreground transition-colors duration-200",
              role === "pay" && payFocused ? "border-ring/40 bg-muted/40" : "border-transparent"
            )}
            style={{ top: index * (WELL_HEIGHT + WELL_GAP), height: WELL_HEIGHT }}
          >
            {role === "pay" ? "You pay" : "You receive"}
          </div>
        ))}

        {([top, bottom] as const).map((slot) => {
          const isPay = slot === top
          const token = isPay ? from : to
          const amount = isPay ? amountIn : amountOut
          const worth = amount && token?.usdPrice !== undefined ? Number(amount) * token.usdPrice : undefined
          return (
            <motion.div
              key={slot}
              className="absolute inset-x-0 top-0 flex flex-col justify-end gap-1.5 px-4 pb-3.5"
              style={{ height: WELL_HEIGHT }}
              initial={false}
              animate={{ y: isPay ? 0 : WELL_HEIGHT + WELL_GAP }}
              transition={slide}
            >
              <div className="flex items-center gap-3">
                <div className="@container min-w-0 flex-1">
                  <div
                    // Amounts are never cut: the type shrinks until the digits fit, from 2rem down to 0.75rem.
                    className="h-10 text-[length:clamp(0.75rem,calc(100cqi/var(--chars)*1.6),2rem)] leading-10 font-medium tracking-tight"
                    style={{ "--chars": digitWidths(isPay ? amount : formatOut(amount)) } as React.CSSProperties}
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
                        onChange={(event) =>
                          setAmountIn((previous) =>
                            sanitizeAmountInput(event.target.value, token?.decimals ?? 18, previous)
                          )
                        }
                        onPaste={(event) => {
                          // Pasted amounts may be grouped or carry a symbol: "1,234.56", "1.234,56", "2.5 ETH".
                          event.preventDefault()
                          const input = event.currentTarget
                          const start = input.selectionStart ?? amountIn.length
                          const end = input.selectionEnd ?? amountIn.length
                          const text =
                            amountIn.slice(0, start) + event.clipboardData.getData("text") + amountIn.slice(end)
                          setAmountIn(sanitizeAmountInput(text, token?.decimals ?? 18, amountIn, { pasted: true }))
                        }}
                        className="w-full bg-transparent tabular-nums outline-none placeholder:text-muted-foreground/60"
                      />
                    ) : (
                      <output
                        aria-label={token ? `Amount of ${token.symbol} to receive` : "Amount to receive"}
                        className={cn(
                          "block transition-opacity duration-200",
                          loading && "opacity-45",
                          !amount && "text-muted-foreground/60"
                        )}
                      >
                        {/* Quotes that follow typing change in place; the roll is for the rest. */}
                        {amount ? <RollingNumber value={amount} format={formatOut} animated={!payFocused} /> : "0"}
                      </output>
                    )}
                  </div>
                </div>
                <TokenSelect
                  tokens={tokens}
                  value={token}
                  onValueChange={(next) => pick(slot, next)}
                  align="end"
                  disabled={busy}
                />
              </div>
              <div className="flex h-5 items-center justify-between gap-3 text-[13px] text-muted-foreground tabular-nums">
                <span className="whitespace-nowrap">
                  {worth !== undefined ? formatFiat(worth, { compact: worth >= 1e9 }) : ""}
                </span>
                {token?.balance !== undefined && (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className={cn(isPay && insufficient && "text-negative")}>
                      Balance {formatAmount(token.balance, { maximumFractionDigits: 4, compact: true })}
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
                          "relative touch-manipulation rounded-md px-1.5 py-0.5 text-xs font-semibold text-foreground select-none",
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
            </motion.div>
          )
        })}

        <motion.button
          type="button"
          onClick={(event) => {
            setInstant(event.detail === 0)
            flip()
          }}
          disabled={busy}
          aria-label="Switch the tokens you pay and receive"
          className={cn(
            "absolute left-1/2 z-10 -ml-5 grid size-10 place-items-center rounded-xl border-4 border-card bg-muted text-foreground",
            "transition-colors duration-150 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:bg-accent disabled:opacity-60"
          )}
          style={{ top: WELL_HEIGHT + WELL_GAP / 2 - 20 }}
          animate={{ rotate: rotation }}
          whileTap={reduceMotion ? undefined : { scale: 0.97 }}
          // The arrow turns on the wells' spring so both settle together; the press is a quick ease-out.
          transition={
            reduceMotion
              ? { duration: 0 }
              : {
                  ...(instant ? { duration: 0 } : { type: "spring", duration: 0.5, bounce: 0.12 }),
                  scale: { duration: 0.15, ease: EASE_OUT },
                }
          }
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

      <AnimatePresence initial={false}>
        {from && to && hasAmount && shownQuote && (
          <motion.div
            key="details"
            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={FADE}
            className="overflow-hidden"
          >
            <SwapDetails
              from={from}
              to={to}
              amountIn={quoteState?.amountIn ?? amountIn}
              quote={shownQuote}
              slippage={slippage}
              inverted={inverted}
              onInvert={(fromKeyboard) => {
                setInstant(fromKeyboard)
                setInverted((value) => !value)
              }}
              open={detailsOpen}
              onOpenChange={(next, fromKeyboard) => {
                setInstant(fromKeyboard)
                setDetailsOpen(next)
              }}
              instant={instant}
              animateRate={!payFocused && !instant}
              transition={FADE}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        disabled={!canSwap && !busy}
        aria-disabled={busy || undefined}
        onClick={swap}
        className={cn(
          "mt-2 grid h-14 w-full place-items-center overflow-hidden rounded-2xl text-base font-semibold",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          phase === "done"
            ? "bg-positive/15 text-positive"
            : canSwap || phase === "swapping"
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : insufficient
                ? "bg-negative/10 text-negative"
                : "bg-muted text-muted-foreground",
          busy && "pointer-events-none"
        )}
      >
        {/* Keyed by phase: labels that change while typing swap in place; only the swap's own steps animate. */}
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={phase}
            className="col-start-1 row-start-1 flex items-center gap-2"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={
              reduceMotion
                ? { opacity: 0, transition: FADE_OUT }
                : { opacity: 0, y: -10, filter: "blur(3px)", transition: FADE_OUT }
            }
            transition={FADE}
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
                  transition={DRAW}
                />
              </svg>
            )}
            {label}
          </motion.span>
        </AnimatePresence>
      </button>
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
  onInvert: (fromKeyboard: boolean) => void
  open: boolean
  onOpenChange: (open: boolean, fromKeyboard: boolean) => void
  /** The last action came from the keyboard: open, close and turn without animating. */
  instant: boolean
  animateRate: boolean
  transition: Transition
}

function SwapDetails({
  from,
  to,
  amountIn,
  quote,
  slippage,
  inverted,
  onInvert,
  open,
  onOpenChange,
  instant,
  animateRate,
  transition: transitionProp,
}: SwapDetailsProps) {
  const transition: Transition = instant ? { duration: 0 } : transitionProp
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
  const impact = quote.priceImpact ?? 0
  const detailsId = React.useId()
  const reduceMotion = usePrefersReducedMotion()

  return (
    <div className="px-3 pt-2.5 text-[13px]">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(event) => onInvert(event.detail === 0)}
          // Wraps rather than cuts: "1 PT-sUSDE-27MAR2025 = …" must still show the rate.
          className="min-w-0 text-left [overflow-wrap:anywhere] text-muted-foreground tabular-nums transition-colors duration-150 hover:text-foreground active:text-foreground"
        >
          1 {base.symbol} ={" "}
          <RollingNumber value={shownRate} format={(value) => formatRate(Number(value))} animated={animateRate} />{" "}
          {counter.symbol}
          {base.usdPrice !== undefined && (
            <span className="text-muted-foreground/70"> ({formatFiat(base.usdPrice)})</span>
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
          onClick={(event) => onOpenChange(!open, event.detail === 0)}
          className="flex shrink-0 items-center gap-1 rounded-md px-1 text-muted-foreground transition-colors duration-150 hover:text-foreground active:text-foreground"
        >
          {quote.networkFeeUsd !== undefined && (
            <>
              <GasIcon />
              <span className="tabular-nums">{formatFiat(quote.networkFeeUsd)}</span>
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
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={detailsId}
            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={transition}
            className="overflow-hidden"
          >
            <dl className="space-y-1.5 pt-2.5 pb-1 tabular-nums">
              <DetailRow label="Price impact">
                <span className={cn(impact >= 3 ? "text-negative" : impact >= 1 ? "text-warning" : "text-foreground")}>
                  {impact < 0.01 ? "<0.01%" : formatPercent(impact, { signed: false })}
                </span>
              </DetailRow>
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
      <dd className="text-foreground">{children}</dd>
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

/** Width of an amount in digits: grouping and decimal marks are about half as wide. Never below 4. */
function digitWidths(text: string) {
  const digits = text.replace(/\D/g, "").length
  return Math.max(digits + (text.length - digits) * 0.5, 4)
}

function formatRate(rate: number) {
  if (!Number.isFinite(rate)) return "–"
  const digits = rate >= 1000 ? 2 : rate >= 1 ? 4 : 6
  return formatAmount(toDecimalString(rate), { maximumFractionDigits: digits })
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
