"use client"

import * as React from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"
import { HIGHLIGHT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

/**
 * Small tab strip with a sliding highlight, shared by previews and command blocks. One Tab
 * stop; the arrow keys, Home and End move between tabs, and then the highlight jumps.
 */
export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onValueChange,
  label,
  size = "md",
  id,
}: {
  tabs: readonly T[]
  value: T
  onValueChange: (value: T) => void
  label: string
  size?: "sm" | "md"
  /** Prefix for the tab ids, so panels can point back with `${id}-tab-${tab}` and be `${id}-panel-${tab}`. */
  id?: string
}) {
  const group = React.useId()
  const reduceMotion = usePrefersReducedMotion()
  const [keyboard, setKeyboard] = React.useState(false)
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const moves: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }
    if (!(event.key in moves)) return
    event.preventDefault()
    const next = (moves[event.key] + tabs.length) % tabs.length
    setKeyboard(true)
    onValueChange(tabs[next])
    buttons.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label={label} className="inline-flex items-center gap-0.5 rounded-xl bg-muted p-0.5">
      {tabs.map((tab, index) => {
        const active = tab === value
        return (
          <button
            key={tab}
            ref={(node) => {
              buttons.current[index] = node
            }}
            type="button"
            role="tab"
            id={id ? `${id}-tab-${tab}` : undefined}
            aria-controls={id ? `${id}-panel-${tab}` : undefined}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onPointerDown={() => setKeyboard(false)}
            onKeyDown={(event) => onKeyDown(event, index)}
            onClick={(event) => {
              setKeyboard(event.detail === 0)
              onValueChange(tab)
            }}
            className={cn(
              "relative rounded-[10px] font-medium select-none",
              "transition-[color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3.5 text-sm",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {active && (
              <motion.span
                layoutId={`${group}-tab`}
                className="absolute inset-0 rounded-[10px] bg-card shadow-xs ring-1 ring-border"
                transition={reduceMotion || keyboard ? { duration: 0 } : HIGHLIGHT}
              />
            )}
            <span className="relative">{tab}</span>
          </button>
        )
      })}
    </div>
  )
}
