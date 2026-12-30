"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { formatPrice, sanitizeAmountInput } from "@/registry/bips/lib/crypto-format"
import { EASE_OUT_CSS, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface LeverageSliderProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The leverage: 10 means 10×. */
  value: number
  onValueChange: (value: number) => void
  /** Default 1. */
  min?: number
  /** Default 50. */
  max?: number
  /** Smallest change. Default 1, so leverage moves in whole numbers. */
  step?: number
  /** Labelled stops under the track; a click sets exactly that value. Default: about five, evenly spaced. */
  marks?: number[]
  /** Which way the position bets, so the message can say whether a drop or a rise liquidates it. */
  side?: "long" | "short"
  /** The liquidation price at this leverage, by your protocol's rules. */
  liquidationPrice?: number
  /** The current price, to say how far away liquidation is. */
  markPrice?: number
  /** Turns the liquidation price into text. Default: US dollars. */
  format?: (price: number) => string
  /** Default "Leverage". */
  label?: string
  disabled?: boolean
}

type Tone = "info" | "warning" | "danger"

// Liquidation closer than this share of the price reads amber, then red.
const WARN_BELOW = 0.15
const DANGER_BELOW = 0.05
// Half the thumb: its centre travels this far in from each end, so it never hangs past them.
const INSET = 10
// A click on the track or a mark glides the thumb there. A drag, the keys and the buttons don't.
const GLIDE = `200ms ${EASE_OUT_CSS}`
// Holding − or + repeats after a pause, then speeds up.
const HOLD_DELAY = 400
const HOLD_SLOW = 80
const HOLD_FAST = 35
const HOLD_SPEED_UP_AFTER = 12
// A touch counts as a drag once it has moved this far sideways; until then it may be a scroll.
const TOUCH_SLOP = 4

/**
 * Picks leverage for a position: drag, click a mark, press − or +, or type it. Says how
 * close the liquidation price is, in amber and then red as it gets close.
 */
export function LeverageSlider({
  value,
  onValueChange,
  min = 1,
  max = 50,
  step = 1,
  marks: marksProp,
  side,
  liquidationPrice,
  markPrice,
  format = formatPrice,
  label = "Leverage",
  disabled = false,
  className,
  ...props
}: LeverageSliderProps) {
  const reduceMotion = usePrefersReducedMotion()
  const trackRef = React.useRef<HTMLDivElement>(null)
  const thumbRef = React.useRef<HTMLDivElement>(null)
  const marksRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const dragPointer = React.useRef<number | null>(null)
  const grabOffset = React.useRef(0)
  // Where a press started. A touch stays undecided (`live` false) until it moves sideways, so
  // a vertical scroll that starts on the track never changes the leverage.
  const press = React.useRef({ x: 0, value: 0, onThumb: false, live: true })
  const holdTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [hiddenMarks, setHiddenMarks] = React.useState<number[]>([])
  const [dragging, setDragging] = React.useState(false)
  const [gliding, setGliding] = React.useState(false)
  // Focus the pointer gave the thumb shows no ring; Tab and the arrow keys bring it back.
  const [pointerFocus, setPointerFocus] = React.useState(false)
  const [editing, setEditing] = React.useState(false)
  const [text, setText] = React.useState("")
  // The field holds something typed that isn't committed yet. Leaving it untouched changes nothing.
  const typed = React.useRef(false)
  // Renders again after each report, so an app that keeps its own value is read back.
  const [, readBack] = React.useReducer((count: number) => count + 1, 0)
  const id = React.useId().replace(/[^\w-]/g, "")
  const labelId = `leverage-${id}-label`
  const messageId = `leverage-${id}-message`

  const decimals = decimalsOf(step)
  // A mark outside the range has no place on the track.
  const marks = marksProp
    ? [...new Set(marksProp)].filter((mark) => mark >= min && mark <= max).sort((a, b) => a - b)
    : defaultMarks(min, max)
  const current = clamp(Number.isNaN(value) ? min : value, min, max)
  const ratio = max > min ? (current - min) / (max - min) : 0
  const message = describe({ leverage: current, side, liquidationPrice, markPrice, format })
  const glide = gliding && !reduceMotion
  const marksKey = marks.join()

  // The latest value and callback, for a held button whose timer outlives the render it started in.
  // The value as given, not clamped: a value above a lowered max is reported once it moves to max.
  const latest = React.useRef(value)
  const onChangeRef = React.useRef(onValueChange)
  React.useLayoutEffect(() => {
    latest.current = value
    onChangeRef.current = onValueChange
  })

  React.useEffect(() => () => clearTimeout(holdTimer.current), [])

  // Labels that would print over each other are hidden, the first and last always kept.
  // Measured, since the width depends on the font and the container.
  React.useLayoutEffect(() => {
    const row = marksRef.current
    if (!row) return
    function fit() {
      const markLabels = [...row!.querySelectorAll<HTMLElement>("[data-mark]")]
      const boxes = markLabels.map((node) => node.getBoundingClientRect())
      const last = boxes[boxes.length - 1]
      const hidden: number[] = []
      let keptRight = boxes[0]?.right ?? -Infinity
      for (let index = 1; index < boxes.length - 1; index++) {
        const box = boxes[index]
        if (box.left < keptRight + 6 || box.right > last.left - 6) hidden.push(index)
        else keptRight = box.right
      }
      setHiddenMarks((previous) => (previous.join() === hidden.join() ? previous : hidden))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(row)
    return () => observer.disconnect()
  }, [marksKey])

  /** Rounds onto the step grid, clamps, and reports it if it changed. Returns where it landed. */
  function change(next: number, { glideTo = false } = {}) {
    const rounded = Math.round((next - min) / step) * step + min
    // Two decimals more than the step, for a min or a max that isn't on its grid.
    return report(Number(clamp(rounded, min, max).toFixed(decimals + 2)), { glideTo })
  }

  function report(next: number, { glideTo = false } = {}) {
    setGliding(glideTo)
    if (next !== latest.current) {
      latest.current = next
      onChangeRef.current(next)
      readBack()
    }
    return next
  }

  /**
   * Steps up or down, onto the grid first from a value between two steps. A fine step still moves
   * by whole leverage here: 12.3 → 13 or 12.
   */
  function nudge(direction: 1 | -1, times = 1) {
    const from = clamp(Number.isNaN(latest.current) ? min : latest.current, min, max)
    const [origin, unit] = step >= 1 ? [min, step] : [0, 1]
    const at = (from - origin) / unit
    const next = direction > 0 ? Math.floor(at + 1e-9) + 1 : Math.ceil(at - 1e-9) - 1
    return change(origin + (next + direction * (times - 1)) * unit)
  }

  // The window listeners of the hold in progress, so they can be removed again.
  const holdEnd = React.useRef<{ up: () => void; cancel: () => void } | null>(null)

  function stopHold() {
    clearTimeout(holdTimer.current)
    if (holdEnd.current) {
      window.removeEventListener("pointerup", holdEnd.current.up)
      window.removeEventListener("pointercancel", holdEnd.current.cancel)
      holdEnd.current = null
    }
  }

  function startHold(direction: 1 | -1) {
    stopHold()
    const before = clamp(latest.current, min, max)
    nudge(direction)
    let repeats = 0
    // Once it speeds up, a long range moves faster too: 1 to 1001 doesn't take half a minute.
    const fastTimes = Math.max(1, Math.round((max - min) / 50 / Math.max(step, 1)))
    const tick = () => {
      const fast = repeats > HOLD_SPEED_UP_AFTER
      const landed = nudge(direction, fast ? fastTimes : 1)
      if (landed <= min || landed >= max) return
      repeats++
      holdTimer.current = setTimeout(tick, fast ? HOLD_FAST : HOLD_SLOW)
    }
    holdTimer.current = setTimeout(tick, HOLD_DELAY)
    // The button can stop taking pointer events at the end of the range, so listen on the window.
    // A touch the browser takes for a scroll before any repeat undoes its first step.
    const up = () => stopHold()
    const cancel = () => {
      if (repeats === 0) report(before)
      stopHold()
    }
    holdEnd.current = { up, cancel }
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", cancel)
  }

  function valueAt(clientX: number) {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 2 * INSET) return current
    return min + clamp((clientX - rect.left - INSET) / (rect.width - 2 * INSET), 0, 1) * (max - min)
  }

  function focusThumb() {
    setPointerFocus(true)
    if (document.activeElement !== thumbRef.current) thumbRef.current?.focus({ preventScroll: true })
  }

  /** The press became a drag (or a click on the track): take focus and move. */
  function goLive(clientX: number) {
    press.current.live = true
    focusThumb()
    setDragging(true)
    if (!press.current.onThumb) change(valueAt(clientX), { glideTo: true })
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    // A second finger while dragging is ignored, so the thumb doesn't jump to it.
    if (disabled || event.button !== 0 || dragPointer.current !== null) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragPointer.current = event.pointerId
    const onThumb = thumbRef.current?.contains(event.target as Node) ?? false
    // Grabbing the thumb off-centre keeps it under the pointer instead of jumping to it. Measured
    // from where the thumb is on screen, which mid-glide isn't yet where the value is.
    const box = thumbRef.current?.getBoundingClientRect()
    grabOffset.current = onThumb && box ? valueAt(event.clientX) - valueAt(box.left + box.width / 2) : 0
    press.current = { x: event.clientX, value: current, onThumb, live: false }
    if (event.pointerType !== "touch") goLive(event.clientX)
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== dragPointer.current) return
    if (!press.current.live) {
      if (Math.abs(event.clientX - press.current.x) < TOUCH_SLOP) return
      goLive(press.current.x)
    }
    change(valueAt(event.clientX) - grabOffset.current)
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== dragPointer.current) return
    // A tap: it never moved, so it lands now.
    if (!press.current.live) goLive(event.clientX)
    endDrag(event)
  }

  function onPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== dragPointer.current) return
    // The browser took the touch for a scroll: put the leverage back as it was.
    if (press.current.live) report(press.current.value)
    endDrag(event)
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== dragPointer.current) return
    dragPointer.current = null
    setDragging(false)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    // A tenth of the range, rounded to whole leverage: 50 → 45, not 45.1.
    const page = Math.max(step, 1, Math.round((max - min) / 10))
    const moves: Record<string, () => number> = {
      ArrowRight: () => nudge(1),
      ArrowUp: () => nudge(1),
      ArrowLeft: () => nudge(-1),
      ArrowDown: () => nudge(-1),
      PageUp: () => change(current + page),
      PageDown: () => change(current - page),
      Home: () => change(min),
      End: () => change(max),
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    setPointerFocus(false)
    move()
  }

  function stepButton(direction: 1 | -1) {
    const atEnd = direction > 0 ? current >= max : current <= min
    const inactive = disabled || atEnd
    return (
      <button
        type="button"
        aria-label={`${direction > 0 ? "Increase" : "Decrease"} ${label.toLowerCase()}`}
        aria-disabled={inactive || undefined}
        tabIndex={disabled ? -1 : undefined}
        onPointerDown={(event) => {
          if (event.button !== 0 || inactive) return
          // The field commits what it holds first, so its blur can't undo this step afterwards.
          inputRef.current?.blur()
          startHold(direction)
        }}
        onPointerLeave={stopHold}
        onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => {
          // A pointer press was handled on the way down; Enter and Space arrive here.
          if (event.detail === 0 && !inactive) nudge(direction)
        }}
        className={cn(
          // The before: box makes a 36×44 target for a finger without spacing the buttons out.
          "relative grid size-[28px] shrink-0 cursor-pointer touch-manipulation place-items-center rounded-lg text-muted-foreground select-none [-webkit-touch-callout:none] aria-disabled:cursor-default",
          "before:absolute before:-inset-x-1 before:-inset-y-2",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
          "hover:bg-background hover:text-foreground active:scale-95",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          "aria-disabled:pointer-events-none aria-disabled:opacity-35"
        )}
      >
        <svg
          className="size-[14px]"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          aria-hidden
        >
          <path d={direction > 0 ? "M3 8h10M8 3v10" : "M3 8h10"} />
        </svg>
      </button>
    )
  }

  const shownDecimals = Math.max(decimals, 2)
  const shown = editing ? text : formatLeverage(current, shownDecimals)
  // Wide enough for the largest value, so the field doesn't change size while typing.
  const fieldWidth = `${formatLeverage(max, 0).length + (decimals > 0 ? decimals + 1 : 0) + 0.25}ch`

  function commit() {
    if (typed.current && text !== "") change(Number(text))
    typed.current = false
  }

  return (
    <div {...props} className={cn("relative w-full", disabled && "opacity-50", className)}>
      {/* The field goes under the label where the two don't fit side by side, as with large text. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
        <div
          dir="ltr"
          className={cn(
            "ms-auto flex h-9 shrink-0 items-center rounded-xl bg-muted p-1 text-sm font-semibold tabular-nums",
            "has-[input:focus]:ring-[3px] has-[input:focus]:ring-ring/50"
          )}
        >
          {stepButton(-1)}
          <input
            ref={inputRef}
            aria-label={`${label}, exact value`}
            inputMode={decimals > 0 ? "decimal" : "numeric"}
            autoComplete="off"
            disabled={disabled}
            value={shown}
            onFocus={(event) => {
              setEditing(true)
              typed.current = false
              setText(formatLeverage(current, shownDecimals))
              event.currentTarget.select()
            }}
            onChange={(event) => {
              const next = sanitizeAmountInput(event.target.value, decimals, text)
              setText(next)
              typed.current = true
              // Typing moves the thumb at once, without a glide: it changes on every key. Above max
              // it waits at max; below min it waits, as "1" may be on its way to "1.5".
              if (next !== "" && Number(next) >= min) change(Number(next))
            }}
            onBlur={() => {
              setEditing(false)
              commit()
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                // Commits and stays in the field, showing what it landed on: 80 typed over a max of 50 reads 50.
                commit()
                setText(formatLeverage(clamp(latest.current, min, max), shownDecimals))
              }
              if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault()
                typed.current = false
                setText(formatLeverage(nudge(event.key === "ArrowUp" ? 1 : -1), shownDecimals))
              }
            }}
            // 16px on touch screens: iOS zooms the page into a smaller field when it takes focus.
            className="ms-1 bg-transparent text-end text-base outline-none pointer-fine:text-sm"
            style={{ width: fieldWidth }}
          />
          <span className="me-1 text-muted-foreground">×</span>
          {stepButton(1)}
        </div>
      </div>

      <div
        dir="ltr"
        className={cn(
          "relative mt-1 touch-pan-y py-3 select-none",
          // A taller band to press than to see: up into the gap, down over the marks row.
          "before:absolute before:inset-x-0 before:-top-1 before:-bottom-2.5",
          disabled ? "cursor-not-allowed" : "cursor-pointer"
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={endDrag}
      >
        <div ref={trackRef} className="@container relative h-1.5 rounded-4xl bg-foreground/10">
          {/* Mark dots twice: grey on the track, and light inside the fill, which uncovers them
              exactly as it grows, glide included. */}
          <MarkDots marks={marks} min={min} max={max} className="bg-foreground/25" />
          <div
            className="absolute inset-0 rounded-4xl bg-foreground"
            style={{
              // Filled up to the thumb's centre, which travels inset from the ends. The corners are the track's.
              clipPath: `inset(0 calc(${round((1 - ratio) * 100)}% + ${round(INSET - (1 - ratio) * 2 * INSET)}px) 0 0 round calc(var(--radius) * 2.6))`,
              transition: glide ? `clip-path ${GLIDE}` : undefined,
            }}
          >
            <MarkDots marks={marks} min={min} max={max} className="bg-background/60" />
          </div>
          {/* Placed by transform alone, as a share of the track's width (cqw). The knob inside
              scales while dragged; scaling this element would scale its offset too. */}
          <div
            ref={thumbRef}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-labelledby={labelId}
            aria-describedby={messageId}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={current}
            aria-valuetext={`${formatLeverage(current, shownDecimals)}×`}
            aria-disabled={disabled || undefined}
            onKeyDown={onKeyDown}
            onBlur={() => setPointerFocus(false)}
            className="group absolute top-1/2 left-0 size-5 outline-none"
            style={{
              transform: `translate(calc(${INSET}px + ${round(ratio)} * (100cqw - ${2 * INSET}px) - 50%), -50%)`,
              transition: glide ? `transform ${GLIDE}` : undefined,
            }}
          >
            <span
              className={cn(
                "block size-full rounded-4xl bg-white",
                "shadow-[0_0_0_0.5px_rgb(0_0_0/0.14),0_1px_2px_rgb(0_0_0/0.14),0_2px_6px_rgb(0_0_0/0.1)]",
                "dark:shadow-[0_0_0_0.5px_rgb(0_0_0/0.5),0_1px_3px_rgb(0_0_0/0.5)]",
                "transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
                dragging && "scale-110",
                !pointerFocus && "group-focus-visible:ring-[3px] group-focus-visible:ring-ring/60"
              )}
            />
          </div>
        </div>
      </div>

      {/* Lets presses through to the track's band, except on the labels themselves. */}
      <div
        ref={marksRef}
        dir="ltr"
        className="pointer-events-none relative h-4 text-xs text-muted-foreground tabular-nums select-none"
      >
        {marks.map((mark, index) => {
          const atStart = mark === min
          const atEnd = mark === max && !atStart
          return (
            <button
              key={mark}
              type="button"
              tabIndex={-1}
              data-mark
              disabled={disabled}
              // Keeps focus on the thumb, so the arrow keys carry on from the mark.
              onPointerDown={(event) => {
                event.preventDefault()
                focusThumb()
              }}
              // Exactly the mark, even one between two steps.
              onClick={() => report(mark, { glideTo: true })}
              className={cn(
                "pointer-events-auto absolute top-0 cursor-pointer touch-manipulation hover:text-foreground disabled:cursor-default",
                // Marks light up as the thumb passes them: a fade only while it glides, at once otherwise.
                glide && "transition-colors duration-150",
                // The end labels line up with the track's ends instead of hanging past them.
                !atStart && !atEnd && "-translate-x-1/2",
                current >= mark && "text-foreground",
                hiddenMarks.includes(index) && "invisible"
              )}
              style={atEnd ? { right: 0 } : { left: atStart ? 0 : along((mark - min) / (max - min)) }}
            >
              {formatLeverage(mark, 2)}×
            </button>
          )
        })}
      </div>

      <p
        id={messageId}
        className={cn(
          // Two lines kept free, so the message going from one line to two doesn't move what's below.
          "mt-3 flex min-h-10 items-start gap-1.5 text-[0.8125rem] leading-5",
          message.tone === "danger"
            ? "text-negative"
            : message.tone === "warning"
              ? "text-foreground"
              : "text-muted-foreground"
        )}
      >
        {message.tone !== "info" && <WarningIcon className={message.tone === "warning" ? "text-warning" : ""} />}
        {message.text}
      </p>
      {/* Screen readers hear the risk when it changes, not every new number while dragging. */}
      <span className="sr-only" aria-live="polite">
        {message.tone === "danger"
          ? "High liquidation risk"
          : message.tone === "warning"
            ? "Raised liquidation risk"
            : ""}
      </span>
    </div>
  )
}

function describe({
  leverage,
  side,
  liquidationPrice,
  markPrice,
  format,
}: {
  leverage: number
  side: LeverageSliderProps["side"]
  liquidationPrice: number | undefined
  markPrice: number | undefined
  format: (price: number) => string
}): { tone: Tone; text: string } {
  // A price that isn't known yet reads as if it wasn't given.
  if (liquidationPrice !== undefined && Number.isFinite(liquidationPrice)) {
    if (liquidationPrice <= 0) return { tone: "info", text: "No price would liquidate this position." }
    if (markPrice === undefined || !(markPrice > 0)) {
      return { tone: toneFor(1 / leverage), text: `Liquidation at ${format(liquidationPrice)}.` }
    }
    const reached =
      (side === "long" && liquidationPrice >= markPrice) || (side === "short" && liquidationPrice <= markPrice)
    if (reached) {
      return { tone: "danger", text: `The current price is already past liquidation, at ${format(liquidationPrice)}.` }
    }
    const distance = Math.abs(markPrice - liquidationPrice) / markPrice
    return {
      tone: toneFor(distance),
      text: `Liquidation at ${format(liquidationPrice)}, ${percent(distance)} ${liquidationPrice < markPrice ? "below" : "above"} the current price.`,
    }
  }
  // At 1× a long can only lose its margin at a price of zero. A short still can: the price can double.
  if (leverage <= 1 && side !== "short") {
    return { tone: "info", text: "No leverage: your margin covers the whole position." }
  }
  // Without a price, 1 ÷ leverage is the move that wipes out the margin; liquidation comes a little sooner.
  const move = percent(1 / leverage)
  return {
    tone: toneFor(1 / leverage),
    text:
      side === undefined
        ? `A move of less than ${move} against you liquidates the position.`
        : `A ${side === "long" ? "drop" : "rise"} of less than ${move} liquidates the position.`,
  }
}

function toneFor(distance: number): Tone {
  return distance < DANGER_BELOW ? "danger" : distance < WARN_BELOW ? "warning" : "info"
}

/** Stops at a round interval, about five of them: 1, 10, 20 … 50, or 1, 25, 50, 75, 100. */
function defaultMarks(min: number, max: number) {
  const interval = [1, 2, 5, 10, 25, 50, 100, 250, 500].find((candidate) => max / candidate <= 5) ?? Math.ceil(max / 5)
  const marks = [min]
  for (let mark = interval; mark <= max; mark += interval) {
    if (mark > min) marks.push(mark)
  }
  const last = marks[marks.length - 1]
  if (last !== max) {
    // A last stop just short of max would crowd it: max takes its place.
    if (max - last < interval / 2 && marks.length > 1) marks[marks.length - 1] = max
    else marks.push(max)
  }
  return marks
}

function MarkDots({ marks, min, max, className }: { marks: number[]; min: number; max: number; className: string }) {
  return marks.map((mark) => {
    const at = (mark - min) / (max - min)
    if (at <= 0 || at >= 1) return null
    return (
      <span
        key={mark}
        aria-hidden
        className={cn("absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full", className)}
        style={{ left: along(at) }}
      />
    )
  })
}

/** Where a share of the range sits along the track, allowing for the thumb's inset. */
function along(share: number) {
  return `calc(${INSET}px + ${round(share * 100)}% - ${round(share * 2 * INSET)}px)`
}

function formatLeverage(value: number, decimals: number) {
  return String(Number(value.toFixed(decimals)))
}

function percent(share: number) {
  return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 }).format(share)
}

function decimalsOf(step: number) {
  const [, fraction = ""] = String(step).split(".")
  return fraction.length
}

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), high)
}

/** Four decimals: longer floats in inline styles would not match after hydration. */
function round(value: number) {
  return Math.round(value * 1e4) / 1e4
}

function WarningIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn("mt-[3px] size-3.5 shrink-0", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01" />
    </svg>
  )
}
