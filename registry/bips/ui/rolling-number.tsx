"use client"

import * as React from "react"
import { AnimatePresence, motion, type Transition, type Variants } from "motion/react"

import { cn } from "@/lib/utils"
import { FADE, FADE_OUT, ROLL, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]

// Under reduced motion, symbols fade in place: nothing slides or blurs.
const REDUCED_TRANSITION: Transition = { ...FADE, layout: { duration: 0 } }

const INSTANT: Transition = { duration: 0 }

type Mode = "still" | "reduced" | "full"

// A character that appears drops in from above; one that goes drops out below. The exit is
// picked when it leaves, from AnimatePresence's `custom`, so a still update stays still.
const CHARACTER_VARIANTS: Variants = {
  enter: (mode: Mode) =>
    mode === "full" ? { opacity: 0, y: "-30%", filter: "blur(2px)" } : { opacity: mode === "still" ? 1 : 0 },
  shown: { opacity: 1, y: "0%", filter: "blur(0px)" },
  exit: (mode: Mode) =>
    mode === "still"
      ? { opacity: 0, transition: INSTANT }
      : mode === "reduced"
        ? { opacity: 0, transition: FADE_OUT }
        : { opacity: 0, y: "30%", filter: "blur(2px)", transition: FADE_OUT },
}

const defaultFormat = (value: number | string) =>
  typeof value === "number" ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value) : value

const RIGHT_TO_LEFT = /[\u0590-\u08ff]/

type Trend = "up" | "down" | null

export interface RollingNumberProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** The value to show. Pass a decimal string for amounts that must keep every digit. */
  value: number | string
  /** Turns the value into the text on screen. By default a number gets en-US grouping and two decimals, and a string shows as it is. */
  format?: (value: number | string) => string
  /** Tints the number green or red for a moment when the value rises or falls. */
  flash?: boolean
  /** The decimal mark used by `format`, so digits line up around it. Default ".". */
  decimalSeparator?: string
  /** Spring or tween for the rolling digits. */
  transition?: Transition
  /**
   * Set false while the change follows typing, such as a quote updating under the field
   * someone is typing in: the number then changes in place. Default true.
   */
  animated?: boolean
}

/**
 * A number whose digits roll into place when it changes. Each digit keeps its
 * place relative to the decimal mark, so 9.99 → 10.00 rolls the fraction and
 * slides a new digit in on the left.
 */
export function RollingNumber({
  value,
  format = defaultFormat,
  flash = false,
  decimalSeparator = ".",
  transition = ROLL,
  animated = true,
  className,
  ...props
}: RollingNumberProps) {
  const reduceMotion = usePrefersReducedMotion()
  const text = format(value)
  const numeric = Number(value)
  // Arabic and Hebrew letters join and run right to left, so text that has them changes whole.
  const whole = RIGHT_TO_LEFT.test(text)
  const characters = React.useMemo<Character[]>(
    () => (whole ? [{ char: text, key: "text", isDigit: false }] : splitCharacters(text, decimalSeparator)),
    [whole, text, decimalSeparator]
  )
  // Digits are tabular, so characters only move when one is added, removed or swapped for another symbol.
  const layoutKey = React.useMemo(() => characters.map((character) => character.key).join("|"), [characters])

  const [previous, setPrevious] = React.useState(numeric)
  const [trend, setTrend] = React.useState<Trend>(null)
  // Object.is, since NaN (0 ÷ 0 while a price loads) is never equal to itself.
  if (!Object.is(numeric, previous)) {
    setPrevious(numeric)
    if (flash && Number.isFinite(numeric) && Number.isFinite(previous)) {
      setTrend(numeric > previous ? "up" : "down")
    }
  }

  React.useEffect(() => {
    if (!trend) return
    const timeout = window.setTimeout(() => setTrend(null), 900)
    return () => window.clearTimeout(timeout)
  }, [trend, numeric])

  const mode: Mode = !animated ? "still" : reduceMotion ? "reduced" : "full"
  const activeTransition: Transition = mode === "full" ? transition : INSTANT
  const characterTransition: Transition =
    mode === "still" ? INSTANT : mode === "reduced" ? REDUCED_TRANSITION : activeTransition

  return (
    <span
      className={cn(
        "relative inline-flex whitespace-nowrap tabular-nums",
        // Only a flash fades the colour: otherwise a colour inherited from the parent changes with it.
        flash && "transition-colors duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]",
        className,
        trend === "up" && "text-positive duration-150",
        trend === "down" && "text-negative duration-150"
      )}
      {...props}
    >
      {/* Copying takes this text once, not the digits each place rolls through. */}
      <span className="sr-only">{text}</span>
      {/* A number reads left to right on a right-to-left page too. */}
      <span aria-hidden dir={whole ? undefined : "ltr"} className="inline-flex select-none">
        <AnimatePresence initial={false} mode="popLayout" custom={mode}>
          {characters.map((character) => (
            // A new digit (9.99 → 10.00) drops in like a symbol, rather than appearing over the
            // digit that slides away from its place.
            <motion.span
              key={character.key}
              layout="position"
              layoutDependency={layoutKey}
              custom={mode}
              variants={CHARACTER_VARIANTS}
              initial="enter"
              animate="shown"
              exit="exit"
              transition={characterTransition}
              className={character.isDigit ? "inline-flex" : "inline-block whitespace-pre"}
            >
              {character.isDigit ? (
                <Digit digit={Number(character.char)} transition={activeTransition} reduced={mode === "reduced"} />
              ) : (
                character.char
              )}
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </span>
  )
}

function Digit({ digit, transition, reduced = false }: { digit: number; transition: Transition; reduced?: boolean }) {
  // Under reduced motion, a digit that changes crossfades in place instead of rolling.
  if (reduced) {
    return (
      <span className="relative inline-block">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={digit}
            className="inline-block"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: FADE_OUT }}
            transition={FADE}
          >
            {digit}
          </motion.span>
        </AnimatePresence>
      </span>
    )
  }
  return (
    // Clipped for the eye, and contained: ten digits tall, it would otherwise add blank room to whatever scrolls.
    <span className="relative inline-block contain-paint [clip-path:inset(0)]">
      <span className="invisible">0</span>
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col items-center"
        initial={false}
        animate={{ y: `${-digit * 10}%` }}
        transition={transition}
      >
        {DIGITS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </motion.span>
    </span>
  )
}

interface Character {
  char: string
  key: string
  isDigit: boolean
}

/**
 * Gives every character a key that survives value changes. Digits and the marks
 * between them are keyed by their distance from the decimal mark; leading and
 * trailing symbols ($, −, %, M) are keyed from the ends, so they never jump.
 */
function splitCharacters(text: string, decimalSeparator: string): Character[] {
  const chars = Array.from(text)
  const firstDigit = chars.findIndex((char) => /\d/.test(char))
  const lastDigit = chars.length - 1 - [...chars].reverse().findIndex((char) => /\d/.test(char))
  const separatorIndex = chars.lastIndexOf(decimalSeparator)
  const decimalIndex =
    separatorIndex >= firstDigit && separatorIndex <= lastDigit + 1 && separatorIndex !== -1
      ? separatorIndex
      : lastDigit + 1

  return chars.map((char, index) => {
    const isDigit = /\d/.test(char)
    if (firstDigit === -1 || index < firstDigit) {
      return { char, isDigit, key: `lead-${index}-${char}` }
    }
    if (index > lastDigit && index !== decimalIndex) {
      return { char, isDigit, key: `trail-${chars.length - index}-${char}` }
    }
    const place =
      index < decimalIndex ? `w${decimalIndex - index}` : index === decimalIndex ? "dot" : `f${index - decimalIndex}`
    return { char, isDigit, key: isDigit ? `${place}-d` : `${place}-${char}` }
  })
}
