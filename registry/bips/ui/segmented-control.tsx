"use client"

import * as React from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"
import { HIGHLIGHT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface SegmentedOption<Value extends string = string> {
  value: Value
  /** Text on the segment, such as "Buy". */
  label: React.ReactNode
  /** Tints the segment while it is chosen: "positive" for buying or going long, "negative" for selling or short. */
  tone?: "positive" | "negative"
  disabled?: boolean
}

export interface SegmentedControlProps<Value extends string = string> extends Omit<
  React.ComponentProps<"div">,
  "children" | "role" | "onChange" | "defaultValue"
> {
  /** Two to five options, each with a short label. */
  options: readonly SegmentedOption<Value>[]
  /** The chosen option. */
  value: Value
  onValueChange: (value: Value) => void
  /** Default "md". "sm" sits in a header or above a chart. */
  size?: "sm" | "md"
  /** Stops the choice, for example while an order is being placed. */
  disabled?: boolean
  /** Submits the choice with a form under this name. */
  name?: string
  /** What is being chosen, for screen readers: "Side", "Order type". */
  "aria-label"?: string
}

// On its own tint a colour loses contrast, so the text leans towards the theme's ink.
const TONES = {
  positive: { fill: "bg-positive/15", text: "text-[color-mix(in_oklab,var(--positive),var(--foreground)_25%)]" },
  negative: { fill: "bg-negative/15", text: "text-[color-mix(in_oklab,var(--negative),var(--foreground)_25%)]" },
}

/**
 * A choice between a few things that takes effect at once: buy or sell, market or limit. The
 * highlight slides to the chosen one, and jumps there when it was chosen with the arrow keys.
 */
export function SegmentedControl<Value extends string>({
  options,
  value,
  onValueChange,
  size = "md",
  disabled = false,
  name,
  className,
  ...props
}: SegmentedControlProps<Value>) {
  const id = React.useId()
  const reduceMotion = usePrefersReducedMotion()
  const [keyboard, setKeyboard] = React.useState(false)
  const animated = !keyboard && !reduceMotion

  return (
    <div
      {...props}
      role="radiogroup"
      aria-disabled={disabled || undefined}
      // Segments share the width evenly. With large text they go onto a second row before a word breaks.
      className={cn("relative flex flex-wrap rounded-3xl bg-muted p-1", className)}
    >
      {options.map((option) => {
        const checked = option.value === value
        const off = disabled || option.disabled
        return (
          <label
            key={option.value}
            onPointerDown={() => setKeyboard(false)}
            className={cn(
              // The before: box makes a 44px target for a finger.
              "group/segment relative flex min-w-min flex-1 basis-0 touch-manipulation items-center justify-center rounded-[1.25rem] px-2.5 py-1 text-center leading-tight font-medium select-none before:absolute before:inset-x-0 before:-inset-y-1.5",
              "transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
              size === "sm" ? "min-h-8 text-[0.8125rem]" : "min-h-10 text-sm",
              off ? "opacity-50" : "cursor-pointer active:scale-[0.97]"
            )}
          >
            <input
              type="radio"
              name={name ?? id}
              value={option.value}
              checked={checked}
              disabled={off}
              onKeyDown={() => setKeyboard(true)}
              onChange={() => onValueChange(option.value)}
              className="sr-only"
            />
            {checked && (
              <motion.span
                layoutId={`${id}-highlight`}
                layoutDependency={value}
                aria-hidden
                className="absolute inset-0 overflow-hidden rounded-[1.25rem] bg-card shadow-xs ring-1 ring-border dark:bg-foreground/10"
                transition={animated ? HIGHLIGHT : { duration: 0 }}
              >
                {option.tone && <span className={cn("absolute inset-0", TONES[option.tone].fill)} />}
              </motion.span>
            )}
            <span
              className={cn(
                "relative",
                // The label changes colour with the highlight: at once from the keyboard, as the highlight does.
                animated && "transition-colors duration-200",
                !checked
                  ? cn("text-muted-foreground", !off && "group-hover/segment:text-foreground")
                  : option.tone
                    ? TONES[option.tone].text
                    : "text-foreground"
              )}
            >
              {option.label}
            </span>
          </label>
        )
      })}
    </div>
  )
}
