"use client"

import * as React from "react"
import { animate, motion, useMotionValue } from "motion/react"

import { cn } from "@/lib/utils"
import { formatPercent } from "@/registry/bips/lib/crypto-format"
import { EASE_IN_OUT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

// A mini chart is a few dozen pixels wide: longer series are sampled down to this many points, keeping every high and low.
const MAX_POINTS = 200

// Over well before the next tick of a live feed.
const SLIDE_TRANSITION = { duration: 0.3, ease: EASE_IN_OUT }

// A feed that changes more often than this redraws at once: a slide would always lag behind it.
const MIN_SLIDE_INTERVAL_MS = SLIDE_TRANSITION.duration * 1000

interface Point {
  x: number
  y: number
}

interface Plot {
  /** The finite values, oldest first. */
  values: number[]
  /** What gets drawn: `values`, or a sample of them that keeps every high and low. */
  drawn: number[]
  min: number
  max: number
  baseline: number | undefined
}

interface Morph {
  from: Point[]
  to: Point[]
  baselineFrom: number
  baselineTo: number
}

export interface MiniChartProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  /** The values to plot, oldest first. Anything that isn't a finite number is skipped. */
  data: readonly number[]
  /** A value to compare against, such as the previous close. Draws a dashed line and decides the colour. */
  baseline?: number
  /** Fills under the line with a fading tint. */
  area?: boolean
  /** Marks the latest value with a dot. */
  dot?: boolean
  /** Line thickness in pixels. */
  strokeWidth?: number
}

/**
 * A small price line for watchlists, portfolio rows and token pickers. Green when
 * the latest value is above the first one (or the baseline), red when below.
 * When a live feed moves the window along by one point, the line slides left
 * instead of jumping.
 */
export function MiniChart({
  data,
  baseline,
  area = true,
  dot = false,
  strokeWidth = 1.5,
  className,
  "aria-label": ariaLabel,
  ...props
}: MiniChartProps) {
  const reduceMotion = usePrefersReducedMotion()
  const gradientId = `mini-chart-${React.useId().replace(/[^\w-]/g, "")}`
  const next = React.useMemo(() => createPlot(data, baseline), [data, baseline])
  // The same numbers in a new array (data={candles.map(...)} on every render) keep the plot,
  // so an unrelated re-render doesn't cut a slide short.
  const [plot, setPlot] = React.useState(next)
  if (next !== plot && !samePlot(plot, next)) setPlot(next)
  const rest = React.useMemo(() => restPoints(plot), [plot])

  const line = useMotionValue(linePath(rest))
  const fill = useMotionValue(areaPath(rest))
  const dotTop = useMotionValue(percent(yAtRightEdge(rest)))
  const baselineTop = useMotionValue(percent(baselineY(plot)))

  const previous = React.useRef(plot)
  const sliding = React.useRef(false)
  const lastChange = React.useRef(0)

  React.useEffect(() => {
    const before = previous.current
    previous.current = plot
    const interrupted = sliding.current
    sliding.current = false

    const draw = (points: Point[], baselineAt: number) => {
      line.set(linePath(points))
      fill.set(areaPath(points))
      dotTop.set(percent(yAtRightEdge(points)))
      baselineTop.set(percent(baselineAt))
    }
    const snap = () => draw(rest, baselineY(plot))

    if (before === plot || samePlot(before, plot)) {
      if (interrupted) snap()
      return
    }
    const now = performance.now()
    const fast = now - lastChange.current < MIN_SLIDE_INTERVAL_MS
    lastChange.current = now
    const morph = reduceMotion || fast ? null : morphBetween(before, plot)
    if (!morph) {
      snap()
      return
    }

    sliding.current = true
    const controls = animate(0, 1, {
      ...SLIDE_TRANSITION,
      onUpdate: (progress) =>
        draw(
          morph.from.map((point, index) => ({
            x: lerp(point.x, morph.to[index].x, progress),
            y: lerp(point.y, morph.to[index].y, progress),
          })),
          lerp(morph.baselineFrom, morph.baselineTo, progress)
        ),
      onComplete: () => {
        sliding.current = false
        snap()
      },
    })
    return () => controls.stop()
  }, [plot, rest, reduceMotion, line, fill, dotTop, baselineTop])

  const empty = plot.values.length === 0
  const reference = plot.baseline ?? plot.values[0]
  const latest = plot.values[plot.values.length - 1]
  const trend = empty || latest === reference ? "flat" : latest > reference ? "up" : "down"

  // The dot and its halo sit inside the box, so nothing spills into the next column.
  const dotSize = strokeWidth * 2 + 2
  const insetY = dot ? dotSize / 2 + 2 : strokeWidth / 2
  const insetRight = dot ? dotSize / 2 + 2 : 0

  return (
    <div
      role="img"
      aria-label={ariaLabel ?? describe(plot.values, reference)}
      className={cn(
        "relative h-8 w-24 shrink-0 transition-colors duration-300 ease-out",
        trend === "up" && "text-positive",
        trend === "down" && "text-negative",
        trend === "flat" && "text-muted-foreground",
        className
      )}
      {...props}
    >
      {!empty && (
        <div className="absolute" style={{ inset: `${insetY}px ${insetRight}px ${insetY}px 0` }}>
          {plot.baseline !== undefined && (
            // Moved by transform: y in % of this full-height wrapper is a share of the plot's height.
            <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ y: baselineTop }}>
              <span className="absolute inset-x-0 top-0 h-0 border-t border-dashed border-muted-foreground/50" />
            </motion.span>
          )}
          <svg
            aria-hidden
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            // Clips the line's ends at the left and right edges; above and below, the stroke may overhang.
            className="absolute inset-0 size-full overflow-visible [clip-path:inset(-50%_0)]"
          >
            {area && (
              <>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <motion.path d={fill} fill={`url(#${gradientId})`} />
              </>
            )}
            <motion.path
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {dot && (
            <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ y: dotTop }}>
              <span
                className="absolute top-0 right-0 translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-current/20"
                style={{ width: dotSize, height: dotSize }}
              />
            </motion.span>
          )}
        </div>
      )}
    </div>
  )
}

function createPlot(data: readonly number[], baseline: number | undefined): Plot {
  const values = data.filter((value) => Number.isFinite(value))
  const reference = baseline !== undefined && Number.isFinite(baseline) ? baseline : undefined
  let min = reference ?? Infinity
  let max = reference ?? -Infinity
  for (const value of values) {
    if (value < min) min = value
    if (value > max) max = value
  }
  return { values, drawn: values.length > MAX_POINTS ? sample(values) : values, min, max, baseline: reference }
}

/** Keeps the first and last values and, for each stretch in between, its low and its high, in order. */
function sample(values: number[]): number[] {
  const buckets = Math.floor((MAX_POINTS - 2) / 2)
  const inner = values.length - 2
  const drawn = [values[0]]
  for (let bucket = 0; bucket < buckets; bucket++) {
    const start = 1 + Math.floor((bucket * inner) / buckets)
    const end = 1 + Math.floor(((bucket + 1) * inner) / buckets)
    let low = start
    let high = start
    for (let index = start + 1; index < end; index++) {
      if (values[index] < values[low]) low = index
      if (values[index] > values[high]) high = index
    }
    drawn.push(values[Math.min(low, high)], values[Math.max(low, high)])
  }
  drawn.push(values[values.length - 1])
  return drawn
}

/** Top to bottom in viewBox units: the highest value at 0, the lowest at 100, a flat series across the middle. */
function toY(value: number, plot: Plot): number {
  return plot.max === plot.min ? 50 : ((plot.max - value) / (plot.max - plot.min)) * 100
}

function baselineY(plot: Plot): number {
  return plot.baseline === undefined || plot.values.length === 0 ? 50 : toY(plot.baseline, plot)
}

function restPoints(plot: Plot): Point[] {
  const { drawn } = plot
  if (drawn.length === 0) return []
  if (drawn.length === 1) {
    const y = toY(drawn[0], plot)
    return [
      { x: 0, y },
      { x: 100, y },
    ]
  }
  const step = 100 / (drawn.length - 1)
  return drawn.map((value, index) => ({ x: index * step, y: toY(value, plot) }))
}

/**
 * How one series turns into the next, point for point, when the change is one a
 * live feed makes: the window moved along by one value, grew by one, or its
 * latest value changed. Any other change returns null and the line is redrawn.
 */
function morphBetween(before: Plot, after: Plot): Morph | null {
  const a = before.values
  const b = after.values
  if (a.length < 2 || b.length < 2 || a.length > MAX_POINTS || b.length > MAX_POINTS) return null

  const stepA = 100 / (a.length - 1)
  const stepB = 100 / (b.length - 1)
  // Kept inside the box: a value far outside the old range would otherwise fling the line's tip off the chart mid-slide.
  const yA = (value: number) => clamp(toY(value, before))
  const yB = (value: number) => clamp(toY(value, after))

  let from: Point[]
  let to: Point[]
  if (a.length === b.length && matches(a, 1, b, 0, a.length - 1)) {
    // The oldest value dropped off the left, a new one came in on the right.
    const values = [...a, b[b.length - 1]]
    from = values.map((value, index) => ({ x: index * stepA, y: yA(value) }))
    to = values.map((value, index) => ({ x: (index - 1) * stepB, y: yB(value) }))
  } else if (b.length === a.length + 1 && matches(a, 0, b, 0, a.length)) {
    // A new value came in on the right and the line made room for it.
    from = b.map((value, index) => ({ x: index * stepA, y: yA(value) }))
    to = b.map((value, index) => ({ x: index * stepB, y: yB(value) }))
  } else if (a.length === b.length && matches(a, 0, b, 0, a.length - 1)) {
    // Only the latest value moved.
    from = a.map((value, index) => ({ x: index * stepA, y: yA(value) }))
    to = b.map((value, index) => ({ x: index * stepB, y: yB(value) }))
  } else {
    return null
  }

  const baselineTo = baselineY(after)
  const baselineFrom = before.baseline === undefined ? baselineTo : baselineY(before)
  return { from, to, baselineFrom, baselineTo }
}

function matches(a: number[], aStart: number, b: number[], bStart: number, length: number): boolean {
  for (let index = 0; index < length; index++) {
    if (a[aStart + index] !== b[bStart + index]) return false
  }
  return true
}

function samePlot(a: Plot, b: Plot): boolean {
  return (
    a.baseline === b.baseline &&
    a.values.length === b.values.length &&
    matches(a.values, 0, b.values, 0, a.values.length)
  )
}

/** Where the line crosses the right edge, so the dot rides the line while it slides. */
function yAtRightEdge(points: Point[]): number {
  for (let index = points.length - 1; index > 0; index--) {
    const left = points[index - 1]
    const right = points[index]
    if (left.x <= 100 && right.x >= 100) {
      return right.x === left.x ? right.y : lerp(left.y, right.y, (100 - left.x) / (right.x - left.x))
    }
  }
  return points[points.length - 1]?.y ?? 50
}

function linePath(points: Point[]): string {
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join("")
}

function areaPath(points: Point[]): string {
  if (points.length === 0) return ""
  const first = points[0].x.toFixed(2)
  const last = points[points.length - 1].x.toFixed(2)
  return `${linePath(points)}L${last} 100L${first} 100Z`
}

function describe(values: number[], reference: number | undefined): string {
  if (values.length === 0 || reference === undefined) return "No data"
  const latest = values[values.length - 1]
  if (latest === reference) return "No change"
  const direction = latest > reference ? "Up" : "Down"
  if (reference === 0) return direction
  const change = (Math.abs(latest - reference) / Math.abs(reference)) * 100
  return `${direction} ${change < 0.005 ? "<0.01%" : formatPercent(change, { signed: false })}`
}

function percent(y: number): string {
  return `${y.toFixed(2)}%`
}

function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress
}

function clamp(y: number): number {
  return Math.min(100, Math.max(0, y))
}
