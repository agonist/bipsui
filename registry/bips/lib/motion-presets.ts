import * as React from "react"
import type { TargetAndTransition, Transition, Variants } from "motion/react"

/** Strong ease-out: anything entering, leaving or answering a press. */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const

/** Strong ease-in-out: something that changes in place, like a check being drawn. */
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const

/** The house ease-out as a CSS timing function, for CSS transitions and the Web Animations API. */
export const EASE_OUT_CSS = "cubic-bezier(0.23, 1, 0.32, 1)"

/** The house ease-in-out as a CSS timing function. */
export const EASE_IN_OUT_CSS = "cubic-bezier(0.77, 0, 0.175, 1)"

/** Crossfades and small entrances. */
export const FADE: Transition = { duration: 0.2, ease: EASE_OUT }

/** Exits, a little quicker than entrances. */
export const FADE_OUT: Transition = { duration: 0.12, ease: EASE_OUT }

/** A highlight sliding to the selected option. */
export const HIGHLIGHT: Transition = { type: "spring", duration: 0.3, bounce: 0.15 }

/** Drawing a check or a cross. */
export const DRAW: Transition = { duration: 0.32, ease: EASE_IN_OUT, delay: 0.08 }

/** A check drawn inside a button label: lands with the label, by 300ms. */
export const DRAW_INLINE: Transition = { duration: 0.24, ease: EASE_IN_OUT, delay: 0.06 }

/** A bar changing length in place: amounts, progress, shares. */
export const BAR: Transition = { duration: 0.3, ease: EASE_IN_OUT }

/** The same, as a CSS transition on transform. */
export const BAR_CSS = `transform 300ms ${EASE_IN_OUT_CSS}`

/** Digits rolling into place: quick enough for typing, no bounce, so a digit never overshoots. */
export const ROLL: Transition = { type: "spring", duration: 0.3, bounce: 0 }

/** A height reveal (details, a new row) opening. */
export const REVEAL: Transition = { duration: 0.25, ease: EASE_OUT }

/** A height reveal closing, quicker than it opened. */
export const REVEAL_OUT: Transition = { duration: 0.18, ease: EASE_OUT }

/**
 * A panel opening and closing by its height. Opened or closed from the keyboard it does so at once, and under
 * reduced motion it only fades. Give AnimatePresence the same `instant` as `custom`: a panel on its way out
 * reads it from there.
 */
export function revealMotion(reduceMotion: boolean, instant: boolean) {
  const closed = reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }
  return {
    initial: instant ? (false as const) : closed,
    animate: { opacity: 1, height: "auto", transition: REVEAL },
    exit: "gone",
    variants: {
      gone: (skip: boolean) => ({
        ...(skip ? { opacity: 0, height: 0 } : closed),
        pointerEvents: "none" as const,
        transition: skip ? { duration: 0 } : reduceMotion ? FADE_OUT : REVEAL_OUT,
      }),
    } satisfies Variants,
  }
}

/** One turn of a spinner. A quick spinner makes waiting feel shorter. */
export const SPIN_DURATION = "0.7s"

export interface IconSwap {
  initial: TargetAndTransition
  animate: TargetAndTransition
  exit: TargetAndTransition
  transition: Transition
}

/**
 * One icon replacing another (copy → check). The old icon leaves quicker than the new one
 * arrives, so they overlap less. Under reduced motion it only fades.
 */
export function iconSwap(reduceMotion: boolean): IconSwap {
  return reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, transition: FADE_OUT }, transition: FADE }
    : {
        initial: { opacity: 0, scale: 0.9, filter: "blur(2px)" },
        animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
        exit: { opacity: 0, scale: 0.9, filter: "blur(2px)", transition: FADE_OUT },
        transition: FADE,
      }
}

/** A button's label changing step: rises in, rises out, blur bridging the two. Under reduced motion, a fade. */
export function labelSwap(reduceMotion: boolean): IconSwap {
  return {
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(3px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    exit: reduceMotion
      ? { opacity: 0, transition: FADE_OUT }
      : { opacity: 0, y: -10, filter: "blur(3px)", transition: FADE_OUT },
    transition: FADE,
  }
}

type PopoverExit = "instant" | "fade" | "scale"

// The exit is picked when the popover closes, so it is read from AnimatePresence's `custom`.
// A closing popover takes no clicks: the second click of a double-click would pick again.
const POPOVER_VARIANTS: Variants = {
  exit: (mode: PopoverExit) =>
    mode === "instant"
      ? { opacity: 0, pointerEvents: "none", transition: { duration: 0 } }
      : mode === "fade"
        ? { opacity: 0, pointerEvents: "none", transition: FADE_OUT }
        : { opacity: 0, scale: 0.97, pointerEvents: "none", transition: FADE_OUT },
}

export interface PopoverMotion {
  /** For AnimatePresence's `custom`, where the exit is read when the popover closes. */
  custom: PopoverExit
  /** Spread on the popover itself. */
  props: {
    initial: TargetAndTransition | false
    animate: TargetAndTransition
    variants: Variants
    exit: "exit"
  }
}

/**
 * A popover opening from its trigger, and its exits; a closing popover ignores clicks.
 * Opened or closed from the keyboard, it appears or goes at once. Under reduced motion it only fades.
 */
export function popoverMotion({
  reduceMotion,
  openInstant,
  closeInstant,
}: {
  reduceMotion: boolean
  openInstant: boolean
  closeInstant: boolean
}): PopoverMotion {
  return {
    custom: closeInstant ? "instant" : reduceMotion ? "fade" : "scale",
    props: {
      initial: openInstant ? false : reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 },
      animate: { opacity: 1, scale: 1, y: 0, transition: FADE },
      variants: POPOVER_VARIANTS,
      exit: "exit",
    },
  }
}

const SCREEN_MARGIN = 16
const POPOVER_GAP = 8

/**
 * Pass it as the popover's `ref`: it keeps a popover that opens in place inside the window. One that
 * would run past a side is moved back in, and one without room below opens above when it fits there.
 * It grows from its trigger, wherever that ends up. The popover sits in a `relative` box around the trigger.
 */
export function placePopover(popover: HTMLElement | null) {
  const anchor = popover?.offsetParent
  if (!popover || !anchor) return
  const trigger = anchor.getBoundingClientRect()
  // Offsets, not its rectangle: that one is already scaled down for the entrance.
  const left = trigger.left + popover.offsetLeft
  const right = left + popover.offsetWidth
  const height = popover.offsetHeight + POPOVER_GAP
  const shift = Math.max(
    SCREEN_MARGIN - left,
    Math.min(0, document.documentElement.clientWidth - SCREEN_MARGIN - right)
  )
  const above = trigger.bottom + height > window.innerHeight && trigger.top > height
  if (above)
    Object.assign(popover.style, { top: "auto", bottom: "100%", marginTop: "0", marginBottom: `${POPOVER_GAP}px` })
  popover.style.translate = `${shift}px`
  popover.style.transformOrigin = `${trigger.left + trigger.width / 2 - left - shift}px ${above ? "100%" : "0"}`
}

/**
 * Whether the person is using the keyboard: what has focus shows its ring. For a change that arrives
 * without its event. With the event at hand, a click made with a key has `event.detail === 0`.
 */
export function fromKeyboard() {
  return document.activeElement?.matches(":focus-visible") ?? false
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/**
 * Whether the person asked for less motion. It reads false on the server and
 * during hydration, then the real setting, so server and client markup always match.
 */
export function usePrefersReducedMotion() {
  return React.useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  )
}
