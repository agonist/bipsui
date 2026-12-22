"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import {
  formatAmount,
  formatFiat,
  formatPercent,
  formatPrice,
  formatUnits,
  isZeroAmount,
  parseUnits,
} from "@/registry/bips/lib/crypto-format"
import { BAR_CSS, SPIN_DURATION, revealMotion, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { TokenIcon, type Token } from "@/registry/bips/ui/token-icon"

// Prices and sizes are multiplied in whole units of this many decimals, so nothing goes through a float.
const SCALE = 18

// How much of the way to liquidation is left when the bar turns amber, then red.
const WARNING_BELOW = 0.5
const DANGER_BELOW = 0.2

// Closer to liquidation than this, in percent of the price, is red whatever is left of the way: at high
// leverage the whole way is short, and prices move this much in minutes.
const DANGER_DISTANCE = 1

const SHARES = [25, 50, 75, 100]

export interface Position {
  /** What is traded: "ETH-PERP". */
  market: string
  side: "long" | "short"
  /** Leverage it was opened with. */
  leverage: number
  /** Size in the base token, as a decimal string: "1.25". */
  size: string
  /** Symbol of the base token: "ETH". */
  baseSymbol: string
  /** Average price it was opened at, as a decimal string. */
  entryPrice: string
  /** The price it is valued at now, as a decimal string. */
  markPrice: string
  /** Collateral behind it, in the quote currency, as a decimal string. */
  margin: string
  /** Where it gets closed by force. Without it there is no liquidation row or bar. */
  liquidationPrice?: string
  /** Funding since it was opened: "-1.84" when paid, "1.84" when earned. Counted in the profit. */
  funding?: string
}

export interface PositionCardProps extends Omit<React.ComponentProps<"div">, "children"> {
  position: Position
  /** Logo and colour of the base token. */
  token?: Pick<Token, "symbol" | "logo" | "color">
  /**
   * Adds a Close button. Called with the share to close, in percent, and that share of the size. The
   * button waits until the promise settles.
   */
  onClose?: (share: number, size: string) => void | Promise<unknown>
  /** ISO 4217 currency for prices and profit. Default "USD". */
  currency?: string
  /** BCP 47 locale. Default "en-US". */
  locale?: string
}

/**
 * One open leveraged position: what it has made or lost, how far the price is from liquidation, and a
 * way to close all or part of it.
 */
export function PositionCard({
  position,
  token,
  onClose,
  currency = "USD",
  locale = "en-US",
  className,
  ...props
}: PositionCardProps) {
  const { market, side, leverage, size, baseSymbol, entryPrice, markPrice, margin, liquidationPrice, funding } =
    position
  const id = React.useId().replace(/[^\w-]/g, "")
  const reduceMotion = usePrefersReducedMotion()
  const [open, setOpen] = React.useState(false)
  const [instant, setInstant] = React.useState(false)
  const [share, setShare] = React.useState(100)
  const [status, setStatus] = React.useState<"idle" | "closing" | "failed">("idle")
  const closeButton = React.useRef<HTMLButtonElement>(null)

  const { pnl, roe } = positionPnl(position)
  const trend = isZeroAmount(pnl) ? "flat" : pnl.startsWith("-") ? "down" : "up"
  const cushion = liquidationPrice === undefined ? undefined : liquidationCushion(position)
  const closing = shareOf(size, share)

  const price = (value: string) => formatPrice(Number(value), { currency, locale })
  const signed = (value: string | number) => {
    const amount = Number(value)
    const text = formatFiat(amount, { currency, locale, compact: Math.abs(amount) >= 1e9 })
    // Under a cent it reads "<$0.01", or ">-$0.01" for a loss, and needs no plus.
    return amount > 0 && !text.includes("<") ? `+${text}` : text
  }

  async function close() {
    if (!onClose || status === "closing") return
    setStatus("closing")
    try {
      await onClose(share, closing)
      setStatus("idle")
      setInstant(false)
      setOpen(false)
      // The panel takes the button that had focus with it. Someone who went on elsewhere keeps their place.
      if (closeButton.current?.parentElement?.contains(document.activeElement)) closeButton.current.focus()
    } catch {
      setStatus("failed")
    }
  }

  return (
    <div {...props} data-side={side} className={cn("@container w-full", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-36 items-start gap-[10px]">
          <TokenIcon token={token ?? { symbol: baseSymbol }} size={36} className="mt-0.5" />
          <div className="min-w-0">
            <div className="text-[0.9375rem] leading-5 font-semibold [overflow-wrap:anywhere]">{market}</div>
            <div className={cn("text-[0.8125rem] leading-5 font-medium", SIDE_TEXT[side])}>
              {side === "long" ? "Long" : "Short"}{" "}
              <bdi>{formatAmount(leverage, { maximumFractionDigits: 2, locale })}×</bdi>
            </div>
          </div>
        </div>
        <div className="ms-auto text-end">
          <div
            className={cn("leading-5 font-semibold tracking-tight", TREND_TEXT[trend])}
            // A long amount gets smaller rather than run off the card.
            style={{ fontSize: `min(1.125rem, ${(165 / signed(pnl).length).toFixed(1)}cqi)` }}
          >
            <span className="sr-only">Profit and loss </span>
            <bdi>
              <RollingNumber value={pnl} format={signed} decimalSeparator={decimalMark(locale)} />
            </bdi>
          </div>
          <div className={cn("text-[0.8125rem] leading-5 tabular-nums", TREND_TEXT[trend])}>
            <bdi>{formatPercent(roe, { locale })}</bdi>
            <span className="sr-only"> of the margin</span>
          </div>
        </div>
      </div>

      <dl className="mt-3.5 grid gap-x-4 gap-y-2.5 text-sm @min-[13rem]:grid-cols-2 @min-[24rem]:grid-cols-4">
        <Fact label="Size">
          <bdi>
            {formatAmount(size, { maximumFractionDigits: 4, locale, compact: true })} {baseSymbol}
          </bdi>
        </Fact>
        <Fact label="Margin">
          <bdi>{formatFiat(Number(margin), { currency, locale, compact: Number(margin) >= 1e6 })}</bdi>
        </Fact>
        <Fact label="Entry">
          <bdi>{price(entryPrice)}</bdi>
        </Fact>
        <Fact label="Mark">
          <RollingNumber
            value={markPrice}
            format={(value) => price(String(value))}
            decimalSeparator={decimalMark(locale)}
          />
        </Fact>
        {funding !== undefined && !isZeroAmount(funding) && (
          <Fact label="Funding" className="@min-[24rem]:col-span-4 @min-[24rem]:flex @min-[24rem]:gap-2">
            <bdi>{signed(funding)}</bdi>
          </Fact>
        )}
      </dl>

      {cushion && (
        <div className="mt-3.5">
          <div
            role="meter"
            aria-label="Distance to liquidation"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(cushion.left * 100)}
            aria-valuetext={cushionWords(cushion, price(liquidationPrice ?? "0"), locale)}
            dir="ltr"
            className="relative h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <span
              aria-hidden
              className={cn("absolute inset-0 origin-left rounded-full", CUSHION_BAR[cushion.level])}
              style={{
                transform: `scaleX(${Math.round(cushion.left * 1e4) / 1e4})`,
                transition: reduceMotion ? "none" : `${BAR_CSS}, background-color 300ms ease`,
              }}
            />
          </div>
          <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
            <span>
              Liquidation <bdi className="text-foreground">{price(liquidationPrice ?? "0")}</bdi>
            </span>
            <span className={cn(cushion.level === "danger" && "font-medium text-negative")}>
              <bdi>{formatPercent(cushion.distance, { signed: false, locale })}</bdi> away
            </span>
          </p>
        </div>
      )}

      {onClose && (
        <div className="mt-3.5">
          <button
            ref={closeButton}
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-close`}
            // Not `disabled`: it has to take the focus back the moment the position is closed.
            aria-disabled={status === "closing" || undefined}
            onClick={(event) => {
              if (status === "closing") return
              setInstant(event.detail === 0)
              setStatus("idle")
              setOpen(!open)
            }}
            className={cn(
              "relative h-10 w-full touch-manipulation rounded-xl bg-secondary px-4 text-sm font-medium text-secondary-foreground select-none hover:bg-accent",
              "transition-[scale,background-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] aria-disabled:pointer-events-none aria-disabled:opacity-60",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
              // The before: boxes here make 44px targets for a finger.
              "before:absolute before:inset-x-0 before:-inset-y-0.5"
            )}
          >
            {open ? "Keep it open" : "Close position"}
          </button>
          <AnimatePresence initial={false} custom={instant}>
            {open && (
              <motion.div
                id={`${id}-close`}
                {...revealMotion(reduceMotion, instant)}
                // Room for the focus rings, which the clipping would cut.
                className="-mx-1 overflow-hidden px-1"
              >
                <fieldset disabled={status === "closing"} className="pt-3 pb-1">
                  <legend className="sr-only">How much to close</legend>
                  <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
                    {SHARES.map((option) => (
                      <label
                        key={option}
                        className={cn(
                          "relative grid h-9 cursor-pointer touch-manipulation place-items-center rounded-lg text-[0.8125rem] font-medium tabular-nums select-none before:absolute before:inset-x-0 before:-inset-y-1",
                          "transition-[scale,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                          "has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50",
                          share === option
                            ? "bg-card text-foreground shadow-sm dark:bg-foreground/10"
                            : "text-muted-foreground"
                        )}
                      >
                        <input
                          type="radio"
                          name={`${id}-share`}
                          value={option}
                          checked={share === option}
                          onChange={() => setShare(option)}
                          className="sr-only"
                        />
                        {option}%
                      </label>
                    ))}
                  </div>
                </fieldset>
                <p className="mt-2 flex flex-wrap justify-between gap-x-3 px-1 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
                  <bdi>
                    {formatAmount(closing, { maximumFractionDigits: 4, locale, compact: true })} {baseSymbol}
                  </bdi>
                  <span>
                    {trend === "down" ? "Loss" : "Profit"} about{" "}
                    <bdi className={TREND_TEXT[trend]}>{signed(shareOf(pnl, share))}</bdi>
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => void close()}
                  aria-disabled={status === "closing" || undefined}
                  className={cn(
                    "mt-2.5 mb-1 flex h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground select-none hover:bg-primary/90",
                    "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]",
                    "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                    status === "closing" && "pointer-events-none"
                  )}
                >
                  {status === "closing" && <Spinner reduceMotion={reduceMotion} />}
                  {status === "closing" ? "Closing" : share === 100 ? "Close it all" : `Close ${share}%`}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          <p
            role="status"
            className={cn("px-1 text-[0.8125rem] leading-5 text-negative", status === "failed" && "mt-2")}
          >
            {status === "failed" && "It didn't close. The position is as it was."}
          </p>
        </div>
      )}
    </div>
  )
}

const SIDE_TEXT = { long: "text-positive", short: "text-negative" }
const TREND_TEXT = { up: "text-positive", down: "text-negative", flat: "" }
const CUSHION_BAR = { safe: "bg-foreground", warning: "bg-warning", danger: "bg-negative" }

function Fact({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-[0.8125rem] leading-5 text-muted-foreground">{label}</dt>
      <dd className="leading-5 font-medium [overflow-wrap:break-word] tabular-nums">{children}</dd>
    </div>
  )
}

/**
 * What a position has made or lost, funding included, as an exact decimal string in the quote currency, and
 * the same as a percentage of its margin. `(mark - entry) × size` for a long; the other way round for a short.
 */
export function positionPnl(
  position: Pick<Position, "side" | "size" | "entryPrice" | "markPrice" | "margin" | "funding">
): { pnl: string; roe: number } {
  const moved = parseUnits(position.markPrice, SCALE) - parseUnits(position.entryPrice, SCALE)
  const gained = moved * parseUnits(position.size, SCALE) * BigInt(position.side === "long" ? 1 : -1)
  const pnl = formatUnits(gained + parseUnits(position.funding ?? "0", SCALE * 2), SCALE * 2)
  const margin = Number(position.margin)
  return { pnl, roe: margin > 0 ? (Number(pnl) / margin) * 100 : NaN }
}

interface Cushion {
  /** Share of the way from entry to liquidation that is left: 1 at entry or better, 0 at liquidation. */
  left: number
  /** How far the price has to move, in percent of the price now. */
  distance: number
  level: "safe" | "warning" | "danger"
}

function liquidationCushion({ side, entryPrice, markPrice, liquidationPrice }: Position): Cushion | undefined {
  const direction = side === "long" ? 1 : -1
  const mark = Number(markPrice)
  const liquidation = Number(liquidationPrice)
  const room = (mark - liquidation) * direction
  const whole = (Number(entryPrice) - liquidation) * direction
  if (!Number.isFinite(room) || mark <= 0) return undefined
  const left = whole > 0 ? Math.min(Math.max(room / whole, 0), 1) : room > 0 ? 1 : 0
  const distance = (Math.max(room, 0) / mark) * 100
  return {
    left,
    distance,
    level: left < DANGER_BELOW || distance < DANGER_DISTANCE ? "danger" : left < WARNING_BELOW ? "warning" : "safe",
  }
}

function cushionWords(cushion: Cushion, price: string, locale: string) {
  const risk = cushion.level === "danger" ? ", close to liquidation" : ""
  return `${formatPercent(cushion.distance, { signed: false, locale })} away from liquidation at ${price}${risk}`
}

/** A share of an amount, exactly, cut to what it was written with: 25% of "1.25" is "0.3125". */
function shareOf(amount: string, percent: number): string {
  return formatUnits((parseUnits(amount, SCALE * 2) * BigInt(percent)) / BigInt(100), SCALE * 2)
}

function decimalMark(locale: string) {
  return new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === "decimal")?.value
}

function Spinner({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      className={cn("size-4 shrink-0", reduceMotion ? "animate-pulse" : "animate-spin")}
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
