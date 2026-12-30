"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { DRAW_INLINE, SPIN_DURATION, iconSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface ChatActivityProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** What is being done, then what was done: "Checking your balance", "Checked your balance". */
  children: React.ReactNode
  /** "stopped" is the person's own doing, so it doesn't look like something broke. Default "running". */
  state?: "running" | "done" | "failed" | "stopped"
  /** Adds a button to try again, once it failed or was stopped. */
  onRetry?: () => void
  /** Default "Try again". */
  retryLabel?: string
}

/** One quiet line for what the assistant does on its own, such as looking something up, and what came of it. */
export function ChatActivity({
  children,
  state = "running",
  onRetry,
  retryLabel = "Try again",
  className,
  ...props
}: ChatActivityProps) {
  const reduceMotion = usePrefersReducedMotion()
  const failed = state === "failed"
  const over = failed || state === "stopped"
  return (
    <div
      {...props}
      data-state={state}
      data-announce={over && typeof children === "string" ? children : undefined}
      className={cn(
        "relative flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm leading-5",
        "transition-opacity duration-200 group-data-[live]/chat:starting:opacity-0",
        failed ? "text-foreground" : "text-muted-foreground",
        className
      )}
    >
      <span className="flex min-w-0 items-start gap-2">
        <span aria-hidden className="relative mt-0.5 grid size-4 shrink-0 place-items-center">
          <AnimatePresence initial={false}>
            <motion.svg
              key={state}
              {...iconSwap(reduceMotion)}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={cn("absolute size-4", state === "done" && "text-positive", failed && "text-negative")}
            >
              {state === "running" && (
                <g
                  className={cn("origin-center", reduceMotion ? "animate-pulse" : "animate-spin")}
                  style={reduceMotion ? undefined : { animationDuration: SPIN_DURATION }}
                >
                  <circle cx="12" cy="12" r="9" strokeOpacity="0.25" />
                  <path d="M21 12a9 9 0 0 0-9-9" />
                </g>
              )}
              {state === "done" && (
                <motion.path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  initial={reduceMotion ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={DRAW_INLINE}
                />
              )}
              {failed && <path d="M12 6v7.5M12 18v.01" />}
              {state === "stopped" && <rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor" />}
            </motion.svg>
          </AnimatePresence>
        </span>
        <bdi className="min-w-0 text-pretty [overflow-wrap:anywhere]">{children}</bdi>
      </span>
      {over && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={cn(
            "relative ms-6 inline-flex min-h-8 cursor-pointer touch-manipulation items-center rounded-4xl bg-muted px-3 py-1 text-start text-[0.8125rem] font-medium text-foreground select-none before:absolute before:-inset-1.5 hover:bg-muted-foreground/20",
            "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          )}
        >
          {retryLabel}
        </button>
      )}
    </div>
  )
}
