"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { formatFiat, formatUnits, parseUnits, toDecimalString } from "@/registry/bips/lib/crypto-format"
import { EASE_OUT, FADE, FADE_OUT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { TokenIcon } from "@/registry/bips/ui/token-icon"

export interface Allocation {
  /** Stable id: segments and rows are matched by it when values change. */
  id: string
  /** What the holding is called: "ETH", "Staked ETH", "Cash". */
  label: string
  /** What it is worth, as a decimal string: US dollars unless `format` says otherwise. Zero leaves it out. */
  value: string
  /** Colour of its segment, in any CSS colour format, such as a token's brand colour. Default: a grey from the theme. */
  color?: string
  /** Logo URL, shown in the legend. A logo that fails to load gives way to a disc with the first letter. */
  logo?: string
}

export interface AllocationSplitOptions {
  /** Most segments drawn, Other included: past it, the smallest holdings join Other. Default 5, at least 2. */
  maxSegments?: number
  /** Holdings under this share, in percent, join Other. Default 1. */
  minPercent?: number
  /** Decimals in the percentages, from 0 to 3. Default 1. */
  percentDecimals?: number
}

export interface AllocationBarProps extends AllocationSplitOptions {
  /** Holdings, in any order: they are sorted by value, largest first. */
  items: Allocation[]
  /** Shows the total above the bar. Default true. */
  showTotal?: boolean
  /** Shown above the total. Default "Total". */
  label?: React.ReactNode
  /** Turns a value, or the total, into text. It gets the exact decimal string. Default: US dollars in `locale`. */
  format?: (value: string) => string
  /** BCP 47 locale for the percentages and the default format. Default "en-US". */
  locale?: string
  /** Shown when nothing is held. */
  emptyMessage?: React.ReactNode
  className?: string
}

/** One row of the legend and its segment: a holding, or Other. */
export interface AllocationSlice {
  /** The holding's id, or "other". */
  id: string
  label: string
  /** Exact decimal string. Other's is the sum of what it groups. */
  value: string
  color?: string
  logo?: string
  /** Share as shown, in percent: 61.2. The slices add up to exactly 100. */
  percent: number
  /** Rounds to zero at the precision shown: it reads "<0.1%" rather than "0.0%", and adds nothing to the 100. */
  tiny: boolean
  /** Other only: the holdings it groups, largest first. */
  members?: Allocation[]
}

export interface AllocationSplit {
  /** Sum of every holding, as an exact decimal string. */
  total: string
  /** Largest first, with Other last. */
  slices: AllocationSlice[]
}

// Between segments, in pixels: fixed, so the bar reads the same at every width.
const GAP = 2
// The narrowest a segment is drawn, as a share of the bar. Under it a holding would be a hairline.
const MIN_DRAWN = 0.015
// How far the other segments fade while one is highlighted.
const DIMMED = 0.35
// Other is always the lightest grey: it is many things, none of them in particular.
const OTHER_GREY = 24
// From here the legend shortens values ($2.04M) and the total from the billion, so they fit a phone.
const COMPACT_ROW_DIGITS = 7
const COMPACT_TOTAL_DIGITS = 10

const SLIDE = `transform 500ms cubic-bezier(${EASE_OUT.join(", ")})`
const INSTANT = { duration: 0 }
const ZERO = BigInt(0)
const ONE = BigInt(1)

/**
 * A portfolio's split at a glance: one bar of each holding's share, with a legend giving
 * each one's value and percent. Small holdings group into Other, and the percentages add
 * up to exactly 100.
 */
export function AllocationBar({
  items,
  maxSegments = 5,
  minPercent = 1,
  percentDecimals = 1,
  showTotal = true,
  label = "Total",
  format,
  locale = "en-US",
  emptyMessage = "Nothing held yet.",
  className,
}: AllocationBarProps) {
  const reduceMotion = usePrefersReducedMotion()
  const { total, slices } = React.useMemo(
    () => splitAllocation(items, { maxSegments, minPercent, percentDecimals }),
    [items, maxSegments, minPercent, percentDecimals]
  )
  const segments = React.useMemo(() => layOut(slices, total), [slices, total])
  const percentText = usePercentFormat(locale, percentDecimals)

  // What the pointer is over and what has focus. A highlight from the keyboard shows at once.
  const [highlight, setHighlight] = React.useState<{
    hovered: string | null
    focused: string | null
    instant: boolean
  }>({ hovered: null, focused: null, instant: false })
  const hover = (key: string | null) => setHighlight((state) => ({ ...state, hovered: key, instant: false }))
  const focus = (key: string | null) => setHighlight((state) => ({ ...state, focused: key, instant: true }))
  const active =
    [highlight.hovered, highlight.focused].find(
      (key) => key !== null && segments.some((segment) => segment.key === key)
    ) ?? null
  const barRef = React.useRef<HTMLDivElement>(null)

  const valueText =
    format ??
    ((value: string) => formatFiat(Number(value), { locale, compact: wholeDigits(value) >= COMPACT_ROW_DIGITS }))
  const totalText =
    format ??
    ((value: string) => formatFiat(Number(value), { locale, compact: wholeDigits(value) >= COMPACT_TOTAL_DIGITS }))

  function pointAt(event: React.PointerEvent) {
    const rect = barRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return
    const at = (event.clientX - rect.left) / rect.width
    const hit = segments.find((segment) => at < segment.end) ?? segments[segments.length - 1]
    if (hit) hover(hit.key)
  }

  const empty = slices.length === 0
  const withLogos = slices.some((slice) => slice.logo)
  const summary = slices
    .map(
      (slice) => `${slice.label}${slice.members ? ` (${holdings(slice.members.length)})` : ""} ${percentText(slice)}`
    )
    .join(", ")

  return (
    <div className={cn("w-full", className)}>
      {showTotal && (
        <div className="px-2">
          <div className="text-sm text-muted-foreground">{label}</div>
          <RollingNumber
            value={total}
            format={(value) => totalText(String(value))}
            decimalSeparator={decimalMark(locale)}
            className="mt-0.5 text-2xl font-semibold tracking-tight"
          />
        </div>
      )}

      {/* The hit area is taller than the bar, so a finger or a pointer finds a thin segment. */}
      <div
        onPointerMove={pointAt}
        onPointerDown={pointAt}
        onPointerLeave={() => hover(null)}
        onPointerCancel={() => hover(null)}
        className={cn("touch-pan-y px-2 py-1.5 select-none", showTotal ? "mt-1.5" : "-mt-1.5")}
      >
        <div
          ref={barRef}
          role={empty ? undefined : "img"}
          aria-label={empty ? undefined : summary}
          aria-hidden={empty || undefined}
          className={cn("relative h-2.5 overflow-hidden rounded-full", empty && "bg-muted")}
        >
          <AnimatePresence initial={false}>
            {/* In a stable order, so a holding that moves up a place slides there instead of
                jumping: moving its element in the page would cancel the transition. */}
            {[...segments]
              .sort((a, b) => (a.key < b.key ? -1 : 1))
              .map((segment) => (
                <Segment
                  key={segment.key}
                  segment={segment}
                  dimmed={active !== null && active !== segment.key}
                  instant={highlight.instant}
                  reduceMotion={reduceMotion}
                />
              ))}
          </AnimatePresence>
        </div>
      </div>

      {empty ? (
        <p className="mt-2 px-2 py-4 text-center text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        // A container, so rows go on two lines where one would crush the names, whatever the page width.
        <ul className="@container mt-1.5" onPointerLeave={() => hover(null)}>
          {segments.map(({ key, slice, color }) => (
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- see tabIndex
            <li
              key={key}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable so the keyboard can light up a segment the way a pointer does; the row reads as its text
              tabIndex={0}
              data-active={active === key || undefined}
              title={slice.members ? namesOf(slice.members) : undefined}
              onPointerEnter={() => hover(key)}
              onFocus={() => focus(key)}
              onBlur={() => focus(null)}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-2 py-2 outline-none",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50",
                !highlight.instant && "transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
                active === key && "bg-accent"
              )}
            >
              {/* The logo is the key when there is one (its colour is the segment's); a dot otherwise. */}
              <span aria-hidden className={cn("flex shrink-0 items-center justify-center", withLogos && "w-5")}>
                {slice.logo ? (
                  <TokenIcon token={{ symbol: slice.label, logo: slice.logo, color }} size={20} />
                ) : (
                  <span className="size-2.5 rounded-full" style={{ background: color }} />
                )}
              </span>
              {/* One line when there is room; below 18rem the value moves under the name. */}
              <span className="flex min-w-0 flex-1 flex-col @2xs:flex-row @2xs:items-baseline @2xs:gap-3">
                <span className="flex min-w-0 items-baseline gap-1.5 @2xs:flex-1">
                  {/* "Other" is short and always whole; what it holds gives way instead. */}
                  <span
                    title={slice.members ? undefined : slice.label}
                    className={cn("truncate text-sm font-medium", slice.members && "shrink-0")}
                  >
                    {slice.label}
                  </span>
                  {slice.members && (
                    <span className="min-w-0 truncate text-[13px] text-muted-foreground tabular-nums">
                      {holdings(slice.members.length)}
                    </span>
                  )}
                </span>
                <span className="truncate text-[13px] text-muted-foreground tabular-nums @2xs:shrink-0">
                  {valueText(slice.value)}
                </span>
              </span>
              <span className="min-w-11 shrink-0 text-right text-sm font-medium whitespace-nowrap tabular-nums">
                {percentText(slice)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface DrawnSegment {
  key: string
  slice: AllocationSlice
  color: string
  /** Where it starts and ends on the bar, from 0 to 1. */
  start: number
  end: number
  first: boolean
  last: boolean
}

/**
 * One segment, as two layers that only ever translate. The outer one is a pill-ended clip
 * whose left edge sits at the segment's start; inside it, a pill whose right end sits at the
 * segment's end. What shows is where they overlap: a pill from start to end with round ends
 * and gaps of the same few pixels at every width, which slides when the values change.
 */
function Segment({
  segment,
  dimmed,
  instant,
  reduceMotion,
}: {
  segment: DrawnSegment
  dimmed: boolean
  instant: boolean
  reduceMotion: boolean
}) {
  const { start, end, first, last, color, key } = segment
  const lead = first ? 0 : GAP / 2
  const trail = last ? 0 : GAP / 2
  const transition = reduceMotion ? "none" : SLIDE
  return (
    <motion.span
      data-segment={key}
      data-dimmed={dimmed || undefined}
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: dimmed ? DIMMED : 1 }}
      exit={{ opacity: 0, transition: FADE_OUT }}
      transition={instant ? INSTANT : FADE}
    >
      <span
        className="absolute inset-0 overflow-hidden rounded-full"
        style={{ transform: `translateX(calc(${toPercent(start)}% + ${lead}px))`, transition }}
      >
        <span
          className="absolute inset-0 rounded-full"
          style={{
            background: color,
            transform: `translateX(calc(${toPercent(end - start - 1)}% - ${lead + trail}px))`,
            transition,
          }}
        />
      </span>
    </motion.span>
  )
}

/**
 * Sorts, groups and splits holdings the way the bar shows them: largest first, small ones in
 * Other, and percentages that add up to exactly 100 at the precision shown. Values are
 * compared and divided exactly, as decimal strings; zero and negative values are left out.
 */
export function splitAllocation(items: Allocation[], options: AllocationSplitOptions = {}): AllocationSplit {
  const { maxSegments = 5, minPercent = 1, percentDecimals = 1 } = options
  const held = items
    .map((item, order) => ({ item, order, decimal: toDecimalString(item.value) }))
    .filter(({ decimal }) => !decimal.startsWith("-") && /[1-9]/.test(decimal))
  if (held.length === 0) return { total: "0", slices: [] }

  const scale = Math.max(...held.map(({ decimal }) => decimal.split(".")[1]?.length ?? 0))
  const rows = held
    .map(({ item, order, decimal }) => ({ item, order, units: parseUnits(decimal, scale) }))
    .sort((a, b) => (a.units === b.units ? a.order - b.order : a.units > b.units ? -1 : 1))
  const total = rows.reduce((sum, row) => sum + row.units, ZERO)

  // A share under minPercent, compared exactly: units / total < minPercent / 100.
  const min = toDecimalString(Math.max(minPercent, 0))
  const minScale = min.split(".")[1]?.length ?? 0
  const minUnits = parseUnits(min, minScale)
  const hundred = BigInt(100) * BigInt(10) ** BigInt(minScale)
  const isSmall = (units: bigint) => units * hundred < minUnits * total

  const limit = Math.max(2, Math.floor(maxSegments))
  const keep = rows.length > limit ? limit - 1 : rows.length
  // Rows are sorted, so the ones kept are always the first few and Other takes the rest.
  let named = rows.filter((row, index) => index < keep && !isSmall(row.units)).length
  // Other stands for two holdings or more: a lone small one keeps its own name.
  if (rows.length - named === 1) named = rows.length
  const grouped = rows.slice(named)

  const parts = rows.slice(0, named).map(({ item, units }) => ({ item, units, members: undefined }))
  const other = grouped.reduce((sum, row) => sum + row.units, ZERO)
  const all = grouped.length > 0 ? [...parts, { item: undefined, units: other, members: grouped }] : parts

  const digits = Math.min(Math.max(Math.round(percentDecimals), 0), 3)
  const steps = largestRemainder(
    all.map((part) => part.units),
    BigInt(100) * BigInt(10) ** BigInt(digits)
  )

  const slices = all.map(({ item, units, members }, index): AllocationSlice => {
    // Every value here is above zero, so a share that rounds to nothing still reads as something.
    const share = { percent: Number(steps[index]) / 10 ** digits, tiny: steps[index] === ZERO }
    if (!item) {
      const holdingsGrouped = (members ?? []).map((row) => row.item)
      return { id: "other", label: "Other", value: formatUnits(units, scale), members: holdingsGrouped, ...share }
    }
    return { ...item, ...share }
  })
  return { total: formatUnits(total, scale), slices }
}

/**
 * Splits `budget` steps between values in proportion, by largest remainder: each value gets
 * its whole steps, then the steps left go to the biggest remainders, so they add up to exactly
 * `budget` and none is more than a step off.
 */
function largestRemainder(values: bigint[], budget: bigint) {
  const total = values.reduce((sum, value) => sum + value, ZERO)
  if (total === ZERO) return values.map(() => ZERO)
  const steps = values.map((value) => (value * budget) / total)
  const remainders = values.map((value) => (value * budget) % total)
  let left = budget - steps.reduce((sum, step) => sum + step, ZERO)
  // Biggest remainders first; on a tie, the larger holding, which comes first.
  const order = values
    .map((_, index) => index)
    .sort((a, b) => (remainders[a] === remainders[b] ? a - b : remainders[a] > remainders[b] ? -1 : 1))
  for (const index of order) {
    if (left === ZERO) break
    steps[index] += ONE
    left -= ONE
  }
  return steps
}

/**
 * Where each segment sits on the bar, from its exact share. A share too small to see is
 * drawn at MIN_DRAWN, taken from the others in proportion; the legend keeps the true number.
 */
function layOut(slices: AllocationSlice[], total: string): DrawnSegment[] {
  const sum = Number(total)
  const shares = slices.map((slice) => (sum > 0 ? Number(slice.value) / sum : 0))
  const floor = Math.min(MIN_DRAWN, 0.5 / Math.max(slices.length, 1))
  const raised = new Set<number>()
  let widths = shares
  for (;;) {
    const spare = 1 - floor * raised.size
    const rest = shares.reduce((acc, share, index) => (raised.has(index) ? acc : acc + share), 0)
    widths = shares.map((share, index) => (raised.has(index) ? floor : (share * spare) / rest))
    const under = widths.map((width, index) => !raised.has(index) && width < floor)
    if (!under.includes(true)) break
    under.forEach((isUnder, index) => {
      if (isUnder) raised.add(index)
    })
  }

  const colors = colorsFor(slices)
  let start = 0
  return slices.map((slice, index) => {
    const last = index === slices.length - 1
    const end = last ? 1 : start + widths[index]
    const segment = { key: keyOf(slice), slice, color: colors[index], start, end, first: index === 0, last }
    start = end
    return segment
  })
}

/** The holding's colour, or a grey from the theme: darkest for the largest, lighter down the list. */
function colorsFor(slices: AllocationSlice[]) {
  const plain = slices.filter((slice) => !slice.color && !slice.members).length
  let next = 0
  return slices.map((slice) => {
    if (slice.members) return grey(OTHER_GREY)
    if (slice.color) return slice.color
    const mix = plain === 1 ? 64 : 72 - (next++ * 34) / (plain - 1)
    return grey(mix)
  })
}

/** An opaque grey between the background and the text, so it suits light and dark themes alike. */
function grey(percentOfForeground: number) {
  return `color-mix(in oklch, var(--color-foreground) ${Math.round(percentOfForeground)}%, var(--color-background))`
}

/** Holdings are keyed by id; Other by a key no id can take. */
function keyOf(slice: AllocationSlice) {
  return slice.members ? "other" : `item:${slice.id}`
}

function usePercentFormat(locale: string, decimals: number) {
  return React.useMemo(() => {
    const digits = Math.min(Math.max(Math.round(decimals), 0), 3)
    const formatter = new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    const whole = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 })
    const smallest = formatter.format(10 ** -digits / 100)
    return (slice: AllocationSlice) => {
      if (slice.tiny) return `<${smallest}`
      // A single holding reads 100%, not 100.0%.
      if (slice.percent === 100) return whole.format(1)
      return formatter.format(slice.percent / 100)
    }
  }, [locale, decimals])
}

function holdings(count: number) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "holding" : "holdings"}`
}

/** What Other holds, for its tooltip: the first dozen names, then how many more. */
function namesOf(members: Allocation[]) {
  const shown = members.slice(0, 12).map((member) => member.label)
  const more = members.length - shown.length
  return more > 0 ? `${shown.join(", ")} and ${more} more` : shown.join(", ")
}

function wholeDigits(value: string) {
  return toDecimalString(value).replace("-", "").split(".")[0].length
}

function decimalMark(locale: string) {
  const parts = new Intl.NumberFormat(locale).formatToParts(1.5)
  return parts.find((part) => part.type === "decimal")?.value ?? "."
}

/** Four decimals of a percent: the browser keeps about six digits, and longer floats would not match after hydration. */
function toPercent(fraction: number) {
  return Math.round(fraction * 1e6) / 1e4
}
