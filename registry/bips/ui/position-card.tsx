"use client"

import * as React from "react"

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
import { BAR_CSS, SPIN_DURATION, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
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
  /** Adds a Close button. Open a ClosePositionDialog with it. */
  onClose?: () => void
  /** ISO 4217 currency for prices and profit. Default "USD". */
  currency?: string
  /** BCP 47 locale. Default "en-US". */
  locale?: string
}

/**
 * One open leveraged position: what it has made or lost, and how far the price is from liquidation.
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
  const reduceMotion = usePrefersReducedMotion()

  const { pnl, roe } = positionPnl(position)
  const trend = isZeroAmount(pnl) ? "flat" : pnl.startsWith("-") ? "down" : "up"
  const cushion = liquidationPrice === undefined ? undefined : liquidationCushion(position)

  const price = (value: string) => formatPrice(Number(value), { currency, locale })
  const signed = (value: string | number) => signedFiat(Number(value), currency, locale)

  return (
    <div {...props} data-side={side} className={cn("@container relative w-full", className)}>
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
          <Fact label="Funding" className="@min-[13rem]:col-span-full @min-[13rem]:flex @min-[13rem]:gap-2">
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
            className="relative h-1.5 overflow-hidden rounded-4xl bg-muted"
          >
            <span
              aria-hidden
              className={cn("absolute inset-0 origin-left rounded-4xl", CUSHION_BAR[cushion.level])}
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
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={onClose}
          className={cn(
            "relative mt-3.5 h-10 w-full cursor-pointer touch-manipulation rounded-xl bg-secondary px-4 text-sm font-medium text-secondary-foreground select-none hover:bg-accent",
            "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
            // The before: box makes a 44px target for a finger.
            "before:absolute before:inset-x-0 before:-inset-y-0.5"
          )}
        >
          Close position
        </button>
      )}
    </div>
  )
}

export interface ClosePositionDialogProps {
  /** The position to close. The dialog is open while there is one. */
  position: Position | null
  /** Called when the person closes the dialog, and once the position is closed: set `position` to null. */
  onDismiss: () => void
  /**
   * Closes a share of the position, in percent, and what that is of its size. The dialog waits until the
   * promise settles. Throw to say that it didn't close.
   */
  onConfirm: (share: number, size: string) => void | Promise<unknown>
  /** Takes the focus once the whole position is closed and its Close button is gone, such as the list's title. */
  returnFocus?: React.RefObject<HTMLElement | null>
  /** ISO 4217 currency for prices and profit. Default "USD". */
  currency?: string
  /** BCP 47 locale. Default "en-US". */
  locale?: string
}

/** Asks how much of a position to close, and says what that brings back. The numbers follow the price. */
export function ClosePositionDialog({
  position,
  onDismiss,
  onConfirm,
  returnFocus,
  currency = "USD",
  locale = "en-US",
}: ClosePositionDialogProps) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const reduceMotion = usePrefersReducedMotion()
  const [share, setShare] = React.useState(100)
  const [status, setStatus] = React.useState<"idle" | "closing" | "failed">("idle")
  // Every position starts with all of it.
  const open = position !== null
  const [wasOpen, setWasOpen] = React.useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setShare(100)
      setStatus("idle")
    }
  }

  async function confirm(size: string) {
    if (status === "closing") return
    setStatus("closing")
    try {
      await onConfirm(share, size)
      setStatus("idle")
      onDismiss()
    } catch {
      setStatus("failed")
    }
  }

  const pnl = position ? positionPnl(position).pnl : "0"
  const closing = position ? shareOf(position.size, share) : "0"
  const gained = shareOf(pnl, share)
  // An isolated position can't cost more than its margin.
  const back = position ? Math.max(0, Number(shareOf(position.margin, share)) + Number(gained)) : 0
  const trend = isZeroAmount(gained) ? "flat" : gained.startsWith("-") ? "down" : "up"

  return (
    <FlowDialog
      open={open}
      onOpenChange={onDismiss}
      title={position && `Close ${position.market}`}
      busy={status === "closing"}
      returnFocus={returnFocus}
    >
      {position && (
        <>
          <p className="-mt-1 mb-4 text-center text-sm leading-5 text-muted-foreground tabular-nums">
            <span className={cn("font-medium", SIDE_TEXT[position.side])}>
              {position.side === "long" ? "Long" : "Short"}{" "}
              <bdi>{formatAmount(position.leverage, { maximumFractionDigits: 2, locale })}×</bdi>
            </span>
            , opened at <bdi>{formatPrice(Number(position.entryPrice), { currency, locale })}</bdi>
          </p>
          <fieldset disabled={status === "closing"}>
            <legend className="sr-only">How much to close</legend>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,3.75rem),1fr))] gap-1 rounded-2xl bg-muted p-1">
              {SHARES.map((option) => (
                <label
                  key={option}
                  className={cn(
                    "grid h-11 cursor-pointer touch-manipulation place-items-center rounded-xl text-sm font-medium tabular-nums select-none",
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
          <dl className="mt-4 space-y-2.5 px-1 text-sm tabular-nums">
            <Row label="You close">
              {formatAmount(closing, { maximumFractionDigits: 4, locale, compact: true })} {position.baseSymbol}
            </Row>
            <Row label="At about">{formatPrice(Number(position.markPrice), { currency, locale })}</Row>
            <Row label={trend === "down" ? "Loss" : "Profit"} className={TREND_TEXT[trend]}>
              {signedFiat(Number(gained), currency, locale)}
            </Row>
            <Row label="Back in your balance">{formatFiat(back, { currency, locale, compact: back >= 1e9 })}</Row>
          </dl>
          {/* Its line is always there, so nothing moves when it has something to say. */}
          <p role="status" className="min-h-5 py-1.5 text-center text-[0.8125rem] leading-5 text-negative">
            {status === "failed" && "It didn't close. The position is as it was."}
          </p>
          <button
            type="button"
            // Not `disabled`, which would drop the focus.
            aria-disabled={status === "closing" || undefined}
            onClick={() => void confirm(closing)}
            className={cn(
              "flex min-h-14 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2 text-base font-semibold text-primary-foreground select-none hover:bg-primary/90 aria-disabled:cursor-default",
              "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] aria-disabled:pointer-events-none",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            )}
          >
            {status === "closing" && <Spinner reduceMotion={reduceMotion} />}
            {status === "closing" ? "Closing" : share === 100 ? "Close it all" : `Close ${share}%`}
          </button>
        </>
      )}
    </FlowDialog>
  )
}

function Row({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 leading-5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("ms-auto font-medium", className)}>
        <bdi>{children}</bdi>
      </dd>
    </div>
  )
}

/** "+$76.69". Under a cent it reads "<$0.01", or ">-$0.01" for a loss, and needs no plus. */
function signedFiat(amount: number, currency: string, locale: string) {
  const text = formatFiat(amount, { currency, locale, compact: Math.abs(amount) >= 1e9 })
  return amount > 0 && !text.includes("<") ? `+${text}` : text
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
