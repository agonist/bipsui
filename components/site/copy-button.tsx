"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { iconSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export function CopyButton({
  value,
  className,
  label = "Copy",
}: {
  value: string
  className?: string
  label?: string
}) {
  const [copied, setCopied] = React.useState(false)
  const timeout = React.useRef<number | undefined>(undefined)
  const reduceMotion = usePrefersReducedMotion()

  React.useEffect(() => () => window.clearTimeout(timeout.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      return
    }
    setCopied(true)
    window.clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        className={cn(
          "grid size-8 place-items-center rounded-lg text-muted-foreground transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent hover:text-foreground active:scale-[0.97]",
          className
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.svg
            key={copied ? "check" : "copy"}
            className={cn("size-4", copied && "text-positive")}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            {...iconSwap(reduceMotion)}
          >
            {copied ? (
              <path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth="2.5" />
            ) : (
              <>
                <rect x="9" y="9" width="12" height="12" rx="3" />
                <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
              </>
            )}
          </motion.svg>
        </AnimatePresence>
      </button>
      {/* Outside the button: a focused button's new name isn't reliably read out. */}
      <span role="status" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </>
  )
}
