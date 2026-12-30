"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import {
  DRAW_INLINE,
  EASE_OUT_CSS,
  SPIN_DURATION,
  labelSwap,
  usePrefersReducedMotion,
} from "@/registry/bips/lib/motion-presets"

// Letting go empties the button much faster than holding filled it.
const RELEASE_MS = 200

// Two presses closer than this are one nervous double-click, not a decision.
const DOUBLE_PRESS_MS = 500

// How long a short press keeps waiting for the second one.
const ARMED_MS = 4000

const DONE_MS = 1800

type Phase = "idle" | "armed" | "pending" | "done"

export interface HoldButtonProps extends Omit<React.ComponentProps<"button">, "onClick" | "type"> {
  /** Runs once the button is held to the end. Return a promise to show progress until it settles. */
  onConfirm: () => void | Promise<unknown>
  /** What holding does, such as "Hold to send €500". */
  children: React.ReactNode
  /** How long to hold, in milliseconds. Default 1200. */
  duration?: number
  /** Shown after a short press, which can be repeated instead of holding. Default "Press again, or hold". */
  againLabel?: string
  /** Shown while `onConfirm` runs. Default "Sending". */
  pendingLabel?: string
  /** Shown for a moment once it's done. Default "Done". */
  doneLabel?: string
  /** Shown when `onConfirm` fails. Default "That didn't go through. Try again." */
  errorMessage?: string
  /**
   * Where that is said. "bottom", the default, keeps a line for it under the button. "top" lays it over the
   * room above, for a button at the bottom of a dialog. Either way the button stays where it is.
   */
  errorSide?: "top" | "bottom"
  /** "danger" for what can't be undone, such as closing an account. Default "default". */
  tone?: "default" | "danger"
}

/**
 * A button for what shouldn't happen by accident: it fills while held, and empties at once when let go.
 * Works with a finger, a mouse, Space or Enter. Whoever can't hold a button can press it twice.
 */
export function HoldButton({
  onConfirm,
  children,
  duration = 1200,
  againLabel = "Press again, or hold",
  pendingLabel = "Sending",
  doneLabel = "Done",
  errorMessage = "That didn't go through. Try again.",
  errorSide = "bottom",
  tone = "default",
  disabled = false,
  className,
  onPointerDown,
  onPointerUp,
  onPointerMove,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  onContextMenu,
  ...props
}: HoldButtonProps) {
  const reduceMotion = usePrefersReducedMotion()
  const [phase, setPhase] = React.useState<Phase>("idle")
  const [holding, setHolding] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const holdTimer = React.useRef<number | undefined>(undefined)
  const phaseTimer = React.useRef<number | undefined>(undefined)
  const armedAt = React.useRef(-Infinity)
  const mounted = React.useRef(false)
  React.useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      window.clearTimeout(holdTimer.current)
      window.clearTimeout(phaseTimer.current)
    }
  }, [])

  const busy = phase === "pending" || phase === "done"
  const blocked = disabled || busy

  // Turned off under someone's finger: the hold must not finish.
  React.useEffect(() => {
    if (!disabled) return
    window.clearTimeout(holdTimer.current)
    holdTimer.current = undefined
  }, [disabled])

  async function confirm() {
    window.clearTimeout(holdTimer.current)
    window.clearTimeout(phaseTimer.current)
    holdTimer.current = undefined
    setHolding(false)
    setFailed(false)
    setPhase("pending")
    try {
      await onConfirm()
    } catch {
      if (!mounted.current) return
      setFailed(true)
      setPhase("idle")
      return
    }
    if (!mounted.current) return
    setPhase("done")
    phaseTimer.current = window.setTimeout(() => setPhase("idle"), DONE_MS)
  }

  function start() {
    if (blocked || holdTimer.current !== undefined) return
    setHolding(true)
    holdTimer.current = window.setTimeout(confirm, duration)
  }

  /** Let go early. `pressed` when it was a press rather than a finger sliding off to change its mind. */
  function release(pressed: boolean) {
    setHolding(false)
    if (holdTimer.current === undefined) return
    window.clearTimeout(holdTimer.current)
    holdTimer.current = undefined
    if (pressed) press()
  }

  function press() {
    const now = performance.now()
    if (phase === "armed" && now - armedAt.current >= DOUBLE_PRESS_MS) {
      void confirm()
      return
    }
    if (phase !== "armed") armedAt.current = now
    setFailed(false)
    setPhase("armed")
    window.clearTimeout(phaseTimer.current)
    phaseTimer.current = window.setTimeout(() => setPhase("idle"), ARMED_MS)
  }

  const filling = holding && !disabled
  const label =
    phase === "armed" ? againLabel : phase === "pending" ? pendingLabel : phase === "done" ? doneLabel : children

  return (
    <div className={cn("relative w-full", className)}>
      <button
        {...props}
        type="button"
        disabled={disabled && !busy}
        aria-disabled={busy || undefined}
        data-holding={filling || undefined}
        onPointerDown={(event) => {
          onPointerDown?.(event)
          if (event.isPrimary && event.button === 0) start()
        }}
        onPointerUp={(event) => {
          onPointerUp?.(event)
          release(true)
        }}
        onPointerMove={(event) => {
          onPointerMove?.(event)
          if (holdTimer.current === undefined) return
          // A finger belongs to the button it came down on, so sliding off it is never a "leave".
          const box = event.currentTarget.getBoundingClientRect()
          const { clientX: x, clientY: y } = event
          if (x < box.left || x > box.right || y < box.top || y > box.bottom) release(false)
        }}
        onPointerLeave={(event) => {
          onPointerLeave?.(event)
          release(false)
        }}
        onPointerCancel={(event) => {
          onPointerCancel?.(event)
          release(false)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.key !== " " && event.key !== "Enter") return
          // No click on top of the hold, and Space doesn't scroll the page.
          event.preventDefault()
          if (!event.repeat) start()
        }}
        onKeyUp={(event) => {
          onKeyUp?.(event)
          if (event.key !== " " && event.key !== "Enter") return
          event.preventDefault()
          release(true)
        }}
        // A screen reader or voice control clicks without a pointer or a key: that is a press.
        onClick={(event) => {
          if (event.detail === 0 && !blocked) press()
        }}
        onBlur={(event) => {
          onBlur?.(event)
          release(false)
        }}
        // A long press opens a menu on Android.
        onContextMenu={(event) => {
          onContextMenu?.(event)
          event.preventDefault()
        }}
        className={cn(
          // A thumb rolls sideways while it holds: only up and down is left to the browser, to scroll.
          "relative grid min-h-14 w-full cursor-pointer touch-pan-y touch-pinch-zoom grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden rounded-2xl px-[16px] py-3 text-base font-semibold select-none [-webkit-touch-callout:none] disabled:cursor-default aria-disabled:cursor-default",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          filling && "scale-[0.98]",
          phase === "done"
            ? "bg-positive/15 text-positive"
            : disabled && !busy
              ? "bg-muted text-muted-foreground"
              : tone === "danger"
                ? "bg-negative text-background"
                : "bg-primary text-primary-foreground",
          busy && "pointer-events-none"
        )}
      >
        {/* The time left, drawn: it fills evenly, as time passes, and empties at once. */}
        <span
          aria-hidden
          className="absolute inset-0 bg-current opacity-25"
          style={{
            clipPath: filling ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
            // Once it is full there is nothing to take back: the next label is already in.
            transition: filling
              ? `clip-path ${duration}ms linear`
              : busy
                ? "none"
                : `clip-path ${RELEASE_MS}ms ${EASE_OUT_CSS}`,
          }}
        />
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={phase}
            className="relative col-start-1 row-start-1 flex max-w-full min-w-0 items-center gap-2 text-center text-balance"
            {...labelSwap(reduceMotion)}
          >
            {phase === "pending" && <Spinner reduceMotion={reduceMotion} />}
            {phase === "done" && <Check reduceMotion={reduceMotion} />}
            <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
          </motion.span>
        </AnimatePresence>
      </button>
      <p
        role="status"
        className={cn(
          "px-1 text-[0.8125rem] leading-5 text-negative",
          errorSide === "top" ? "absolute inset-x-0 bottom-full mb-2" : "mt-2 min-h-5"
        )}
      >
        {failed ? errorMessage : ""}
      </p>
      {/* The button's new name isn't announced while it has focus, so progress is said here. */}
      <span className="sr-only" aria-live="polite">
        {phase === "idle" ? "" : label}
      </span>
    </div>
  )
}

function Check({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      className="size-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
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
  )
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
