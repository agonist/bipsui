"use client"

import * as React from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"
import { BAR, HIGHLIGHT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { formatMoney, sumMoney } from "@/registry/bips/lib/payment-format"

// The shortest bar drawn for an amount that isn't zero, in percent: a small month is not an empty one.
const MIN_BAR = 1.5

const PLACEHOLDER = [
  [62, 48],
  [70, 55],
  [58, 64],
  [78, 50],
  [66, 58],
  [74, 44],
]

export interface CashFlowMonth {
  /** The month, as "2026-11". */
  month: string
  /** Money in, as a decimal string: "4850.00". */
  in: string
  /** Money out, as a decimal string without a sign: "3120.45". */
  out: string
  /** Not over yet, or an estimate: drawn in stripes and marked "Expected". */
  projected?: boolean
}

export interface CashFlowChartProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The months to compare, oldest first. Six to twelve read best. */
  months: readonly CashFlowMonth[]
  /** The month whose numbers are shown: "2026-11". Pass it with `onMonthChange` to control it. */
  month?: string
  /** The month shown at first when the chart keeps its own state. Default: the latest one that isn't projected. */
  defaultMonth?: string
  /** Called with the month someone picked. */
  onMonthChange?: (month: string) => void
  /** Shows a placeholder while the first months load. */
  loading?: boolean
  /** ISO 4217 currency of the amounts. Default "USD". */
  currency?: string
  /** BCP 47 locale for amounts and month names. Default "en-US". */
  locale?: string
  /** Classes for the bars' box, mostly its height. Default "h-36". */
  plotClassName?: string
  /** Shown when there are no months. */
  emptyMessage?: React.ReactNode
}

/**
 * Money in against money out, month by month. The chosen month's exact amounts stand above the bars,
 * where they double as the legend; a mouse can look at the others without choosing them.
 */
export function CashFlowChart({
  months,
  month: monthProp,
  defaultMonth,
  onMonthChange,
  loading = false,
  currency = "USD",
  locale = "en-US",
  plotClassName,
  emptyMessage = "No money in or out yet.",
  "aria-label": ariaLabel = "Money in and out by month",
  className,
  ...props
}: CashFlowChartProps) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const reduceMotion = usePrefersReducedMotion()
  const [ownMonth, setOwnMonth] = React.useState(defaultMonth)
  const [hovered, setHovered] = React.useState<string | null>(null)
  const [keyboard, setKeyboard] = React.useState(false)
  // Bars grow from the line only where a placeholder stood before them.
  const [grows] = React.useState(loading && months.length === 0)
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([])

  const wanted = monthProp ?? ownMonth
  const latest = findLast(months, ({ projected }) => !projected) ?? months.at(-1)
  const selected = months.find(({ month }) => month === wanted) ?? latest
  const shown = months.find(({ month }) => month === hovered) ?? selected
  const waiting = loading && months.length === 0

  const top = niceCeiling(Math.max(0, ...months.flatMap((entry) => [size(entry.in), size(entry.out)])))
  const names = months.map(({ month }) => monthName(month, "short", locale))
  // Where a column is too narrow for "Nov", it says "N". Longer names, as in Arabic, give up sooner.
  const longNames = names.some((name) => name.length > 4)

  const money = (value: string, sign: "never" | "always" = "never") => formatMoney(value, currency, { locale, sign })

  function pick(month: string, fromKeyboard: boolean) {
    setKeyboard(fromKeyboard)
    if (month === selected?.month) return
    setOwnMonth(month)
    onMonthChange?.(month)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const from = months.findIndex(({ month }) => month === selected?.month)
    const last = months.length - 1
    // The bars run left to right in every language, and so do the arrows.
    const to =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? Math.min(from + 1, last)
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? Math.max(from - 1, 0)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : undefined
    if (to === undefined) return
    event.preventDefault()
    setHovered(null)
    pick(months[to].month, true)
    buttons.current[to]?.focus()
  }

  if (!waiting && months.length === 0) {
    return (
      <div
        {...props}
        className={cn("relative grid min-h-36 w-full place-items-center text-sm text-muted-foreground", className)}
      >
        <p className="px-4 text-center text-balance">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div {...props} aria-busy={loading || undefined} className={cn("@container relative w-full", className)}>
      {waiting && <span className="sr-only">Loading money in and out</span>}
      <div aria-hidden={waiting || undefined}>
        <p className="flex min-h-5 flex-wrap items-center gap-x-2 text-[0.8125rem] leading-5 text-muted-foreground">
          {shown ? monthName(shown.month, "long", locale) : <Bar className="h-3 w-24" />}
          {shown?.projected && (
            <span className="rounded-4xl bg-muted px-2 text-xs leading-5 font-medium">Expected</span>
          )}
        </p>
        <dl className="mt-1.5 flex flex-wrap gap-x-6 gap-y-2">
          <Figure label="In" swatch="bg-positive" amount={shown && money(shown.in)} />
          <Figure label="Out" swatch="bg-foreground" amount={shown && money(shown.out)} />
          <Figure label="Net" amount={shown && money(net(shown), "always")} />
        </dl>
      </div>

      <div
        dir="ltr"
        className={cn("relative mt-4 h-36 transition-opacity", loading && !waiting && "opacity-50", plotClassName)}
      >
        {!waiting && top > 0 && (
          // One line for scale, at a round number.
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 border-b text-xs leading-4 text-muted-foreground tabular-nums"
          >
            {compactMoney(top, currency, locale)}
          </span>
        )}
        <div
          role={waiting ? undefined : "radiogroup"}
          aria-label={waiting ? undefined : ariaLabel}
          aria-hidden={waiting || undefined}
          className="flex h-full justify-center"
          onPointerLeave={() => setHovered(null)}
        >
          {waiting
            ? PLACEHOLDER.map(([into, out], index) => (
                <span key={index} className="flex h-full max-w-28 min-w-0 flex-1 flex-col pt-5">
                  <span className="flex min-h-0 flex-1 items-end justify-center gap-0.5 border-b border-border px-[12%]">
                    <span
                      className="w-full max-w-5 rounded-t-[min(4px,var(--radius))] bg-foreground/[0.07] motion-safe:animate-pulse"
                      style={{ height: `${into}%` }}
                    />
                    <span
                      className="w-full max-w-5 rounded-t-[min(4px,var(--radius))] bg-foreground/[0.07] motion-safe:animate-pulse"
                      style={{ height: `${out}%` }}
                    />
                  </span>
                  <span className="h-6" />
                </span>
              ))
            : months.map((entry, index) => {
                const chosen = entry.month === selected?.month
                return (
                  <button
                    key={entry.month}
                    ref={(node) => {
                      buttons.current[index] = node
                    }}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    aria-label={describe(entry, money, locale)}
                    tabIndex={chosen ? 0 : -1}
                    onKeyDown={onKeyDown}
                    onClick={(event) => pick(entry.month, event.detail === 0)}
                    onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(entry.month)}
                    className={cn(
                      "group relative flex h-full max-w-28 min-w-0 flex-1 cursor-pointer touch-manipulation flex-col rounded-lg pt-5 transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none select-none active:scale-[0.98]",
                      "focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    )}
                  >
                    {chosen ? (
                      <motion.span
                        layoutId={`${id}-month`}
                        layoutDependency={selected?.month}
                        aria-hidden
                        className="absolute inset-0 rounded-lg bg-muted"
                        transition={keyboard || reduceMotion ? { duration: 0 } : HIGHLIGHT}
                      />
                    ) : (
                      <span aria-hidden className="absolute inset-0 rounded-lg group-hover:bg-muted/50" />
                    )}
                    <span className="relative flex min-h-0 w-full flex-1 justify-center gap-0.5 border-b border-border px-[12%]">
                      <Column
                        share={shareOf(entry.in, top)}
                        projected={entry.projected}
                        grows={grows}
                        reduceMotion={reduceMotion}
                        className="text-positive"
                      />
                      <Column
                        share={shareOf(entry.out, top)}
                        projected={entry.projected}
                        grows={grows}
                        reduceMotion={reduceMotion}
                        className="text-foreground"
                      />
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        "@container relative block h-6 w-full text-center text-xs leading-6 whitespace-nowrap",
                        chosen ? "font-medium text-foreground" : "text-muted-foreground"
                      )}
                    >
                      <span className={cn("hidden", longNames ? "@min-[3.25rem]:inline" : "@min-[2rem]:inline")}>
                        {names[index]}
                      </span>
                      {/* Too many months for even a letter each: only the chosen one keeps its own. */}
                      <span
                        className={cn(
                          !chosen && "hidden @min-[0.7rem]:inline",
                          longNames ? "@min-[3.25rem]:hidden" : "@min-[2rem]:hidden"
                        )}
                      >
                        {monthName(entry.month, "narrow", locale)}
                      </span>
                    </span>
                  </button>
                )
              })}
        </div>
      </div>
    </div>
  )
}

/** One bar. It slides up from behind the line under it, so its round end keeps its shape at any height. */
function Column({
  share,
  projected,
  grows,
  reduceMotion,
  className,
}: {
  share: number
  projected?: boolean
  grows: boolean
  reduceMotion: boolean
  className: string
}) {
  return (
    <span aria-hidden className={cn("relative block h-full w-full max-w-5 overflow-hidden", className)}>
      <motion.span
        initial={grows && !reduceMotion ? { y: "100%" } : false}
        animate={{ y: `${100 - share}%` }}
        transition={reduceMotion ? { duration: 0 } : BAR}
        className={cn(
          "absolute inset-0 rounded-t-[min(4px,var(--radius))]",
          projected
            ? "border-[1.5px] border-b-0 border-current bg-[repeating-linear-gradient(135deg,currentColor_0_1.5px,transparent_1.5px_5px)]"
            : "bg-current"
        )}
      />
    </span>
  )
}

function Figure({ label, swatch, amount }: { label: string; swatch?: string; amount: string | undefined }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[0.8125rem] leading-5 text-muted-foreground">
        {swatch && <span aria-hidden className={cn("size-[8px] shrink-0 rounded-[min(2px,var(--radius))]", swatch)} />}
        {label}
      </dt>
      <dd
        className="flex min-h-6 items-center leading-6 font-semibold tracking-tight whitespace-nowrap tabular-nums"
        // A long amount gets smaller rather than break in two.
        style={amount ? { fontSize: `min(1rem, ${(165 / amount.length).toFixed(1)}cqi)` } : undefined}
      >
        {amount ? <bdi>{amount}</bdi> : <Bar className="h-4 w-20" />}
      </dd>
    </div>
  )
}

function Bar({ className }: { className?: string }) {
  return <span className={cn("block rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", className)} />
}

/** Money in less money out, exactly. */
function net({ in: into, out }: CashFlowMonth) {
  return sumMoney([into, out.startsWith("-") ? out : `-${out}`])
}

function describe(entry: CashFlowMonth, money: (value: string, sign?: "always") => string, locale: string) {
  const name = `${monthName(entry.month, "long", locale)}${entry.projected ? ", expected" : ""}`
  return `${name}: in ${money(entry.in)}, out ${money(entry.out)}, net ${money(net(entry), "always")}`
}

/** How much to draw. Only for drawing: the amounts shown stay the exact strings. */
function size(amount: string) {
  const value = Math.abs(Number(amount))
  return Number.isFinite(value) ? value : 0
}

function shareOf(amount: string, top: number) {
  const value = size(amount)
  return value === 0 || top === 0 ? 0 : Math.max((value / top) * 100, MIN_BAR)
}

/** The next round number up: 4,850 → 5,000; 12,300 → 15,000. */
function niceCeiling(value: number) {
  if (value <= 0) return 0
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((candidate) => candidate * power >= value) ?? 10
  return step * power
}

function compactMoney(value: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value)
}

function monthName(month: string, style: "long" | "short" | "narrow", locale: string) {
  const date = new Date(`${month.slice(0, 7)}-01T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return month
  // In UTC, where the date was made: the first of the month is still the month before in New York.
  const format: Intl.DateTimeFormatOptions = { month: style, timeZone: "UTC" }
  if (style === "long") format.year = "numeric"
  return new Intl.DateTimeFormat(locale, format).format(date)
}

function findLast<T>(items: readonly T[], test: (item: T) => boolean): T | undefined {
  for (let index = items.length - 1; index >= 0; index--) if (test(items[index])) return items[index]
  return undefined
}
