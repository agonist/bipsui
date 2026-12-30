"use client"

import * as React from "react"
import { animate, motion, useMotionValue } from "motion/react"

import { cn } from "@/lib/utils"
import { formatFiat, formatPercent, formatPrice } from "@/registry/bips/lib/crypto-format"
import { BAR, FADE, HIGHLIGHT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"

// More points than pixels only make the line heavier: longer series are sampled down to this many for
// drawing, keeping every high and low. Scrubbing still stops at every point.
const MAX_DRAWN = 400

// A feed that changes more often than the line takes to move redraws at once: it would always lag behind.
const MIN_MORPH_INTERVAL_MS = 300

// A finger that rests this long, or moves this far sideways, is reading the chart. A quicker one is scrolling past.
const TOUCH_HOLD_MS = 120
const TOUCH_SLOP_PX = 4

const HOUR = 3_600_000
const DAY = 24 * HOUR

export interface PricePoint {
  /** When: a Date, an ISO string or a timestamp in milliseconds. */
  time: Date | string | number
  /** The price then. A number is fine here: it is only drawn and read, never added up. */
  value: number
}

export interface PriceRange {
  /** Shown on the button: "1D". */
  id: string
  /** Said next to the change and to screen readers: "past day". Default: the id. */
  label?: string
}

export interface PriceChartProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The prices for the chosen range, oldest first. Anything that isn't a finite number is skipped. */
  data: readonly PricePoint[]
  /** What the price is of, above it. */
  label?: React.ReactNode
  /** The ranges to choose from. Without any, there are no buttons. */
  ranges?: readonly PriceRange[]
  /** Id of the chosen range. Pass it with `onRangeChange` to control it. */
  range?: string
  /** The range chosen at first when the chart keeps its own state. Default: the first one. */
  defaultRange?: string
  /** Called when a range is picked: load its prices and pass them as `data`. */
  onRangeChange?: (range: string) => void
  /** What the change is counted from, such as the previous close. Drawn as a dashed line. Default: the first price. */
  baseline?: number
  /** New prices are on their way: the ones on screen dim, or a placeholder holds their place. */
  loading?: boolean
  /** ISO 4217 currency of the prices. Default "USD". */
  currency?: string
  /** Turns a price into text. Default: `formatPrice` in `currency` and `locale`. */
  format?: (value: number) => string
  /** BCP 47 locale for prices and times. Default "en-US". */
  locale?: string
  /** IANA time zone for the times, such as "America/New_York". Default: the viewer's own. */
  timeZone?: string
  /** Called with the point under the finger, the mouse or the arrow keys, and null once it lets go. */
  onScrub?: (point: PricePoint | null) => void
  /** Classes for the plot itself, mostly its height. Default "h-48". */
  plotClassName?: string
  /** Shown when there are no prices. */
  emptyMessage?: React.ReactNode
}

/**
 * A price over time. Drag or hover to read any moment: the price above follows, and the part of the
 * line still to come fades back. Changing the range bends one line into the other.
 */
export function PriceChart({
  data,
  label,
  ranges = [],
  range: rangeProp,
  defaultRange,
  onRangeChange,
  baseline,
  loading = false,
  currency = "USD",
  format: formatProp,
  locale = "en-US",
  timeZone,
  onScrub,
  plotClassName,
  emptyMessage = "No prices to show yet.",
  className,
  ...props
}: PriceChartProps) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const labelId = `price-chart-${id}-label`
  const summaryId = `price-chart-${id}-summary`
  const reduceMotion = usePrefersReducedMotion()

  const [ownRange, setOwnRange] = React.useState(defaultRange ?? ranges[0]?.id)
  const rangeId = rangeProp ?? ownRange
  const range = ranges.find((option) => option.id === rangeId)
  // A range picked with the arrow keys redraws at once.
  const [keyboard, setKeyboard] = React.useState(false)

  const next = React.useMemo(() => createPlot(data, baseline), [data, baseline])
  // The same prices in a new array keep the plot, so an unrelated render doesn't cut a change short.
  const [plot, setPlot] = React.useState(next)
  // The range the line was last drawn for: its high and low come in with it, and not with every new price.
  const [drawn, setDrawn] = React.useState({ range: rangeId, changed: false })
  if (next !== plot && !samePlot(plot, next)) {
    setPlot(next)
    if (drawn.range !== rangeId) setDrawn({ range: rangeId, changed: true })
  }
  const { points } = plot

  // The moment being read, kept as a time: a live chart moves along under it without moving it.
  const [scrubTime, setScrubTime] = React.useState<number | null>(null)
  const scrubbed = scrubTime === null || points.length === 0 ? null : nearest(points, scrubTime)
  // Letting go puts the latest price back at once. Only a price that really changed rolls.
  const [releasedOn, setReleasedOn] = React.useState<Plot | null>(null)

  const plotRef = React.useRef<HTMLDivElement>(null)
  const touch = React.useRef<{ x: number; timer: number } | null>(null)

  const { line, fill, tipTop } = useLine(plot, reduceMotion || keyboard)

  const format = formatProp ?? ((value: number) => formatPrice(value, { currency, locale }))
  const latest = points.at(-1)
  const shown = scrubbed === null ? latest : points[scrubbed]
  const reference = plot.baseline ?? points[0]?.value
  const trend = trendOf(latest?.value, reference)
  // The change has the decimals the price has: $0.16 next to $48.36, and not $0.1647.
  const formatChange =
    formatProp ??
    ((value: number) =>
      reference !== undefined && Math.abs(reference) >= 1 ? formatFiat(value, { currency, locale }) : format(value))
  const change =
    shown && reference !== undefined ? describeChange(shown.value, reference, formatChange, locale) : undefined
  const span = points.length > 1 ? points[points.length - 1].time - points[0].time : 0
  const canScrub = points.length > 1
  const waiting = loading && points.length === 0

  function scrubTo(time: number | null) {
    const index = time === null ? null : nearest(points, time)
    if (index === scrubbed) return
    if (index === null) setReleasedOn(plot)
    setScrubTime(index === null ? null : points[index].time)
    onScrub?.(index === null ? null : { time: points[index].time, value: points[index].value })
  }

  function scrubToPointer(clientX: number) {
    const box = plotRef.current?.getBoundingClientRect()
    if (!box || box.width === 0) return
    scrubTo(points[0].time + clamp((clientX - box.left) / box.width, 0, 1) * span)
  }

  function forgetTouch() {
    if (touch.current) window.clearTimeout(touch.current.timer)
    touch.current = null
  }
  React.useEffect(() => forgetTouch, [])

  function onPointerDown(event: React.PointerEvent) {
    if (!canScrub || !event.isPrimary || event.pointerType === "mouse") return
    const { clientX } = event
    forgetTouch()
    touch.current = {
      x: clientX,
      timer: window.setTimeout(() => {
        touch.current = null
        scrubToPointer(clientX)
      }, TOUCH_HOLD_MS),
    }
  }

  function onPointerMove(event: React.PointerEvent) {
    if (!canScrub || !event.isPrimary) return
    if (touch.current) {
      if (Math.abs(event.clientX - touch.current.x) < TOUCH_SLOP_PX) return
      forgetTouch()
    }
    scrubToPointer(event.clientX)
  }

  function onPointerEnd(event: React.PointerEvent) {
    if (!event.isPrimary) return
    forgetTouch()
    // A click leaves the mouse where it was, still reading; a lifted finger is done.
    if (event.type === "pointerup" && event.pointerType === "mouse") return
    scrubTo(null)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (!canScrub) return
    const last = points.length - 1
    const from = scrubbed ?? last
    const page = Math.max(1, Math.round(points.length / 10))
    const to =
      event.key === "ArrowLeft" || event.key === "ArrowDown"
        ? from - 1
        : event.key === "ArrowRight" || event.key === "ArrowUp"
          ? from + 1
          : event.key === "PageDown"
            ? from - page
            : event.key === "PageUp"
              ? from + page
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? last
                  : undefined
    if (to === undefined) {
      // Escape lets go of the chart before it closes the dialog around it.
      if (event.key === "Escape" && scrubbed !== null) {
        event.preventDefault()
        event.stopPropagation()
        scrubTo(null)
      }
      return
    }
    event.preventDefault()
    scrubTo(points[clamp(to, 0, last)].time)
  }

  function pickRange(option: PriceRange, fromKeyboard: boolean) {
    setKeyboard(fromKeyboard)
    if (option.id === rangeId) return
    setOwnRange(option.id)
    if (scrubbed !== null) scrubTo(null)
    onRangeChange?.(option.id)
  }

  const cursorX = scrubbed === null ? 100 : plot.x(points[scrubbed].time)
  const time = (at: number) => formatTime(at, span, locale, timeZone)

  return (
    <div {...props} aria-busy={loading || undefined} className={cn("@container relative w-full", className)}>
      {label !== undefined && (
        <div id={labelId} className="mb-1 text-sm text-muted-foreground">
          {label}
        </div>
      )}
      {waiting ? (
        <>
          <span className="sr-only">Loading prices</span>
          <div aria-hidden className="flex h-9 items-center">
            <Bar className="h-7 w-36" />
          </div>
          <div aria-hidden className="mt-0.5 flex h-5 items-center">
            <Bar className="h-3 w-28" />
          </div>
        </>
      ) : (
        <>
          <div className={cn(shown && "min-h-9")}>
            {shown && (
              <RollingNumber
                value={shown.value}
                format={(value) => format(Number(value))}
                decimalSeparator={decimalMark(locale)}
                animated={scrubbed === null && releasedOn !== plot}
                className="leading-9 font-semibold tracking-tight"
                // A long price gets smaller rather than run off the card.
                style={{ fontSize: `min(1.875rem, ${(165 / format(shown.value).length).toFixed(1)}cqi)` }}
              />
            )}
          </div>
          <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
            {change && (
              <span className={cn("font-medium", TREND_TEXT[change.trend])}>
                <bdi>{change.amount}</bdi> <bdi>({change.percent})</bdi>
              </span>
            )}
            {/* While reading a moment, the change is up to that moment: the range no longer describes it. */}
            {change && range?.label && scrubbed === null && <span>{range.label}</span>}
          </p>
        </>
      )}

      <div
        dir="ltr"
        className={cn(
          "relative mt-3 h-48 transition-opacity duration-200",
          loading && !waiting && "opacity-50",
          plotClassName
        )}
      >
        {points.length === 0 ? (
          waiting ? (
            <PlaceholderLine />
          ) : (
            <p className="grid size-full place-items-center px-4 text-center text-sm text-balance text-muted-foreground">
              {emptyMessage}
            </p>
          )
        ) : (
          <div
            role="slider"
            tabIndex={canScrub ? 0 : -1}
            aria-labelledby={label === undefined ? undefined : labelId}
            aria-label={label === undefined ? "Price" : undefined}
            aria-describedby={summaryId}
            aria-disabled={!canScrub || undefined}
            aria-valuemin={0}
            aria-valuemax={points.length - 1}
            aria-valuenow={scrubbed ?? points.length - 1}
            // Reads as "$3,412.55, Dec 14, 10:24 AM", not as the 41st of 96.
            aria-valuetext={
              shown && (scrubbed === null ? format(shown.value) : `${format(shown.value)}, ${time(shown.time)}`)
            }
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onPointerLeave={onPointerEnd}
            onKeyDown={onKeyDown}
            onBlur={() => scrubTo(null)}
            className={cn(
              // Up and down still scroll the page; sideways reads the chart.
              "group absolute inset-0 touch-pan-y rounded-lg outline-none select-none [-webkit-touch-callout:none]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50",
              canScrub && "cursor-crosshair",
              TREND_LINE[trend],
              "transition-colors duration-300 motion-reduce:transition-none"
            )}
          >
            <div ref={plotRef} className="absolute" style={{ inset: "22px 6px 22px 0" }}>
              {plot.baseline !== undefined && (
                <span
                  aria-hidden
                  className="absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground/50"
                  style={{ top: `${plot.y(plot.baseline).toFixed(2)}%` }}
                />
              )}
              {/* What comes after the moment being read, faded back. */}
              {scrubbed !== null && (
                <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className={cn(SVG, "opacity-30")}>
                  <Line d={line} />
                </svg>
              )}
              <div
                aria-hidden
                className="absolute inset-0"
                style={
                  scrubbed === null
                    ? undefined
                    : { clipPath: `inset(-22px ${(100 - cursorX).toFixed(2)}% -22px -22px)` }
                }
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={SVG}>
                  <defs>
                    <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <motion.path d={fill} fill={`url(#${id}-fill)`} />
                  <Line d={line} />
                </svg>
              </div>
              {scrubbed === null ? (
                // Moved by transform: y in % of this full-height wrapper is a share of the plot's height.
                <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ y: tipTop }}>
                  <Dot className="right-0 translate-x-1/2" />
                </motion.span>
              ) : (
                <>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -top-0.5 -bottom-[22px] w-px -translate-x-1/2 bg-foreground/25"
                    style={{ left: `${cursorX.toFixed(2)}%` }}
                  />
                  <Dot
                    className="-translate-x-1/2"
                    style={{ left: `${cursorX.toFixed(2)}%`, top: `${plot.y(points[scrubbed].value).toFixed(2)}%` }}
                  />
                  <EdgeLabel x={cursorX} above={0} className="text-foreground">
                    {time(points[scrubbed].time)}
                  </EdgeLabel>
                </>
              )}
              {plot.high !== plot.low && (
                <motion.span
                  key={drawn.range}
                  aria-hidden
                  // After the line has bent into its new shape: until then they would hang in the air.
                  initial={drawn.changed && !keyboard && !reduceMotion ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ ...FADE, delay: 0.2 }}
                >
                  <span
                    className={cn(
                      "transition-opacity duration-150 motion-reduce:transition-none",
                      // The moment being read takes their place.
                      scrubbed !== null && "opacity-0"
                    )}
                  >
                    <EdgeLabel x={plot.x(points[plot.high].time)} above={plot.y(points[plot.high].value)}>
                      {format(points[plot.high].value)}
                    </EdgeLabel>
                    <EdgeLabel x={plot.x(points[plot.low].time)} below={plot.y(points[plot.low].value)}>
                      {format(points[plot.low].value)}
                    </EdgeLabel>
                  </span>
                </motion.span>
              )}
            </div>
          </div>
        )}
        {points.length > 0 && (
          <span id={summaryId} className="sr-only">
            {[
              change && `${change.trend === "flat" ? "No change" : `${change.amount} (${change.percent})`}`,
              range?.label,
              plot.high !== plot.low &&
                `high ${format(points[plot.high].value)}, low ${format(points[plot.low].value)}`,
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        )}
      </div>

      {ranges.length > 0 && (
        <RangePicker
          id={id}
          ranges={ranges}
          value={rangeId}
          keyboard={keyboard}
          reduceMotion={reduceMotion}
          onPick={pickRange}
        />
      )}
    </div>
  )
}

const SVG = "absolute inset-0 size-full overflow-visible"

const TREND_LINE = { up: "text-positive", down: "text-negative", flat: "text-muted-foreground" }
const TREND_TEXT = { up: "text-positive", down: "text-negative", flat: "" }

function Line({ d }: { d: React.ComponentProps<typeof motion.path>["d"] }) {
  return (
    <motion.path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
  )
}

function Dot({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute size-[8px] -translate-y-1/2 rounded-full bg-current ring-4 ring-current/20",
        className
      )}
      style={style}
    />
  )
}

/**
 * Text above or below a height on the plot, in percent. Shifted by its own share of the width, so it
 * never runs past either side.
 */
function EdgeLabel({
  x,
  above,
  below = 100,
  className,
  children,
}: {
  x: number
  above?: number
  below?: number
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums",
        className
      )}
      style={{
        left: `${x.toFixed(2)}%`,
        top: `${(above ?? below).toFixed(2)}%`,
        transform: `translate(-${x.toFixed(2)}%, ${above === undefined ? "6px" : "calc(-100% - 6px)"})`,
      }}
    >
      {children}
    </span>
  )
}

function RangePicker({
  id,
  ranges,
  value,
  keyboard,
  reduceMotion,
  onPick,
}: {
  id: string
  ranges: readonly PriceRange[]
  value: string | undefined
  keyboard: boolean
  reduceMotion: boolean
  onPick: (range: PriceRange, fromKeyboard: boolean) => void
}) {
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([])
  const selectedIndex = ranges.findIndex((option) => option.id === value)

  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    const later = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowLeft" : "ArrowRight"
    const earlier = later === "ArrowRight" ? "ArrowLeft" : "ArrowRight"
    const step =
      event.key === later || event.key === "ArrowDown" ? 1 : event.key === earlier || event.key === "ArrowUp" ? -1 : 0
    if (!step) return
    event.preventDefault()
    const to = (Math.max(selectedIndex, 0) + step + ranges.length) % ranges.length
    onPick(ranges[to], true)
    buttons.current[to]?.focus()
  }

  return (
    <div role="radiogroup" aria-label="Time range" className="mt-3 flex flex-wrap gap-x-0.5 gap-y-1">
      {ranges.map((option, index) => {
        const selected = index === selectedIndex
        return (
          <button
            key={option.id}
            ref={(node) => {
              buttons.current[index] = node
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label ? `${option.id}, ${option.label}` : undefined}
            tabIndex={selected || (selectedIndex === -1 && index === 0) ? 0 : -1}
            onKeyDown={onKeyDown}
            onClick={(event) => onPick(option, event.detail === 0)}
            className={cn(
              // The before: box makes a 44px target for a finger around the 32px button.
              "relative h-8 min-w-[2.125rem] flex-1 cursor-pointer touch-manipulation rounded-4xl px-1 text-[0.8125rem] font-medium whitespace-nowrap outline-none select-none before:absolute before:inset-x-0 before:-inset-y-1.5 @min-[32rem]:min-w-12 @min-[32rem]:flex-none",
              "transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50"
            )}
          >
            {selected && (
              <motion.span
                layoutId={`${id}-range`}
                layoutDependency={value}
                aria-hidden
                className="absolute inset-0 rounded-4xl bg-muted"
                transition={keyboard || reduceMotion ? { duration: 0 } : HIGHLIGHT}
              />
            )}
            <span
              className={cn(
                "relative",
                // The label changes colour with the highlight: at once from the keyboard, as the highlight does.
                !keyboard && !reduceMotion && "transition-colors duration-200",
                selected ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {option.id}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Bar({ className }: { className?: string }) {
  return <span className={cn("block rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", className)} />
}

/** The shape of a price line, holding its place. */
function PlaceholderLine() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-x-0 inset-y-[22px] w-full text-foreground/[0.09]"
      style={{ height: "calc(100% - 44px)" }}
    >
      <path
        d="M0 78C8 70 12 82 20 66S32 40 40 52 52 74 60 58 72 22 80 34 92 30 100 12"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

// ─── The line ────────────────────────────────────────────────────────────────

/** A point on the plot, in percent: 0,0 is its top left corner. */
interface Spot {
  x: number
  y: number
}

interface Plot {
  points: { time: number; value: number }[]
  /** What gets drawn: every point, or a sample of them that keeps each high and low. */
  spots: Spot[]
  baseline: number | undefined
  /** Index of the highest and the lowest point. */
  high: number
  low: number
  x: (time: number) => number
  y: (value: number) => number
}

/**
 * Draws the plot, and bends the line already there into the next one when the prices change.
 * An interrupted change starts again from wherever the line had got to.
 */
function useLine(plot: Plot, instant: boolean) {
  const line = useMotionValue(linePath(plot.spots))
  const fill = useMotionValue(areaPath(plot.spots))
  const tipTop = useMotionValue(`${tip(plot.spots).toFixed(2)}%`)

  const previous = React.useRef(plot)
  const drawn = React.useRef(plot.spots)
  const lastChange = React.useRef(0)
  const morph = React.useRef<{ from: Spot[]; to: Spot[]; stop: () => void } | null>(null)

  React.useEffect(() => {
    const before = previous.current
    if (before === plot) return
    previous.current = plot

    const draw = (spots: Spot[]) => {
      drawn.current = spots
      line.set(linePath(spots))
      fill.set(areaPath(spots))
      tipTop.set(`${tip(spots).toFixed(2)}%`)
    }
    const now = performance.now()
    const fast = now - lastChange.current < MIN_MORPH_INTERVAL_MS
    lastChange.current = now
    const live = sameWindow(before, plot)

    if (morph.current && live && !instant) {
      // A tick while the range is still changing: carry on, towards the newest prices.
      morph.current.to = plot.spots
      return
    }
    morph.current?.stop()
    morph.current = null
    if (instant || drawn.current.length < 2 || plot.spots.length < 2 || (live && fast)) {
      draw(plot.spots)
      return
    }

    const current = { from: drawn.current, to: plot.spots, stop: () => {} }
    morph.current = current
    const controls = animate(0, 1, {
      ...BAR,
      // Read at the new line's own x positions, so it ends on exactly that line.
      onUpdate: (progress) =>
        draw(current.to.map(({ x, y }) => ({ x, y: lerp(heightAt(current.from, x), y, progress) }))),
      onComplete: () => {
        morph.current = null
        draw(current.to)
      },
    })
    current.stop = () => controls.stop()
  }, [plot, instant, line, fill, tipTop])

  React.useEffect(
    () => () => {
      morph.current?.stop()
      morph.current = null
    },
    []
  )

  return { line, fill, tipTop }
}

function createPlot(data: readonly PricePoint[], baselineProp: number | undefined): Plot {
  const points = data
    .map(({ time, value }) => ({ time: new Date(time).getTime(), value }))
    .filter(({ time, value }) => Number.isFinite(time) && Number.isFinite(value))
  // Oldest first is asked for, but newest first is how many price APIs answer.
  if (points.some((point, index) => index > 0 && point.time < points[index - 1].time)) {
    points.sort((a, b) => a.time - b.time)
  }
  const baseline = baselineProp !== undefined && Number.isFinite(baselineProp) ? baselineProp : undefined

  let high = 0
  let low = 0
  points.forEach(({ value }, index) => {
    if (value > points[high].value) high = index
    if (value < points[low].value) low = index
  })
  const top = Math.max(points[high]?.value ?? 0, baseline ?? -Infinity)
  const bottom = Math.min(points[low]?.value ?? 0, baseline ?? Infinity)
  const start = points[0]?.time ?? 0
  const span = (points.at(-1)?.time ?? 0) - start

  const x = (time: number) => (span === 0 ? 100 : ((time - start) / span) * 100)
  // A price that never moved runs across the middle.
  const y = (value: number) => (top === bottom ? 50 : ((top - value) / (top - bottom)) * 100)
  const spots = sample(points).map(({ time, value }) => ({ x: x(time), y: y(value) }))
  // One price, or several at the same moment: a level line at the latest.
  const level = span === 0 && spots.length > 0 ? spots[spots.length - 1].y : undefined

  return {
    points,
    spots:
      level === undefined
        ? spots
        : [
            { x: 0, y: level },
            { x: 100, y: level },
          ],
    baseline,
    high,
    low,
    x,
    y,
  }
}

/** Keeps the first and last points and, for each stretch in between, its low and its high, in order. */
function sample<T extends { value: number }>(points: T[]): T[] {
  if (points.length <= MAX_DRAWN) return points
  const buckets = Math.floor((MAX_DRAWN - 2) / 2)
  const inner = points.length - 2
  const drawn = [points[0]]
  for (let bucket = 0; bucket < buckets; bucket++) {
    const start = 1 + Math.floor((bucket * inner) / buckets)
    const end = 1 + Math.floor(((bucket + 1) * inner) / buckets)
    let low = start
    let high = start
    for (let index = start + 1; index < end; index++) {
      if (points[index].value < points[low].value) low = index
      if (points[index].value > points[high].value) high = index
    }
    drawn.push(points[Math.min(low, high)], points[Math.max(low, high)])
  }
  drawn.push(points[points.length - 1])
  return drawn
}

function samePlot(a: Plot, b: Plot) {
  return (
    a.baseline === b.baseline &&
    a.points.length === b.points.length &&
    a.points.every(({ time, value }, index) => time === b.points[index].time && value === b.points[index].value)
  )
}

/** The same range, a moment later: about as long, and not a different stretch of time. */
function sameWindow(a: Plot, b: Plot) {
  if (a.points.length < 2 || b.points.length < 2) return false
  const length = (plot: Plot) => plot.points[plot.points.length - 1].time - plot.points[0].time
  const longest = Math.max(length(a), length(b))
  return (
    Math.abs(length(a) - length(b)) <= longest * 0.1 && Math.abs(a.points[0].time - b.points[0].time) <= longest * 0.1
  )
}

/** Index of the point closest to a time. */
function nearest(points: Plot["points"], time: number): number {
  let from = 0
  let to = points.length - 1
  while (from < to) {
    const middle = (from + to) >> 1
    if (points[middle].time < time) from = middle + 1
    else to = middle
  }
  return from > 0 && time - points[from - 1].time <= points[from].time - time ? from - 1 : from
}

/** How high a drawn line runs at x. Both are in order, but a lookup per point keeps this simple. */
function heightAt(spots: Spot[], x: number): number {
  let from = 0
  let to = spots.length - 1
  while (from < to) {
    const middle = (from + to) >> 1
    if (spots[middle].x < x) from = middle + 1
    else to = middle
  }
  const right = spots[from]
  const left = spots[Math.max(0, from - 1)]
  return right.x === left.x ? right.y : lerp(left.y, right.y, clamp((x - left.x) / (right.x - left.x), 0, 1))
}

function tip(spots: Spot[]) {
  return spots.at(-1)?.y ?? 50
}

function linePath(spots: Spot[]) {
  return spots.map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`).join("")
}

/** Down to the bottom of the box rather than of the plot, so the wash ends below the lowest price. */
function areaPath(spots: Spot[]) {
  return spots.length === 0
    ? ""
    : `${linePath(spots)}L${spots[spots.length - 1].x.toFixed(2)} 112L${spots[0].x.toFixed(2)} 112Z`
}

function lerp(from: number, to: number, progress: number) {
  return from + (to - from) * progress
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

// ─── Words ───────────────────────────────────────────────────────────────────

function trendOf(value: number | undefined, reference: number | undefined) {
  if (value === undefined || reference === undefined || value === reference) return "flat"
  return value > reference ? "up" : "down"
}

function describeChange(value: number, reference: number, format: (value: number) => string, locale: string) {
  const trend = trendOf(value, reference)
  const sign = trend === "up" ? "+" : trend === "down" ? "-" : ""
  const share = reference === 0 ? NaN : (Math.abs(value - reference) / Math.abs(reference)) * 100
  const size = format(Math.abs(value - reference))
  return {
    trend,
    // Too small to show, it reads "<$0.01", or ">-$0.01" on the way down, and needs no other sign.
    amount: size.includes("<") ? (trend === "down" ? format(value - reference) : size) : `${sign}${size}`,
    // The amount carries the sign.
    percent:
      trend !== "flat" && share < 0.005
        ? `<${formatPercent(0.01, { signed: false, locale })}`
        : formatPercent(share, { signed: false, locale }),
  } as const
}

/** As much of the date as tells two points of the chart apart. */
function formatTime(time: number, span: number, locale: string, timeZone: string | undefined) {
  const options: Intl.DateTimeFormatOptions =
    span <= 1.5 * DAY
      ? { hour: "numeric", minute: "2-digit" }
      : span <= 14 * DAY
        ? { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }
        : { day: "numeric", month: "short", year: "numeric" }
  return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(time)
}

function decimalMark(locale: string) {
  return new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === "decimal")?.value
}
