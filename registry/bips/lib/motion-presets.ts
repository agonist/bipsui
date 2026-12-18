import * as React from "react"
import type { TargetAndTransition, Transition } from "motion/react"

/** Strong ease-out: anything entering, leaving or answering a press. */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const

/** Strong ease-in-out: something that changes in place, like a check being drawn. */
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const

/** Crossfades and small entrances. */
export const FADE: Transition = { duration: 0.2, ease: EASE_OUT }

/** Exits, a little quicker than entrances. */
export const FADE_OUT: Transition = { duration: 0.12, ease: EASE_OUT }

/** A highlight sliding to the selected option. */
export const HIGHLIGHT: Transition = { type: "spring", duration: 0.3, bounce: 0.15 }

/** Drawing a check or a cross. */
export const DRAW: Transition = { duration: 0.32, ease: EASE_IN_OUT, delay: 0.08 }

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
