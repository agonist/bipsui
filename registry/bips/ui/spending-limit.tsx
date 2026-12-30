"use client"

import * as React from "react"
import { motion, type Transition } from "motion/react"

import { cn } from "@/lib/utils"
import { BAR, FADE, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/registry/bips/lib/payment-format"

/** Where spending stands against the limit. Pending money counts, as it does for the card. */
export type SpendingLimitStatus = "within" | "warning" | "reached" | "over"

export interface SpendingLimitProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Money spent this period and settled, as a decimal string in `currency`: "1137.10". */
  spent: string
  /** The most that can be spent this period, as a decimal string. */
  limit: string
  /** ISO 4217 code, such as "EUR". Amounts keep its own precision: none for JPY, three for BHD. */
  currency: string
  /** Card payments authorised but not settled yet. They count against the limit. */
  pending?: string
  /**
   * When the limit starts over: a Date, an ISO string or a timestamp in milliseconds. A day without a
   * time ("2027-01-01") is that day in every time zone.
   */
  resetsAt?: Date | string | number
  /** Default "Spending limit". */
  label?: React.ReactNode
  /** BCP 47 locale for amounts and dates. Default "en-US". */
  locale?: string
  /** IANA time zone the reset day is counted in, such as "Europe/Paris". Default: the viewer's own. */
  timeZone?: string
  /** Share of the limit, from 0 to 1, from which spending reads as close to it. Default 0.8. */
  warnAt?: number
  /** Adds an Edit button next to the label, to change the limit. */
  onEdit?: () => void
  /**
   * The current time, for the reset wording. Default: the viewer's clock. Without it the
   * server renders the reset as a date and the browser then switches to "tomorrow" or "in 12 days".
   */
  now?: Date
}

const DEFAULT_WARN_AT = 0.8

// Up to this many days away the reset reads "in 12 days"; from here on, as a date.
const RELATIVE_DAYS = 14

// warnAt goes into whole millionths, so the threshold is compared in bigints, exactly.
const MILLIONTHS = 1_000_000

// --warning is too light for text on a light card. Mixing in the foreground darkens it there
// and lightens it on a dark card.
const CAUTION_TEXT = "text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-foreground))]"

const TEXT: Record<SpendingLimitStatus, string> = {
  within: "text-foreground",
  warning: CAUTION_TEXT,
  reached: "text-negative",
  over: "text-negative",
}

const FILL: Record<SpendingLimitStatus, string> = {
  within: "bg-foreground",
  warning: "bg-warning",
  reached: "bg-negative",
  over: "bg-negative",
}

// Pending money is drawn in stripes of the same colour: still on its way, but already counted.
const STRIPE: Record<SpendingLimitStatus, string> = {
  within: "text-foreground/35",
  warning: "text-warning/75",
  reached: "text-negative/60",
  over: "text-negative/60",
}

const STRIPES = "repeating-linear-gradient(-45deg, currentColor 0 2px, transparent 2px 5px)"

/**
 * A card's spending limit or a budget: what is left, what is spent and still pending, and
 * when it starts over. The bar turns amber close to the limit and red once it is reached.
 */
export function SpendingLimit({
  spent,
  limit,
  currency,
  pending,
  resetsAt,
  label = "Spending limit",
  locale = "en-US",
  timeZone: timeZoneProp,
  warnAt = DEFAULT_WARN_AT,
  onEdit,
  now,
  className,
  ...props
}: SpendingLimitProps) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const labelId = `spending-limit-${id}`
  const editId = `spending-limit-edit-${id}`
  const reduceMotion = usePrefersReducedMotion()
  const viewerZone = useViewerTimeZone()
  const timeZone = timeZoneProp ?? viewerZone
  const clock = useClock(now, resetsAt !== undefined)
  const hydrated = useHydrated()

  const summary = summarize({ spent, pending, limit, currency, warnAt })
  const { status } = summary
  const money = (minor: bigint) => formatMoney(fromMinorUnits(minor, currency), currency, { locale })
  const words = describe(summary, money)
  const reset = resetsAt === undefined ? undefined : resetWording(resetsAt, clock, locale, timeZone)
  // Before the viewer's zone is known the date can be a day off, so it keeps its place unseen.
  const resetHidden = !hydrated && timeZoneProp === undefined && !isDay(resetsAt)

  // Screen readers hear when the state changes (close to the limit, reached, over), not every
  // payment in between. Nothing is said on mount: the meter already reads it. The words name the
  // state only, so they stay true while it holds; the amounts are in the meter.
  const [announced, setAnnounced] = React.useState({ status, text: "" })
  if (announced.status !== status) setAnnounced({ status, text: words.announcement })

  // BAR is a tween, so it never overshoots: an amount that did would read, for a moment, as more
  // spending than there is. Under reduced motion the bars jump, but the pending stripes still fade:
  // opacity isn't movement.
  const transition: Transition = reduceMotion ? { duration: 0, opacity: FADE } : BAR

  return (
    <div {...props} data-status={status} className={cn("@container relative w-full", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3">
        {/* Beside Edit, the label takes the button's height so their first lines line up. */}
        <span id={labelId} className={cn("min-w-0 flex-1 basis-20 text-sm text-muted-foreground", onEdit && "py-1")}>
          {label}
        </span>
        {onEdit && (
          <button
            id={editId}
            type="button"
            onClick={onEdit}
            // "Edit Monthly limit": the button names what it edits.
            aria-labelledby={`${editId} ${labelId}`}
            className={cn(
              "ms-auto h-7 shrink-0 cursor-pointer touch-manipulation rounded-4xl bg-secondary px-3 text-[0.8125rem] font-medium text-secondary-foreground select-none hover:bg-accent",
              "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            )}
          >
            Edit
          </button>
        )}
      </div>

      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span
          className={cn(
            "min-w-0 font-semibold tracking-tight tabular-nums transition-colors duration-300",
            status === "reached" ? "text-2xl" : "leading-9 whitespace-nowrap",
            TEXT[status]
          )}
          // An amount shrinks until it fits, so it never breaks between two digits.
          style={
            status === "reached"
              ? undefined
              : { fontSize: `min(1.875rem, ${(165 / words.headline.length).toFixed(1)}cqi)` }
          }
        >
          {words.headline}
        </span>{" "}
        <span className="min-w-0 text-sm text-muted-foreground tabular-nums">{words.rest}</span>
      </p>

      <div
        role="meter"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={summary.percent}
        aria-valuetext={words.valueText}
        dir="ltr"
        className="relative mt-3.5 h-2 overflow-hidden rounded-4xl bg-muted"
      >
        {/* Moved rather than stretched, so the stripes keep their spacing at any width. */}
        <motion.div
          aria-hidden
          className={cn("absolute inset-0 transition-colors duration-300", STRIPE[status])}
          style={{ backgroundImage: STRIPES }}
          initial={false}
          animate={{ x: `${round((summary.usedShare - 1) * 100)}%`, opacity: summary.pending > 0 ? 1 : 0 }}
          transition={transition}
        />
        <motion.div
          aria-hidden
          className={cn("absolute inset-0 origin-left transition-colors duration-300", FILL[status])}
          initial={false}
          animate={{ scaleX: round(summary.spentShare) }}
          transition={transition}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {summary.pending !== BigInt(0) && <Swatch className={FILL[status]} />}
            {money(summary.spent)} spent
          </span>
          {summary.pending !== BigInt(0) && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Swatch className={STRIPE[status]} style={{ backgroundImage: STRIPES }} />
              {money(summary.pending)} pending
            </span>
          )}
        </span>
        {reset && (
          <span
            aria-hidden={resetHidden || undefined}
            // On its own line where all three don't fit, so it stays there when a pending payment settles.
            className={cn("w-full min-w-0 @min-[21rem]:w-auto", resetHidden && "invisible")}
          >
            {reset}
          </span>
        )}
      </div>

      <span className="sr-only" aria-live="polite">
        {announced.text}
      </span>
    </div>
  )
}

function Swatch({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <span
      aria-hidden
      className={cn("h-2 w-3 shrink-0 rounded-4xl transition-colors duration-300", className)}
      style={style}
    />
  )
}

// ─── Amounts ─────────────────────────────────────────────────────────────────

interface Summary {
  status: SpendingLimitStatus
  /** Amounts in the currency's minor units, cut to its precision like formatMoney cuts them. */
  spent: bigint
  pending: bigint
  limit: bigint
  /** The limit minus spent and pending money: below zero when over. */
  left: bigint
  /** How far the solid part of the bar reaches, from 0 to 1. */
  spentShare: number
  /** How far the striped part reaches: spent and pending. */
  usedShare: number
  /** Spent and pending as a share of the limit, in whole percent from 0 to 100. */
  percent: number
}

function summarize({
  spent: spentText,
  pending: pendingText = "0",
  limit: limitText,
  currency,
  warnAt,
}: {
  spent: string
  pending?: string
  limit: string
  currency: string
  warnAt: number
}): Summary {
  const zero = BigInt(0)
  const spent = toMinorUnits(spentText, currency)
  const pending = toMinorUnits(pendingText, currency)
  const limit = toMinorUnits(limitText, currency)
  const used = spent + pending
  const left = limit - used

  const share = Number.isFinite(warnAt) ? Math.min(Math.max(warnAt, 0), 1) : DEFAULT_WARN_AT
  const warnFrom = limit * BigInt(Math.round(share * MILLIONTHS))
  const status: SpendingLimitStatus =
    left < zero ? "over" : left === zero ? "reached" : used * BigInt(MILLIONTHS) >= warnFrom ? "warning" : "within"

  // Past the limit the bar is full: it stretches to what was used, so nothing overflows.
  // A refund larger than the spending leaves the bar empty rather than going below zero, and a
  // pending refund comes off the solid part: the bar always ends where the status says.
  const striped = used > zero ? used : zero
  const settled = spent + (pending < zero ? pending : zero)
  const solid = settled < zero ? zero : settled > striped ? striped : settled
  const full = striped > limit ? striped : limit
  // A zero limit and nothing left: any payment would go over, so the bar reads as full.
  const empty = left > zero ? 0 : 1
  const spentShare = full > zero ? ratio(solid, full) : empty
  const usedShare = full > zero ? ratio(striped, full) : empty
  // 100 only once the limit is reached, and not 0 once something is used.
  const percent =
    used >= limit ? 100 : Math.min(Math.max(Math.round(ratio(used, limit) * 100), used > zero ? 1 : 0), 99)

  return { status, spent, pending, limit, left, spentShare, usedShare, percent }
}

/** A share for the bar. Only this goes through a float; the amounts people read never do. */
function ratio(part: bigint, whole: bigint) {
  return Math.min(Math.max(Number(part) / Number(whole), 0), 1)
}

/** The words on screen and for screen readers. */
function describe(summary: Summary, money: (minor: bigint) => string) {
  const { status, spent, pending, limit, left } = summary
  const zero = BigInt(0)
  const used = `${money(spent)} spent${pending !== zero ? ` and ${money(pending)} pending` : ""} of ${money(limit)}`

  switch (status) {
    case "over": {
      const over = money(-left)
      return {
        headline: over,
        rest: `over your limit of ${money(limit)}`,
        valueText: `${used}, ${over} over your limit`,
        announcement: "Over your limit",
      }
    }
    case "reached":
      return {
        headline: "Limit reached",
        rest: limit === zero ? `your limit is ${money(limit)}` : `all ${money(limit)} used`,
        valueText: `${used}, limit reached`,
        announcement: "Limit reached",
      }
    case "warning":
      return {
        headline: money(left),
        rest: `left of ${money(limit)}`,
        valueText: `${used}, ${money(left)} left, close to your limit`,
        announcement: "Close to your limit",
      }
    default:
      return {
        headline: money(left),
        rest: `left of ${money(limit)}`,
        valueText: `${used}, ${money(left)} left`,
        announcement: "Within your limit",
      }
  }
}

/** Four decimals: longer floats would not match after hydration. */
function round(value: number) {
  return Math.round(value * 1e4) / 1e4
}

// ─── Reset ───────────────────────────────────────────────────────────────────

/**
 * "Resets today at 3:00 PM", "Resets tomorrow", "Resets in 12 days", then "Resets on
 * 1 January". Nothing once the moment has passed: the period is over and new figures are due.
 * Without a clock (on the server), always the date.
 */
function resetWording(
  resetsAt: Date | string | number,
  now: number | null,
  locale: string,
  timeZone: string
): string | undefined {
  // The sentence is English, so its dates are too: "Resets dans 4 jours" reads as a mistake.
  locale = /^en\b/i.test(locale) ? locale : "en-GB"
  const reset = new Date(resetsAt)
  const time = reset.getTime()
  if (!Number.isFinite(time)) return undefined
  // A day without a time is midnight UTC to JavaScript: read there, it is the same day everywhere.
  const wholeDay = isDay(resetsAt)
  const resetZone = wholeDay ? "UTC" : timeZone
  if (now === null) return `Resets on ${calendarDate(reset, locale, resetZone, true)}`

  const today = dayKey(new Date(now), timeZone)
  const days = Math.round((keyToUtc(dayKey(reset, resetZone)) - keyToUtc(today)) / 86_400_000)
  // A whole day starts over as it begins, so on the day itself it already has.
  if (wholeDay ? days <= 0 : time <= now) return undefined
  if (days === 0) {
    const clock = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone }).format(reset)
    return `Resets ${relativeDays(0, locale)} at ${clock}`
  }
  if (days < RELATIVE_DAYS) return `Resets ${relativeDays(days, locale)}`
  // The year only when it is another one and the date could be mistaken for this year's.
  const otherYear = dayKey(reset, resetZone).slice(0, 4) !== today.slice(0, 4)
  return `Resets on ${calendarDate(reset, locale, resetZone, otherYear && days > 31)}`
}

/** "2027-01-01": a day, with no time or time zone. */
function isDay(value: Date | string | number | undefined) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
}

function relativeDays(days: number, locale: string) {
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day")
}

function calendarDate(date: Date, locale: string, timeZone: string, withYear: boolean) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: withYear ? "numeric" : undefined,
    timeZone,
  }).format(date)
}

const dayKeyFormats = new Map<string, Intl.DateTimeFormat>()

/** The calendar day a moment falls on in a time zone, as "2026-12-14". */
function dayKey(date: Date, timeZone: string) {
  let format = dayKeyFormats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    dayKeyFormats.set(timeZone, format)
  }
  return format.format(date)
}

function keyToUtc(key: string) {
  const [year, month, day] = key.split("-").map(Number)
  return Date.UTC(year, month - 1, day)
}

// The server can't know the viewer's time zone or clock, so it renders in UTC with a full date;
// the client then switches to its own zone and to "tomorrow". No hydration mismatch.
const noSubscribe = () => () => {}

function useViewerTimeZone() {
  return React.useSyncExternalStore(
    noSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "UTC"
  )
}

function useHydrated() {
  return React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false
  )
}

function subscribeToClock(onChange: () => void) {
  // Left open past midnight, "tomorrow" becomes "today".
  const timer = window.setInterval(onChange, 60_000)
  return () => window.clearInterval(timer)
}

/**
 * The time to word the reset from: `now` when given, else the viewer's clock to the minute.
 * It ticks only while there is a reset to word.
 */
function useClock(now: Date | undefined, ticking: boolean): number | null {
  const fixed = now?.getTime()
  return React.useSyncExternalStore(
    fixed === undefined && ticking ? subscribeToClock : noSubscribe,
    () => fixed ?? Math.floor(Date.now() / 60_000) * 60_000,
    () => fixed ?? null
  )
}
