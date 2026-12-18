"use client"

import * as React from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"
import { formatFiat } from "@/registry/bips/lib/crypto-format"
import { HIGHLIGHT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"

export interface GasOption {
  /** Stable identifier, such as "fast". */
  id: string
  /** Name shown on the option, such as "Fast". */
  label: string
  /** Fee in USD for this speed. */
  feeUsd: number
  /** Gas price in gwei. */
  gwei: number
  /** Rough wait, such as "~12 sec". */
  eta: string
}

export interface GasSelectorProps {
  options: GasOption[]
  /** The id of the selected option. */
  value: string
  onValueChange: (id: string) => void
  /** Label for screen readers. Default "Network fee". */
  "aria-label"?: string
  className?: string
}

/**
 * Picks a network fee speed. The highlight slides between options with a spring
 * when clicked, and moves instantly when you use the arrow keys.
 */
export function GasSelector({
  options,
  value,
  onValueChange,
  "aria-label": ariaLabel = "Network fee",
  className,
}: GasSelectorProps) {
  const [keyboard, setKeyboard] = React.useState(false)
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([])
  const reduceMotion = usePrefersReducedMotion()
  const layoutGroup = React.useId()
  const selectedIndex = Math.max(
    options.findIndex((option) => option.id === value),
    0
  )

  function onKeyDown(event: React.KeyboardEvent) {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0
    if (!step) return
    event.preventDefault()
    const next = (selectedIndex + step + options.length) % options.length
    setKeyboard(true)
    onValueChange(options[next].id)
    buttons.current[next]?.focus()
  }

  // Four or more speeds don't fit a phone in one row: they go two by two until the container reaches 22rem.
  const wrap = options.length > 3
  const columns = `repeat(${options.length}, minmax(0, 1fr))`

  return (
    <div className={cn("@container w-full", className)}>
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        className={cn("grid gap-1 rounded-2xl bg-muted p-1", wrap && "grid-cols-2 @min-[22rem]:grid-cols-(--columns)")}
        style={wrap ? ({ "--columns": columns } as React.CSSProperties) : { gridTemplateColumns: columns }}
      >
        {options.map((option, index) => {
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
              tabIndex={selected ? 0 : -1}
              onKeyDown={onKeyDown}
              onPointerDown={() => setKeyboard(false)}
              onClick={() => onValueChange(option.id)}
              className={cn(
                "relative flex flex-col items-start gap-0.5 rounded-xl px-3 py-2.5 text-left outline-none",
                "transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50"
              )}
            >
              {selected && (
                <motion.span
                  layoutId={`${layoutGroup}-highlight`}
                  layoutDependency={value}
                  aria-hidden
                  className="absolute inset-0 rounded-xl border bg-card shadow-sm"
                  transition={keyboard || reduceMotion ? { duration: 0 } : HIGHLIGHT}
                />
              )}
              <span
                className={cn(
                  "relative text-xs font-medium transition-colors duration-200",
                  selected ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {option.label}
              </span>
              <span className="relative text-base font-semibold text-foreground">
                <RollingNumber value={option.feeUsd} format={(fee) => formatFiat(Number(fee))} />
              </span>
              {/* Each part brings its own "·"; the parent clips the one that starts a line, so a wrap never leaves a dot hanging. */}
              <span className="relative overflow-hidden text-[11px] text-muted-foreground tabular-nums">
                <span className="-ml-2.5 flex flex-wrap">
                  <span className={META_PART}>{option.eta}</span>
                  <span className={META_PART}>
                    <RollingNumber value={option.gwei} format={(gwei) => formatGwei(Number(gwei))} />
                  </span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const META_PART =
  "inline-flex whitespace-nowrap before:inline-block before:w-2.5 before:text-center before:content-['·']"

/** Gas prices span six orders of magnitude: 0.0031 gwei on a rollup, 1,285 gwei on mainnet during a mint. */
function formatGwei(gwei: number) {
  const digits =
    gwei >= 100
      ? { maximumFractionDigits: 0 }
      : gwei >= 1
        ? { maximumFractionDigits: 1 }
        : { maximumSignificantDigits: 2 }
  return `${new Intl.NumberFormat("en-US", digits).format(gwei)} gwei`
}
