"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { DRAW, FADE, iconSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface TransferStep {
  /** Stable id, such as "converted". */
  id: string
  /** What happens in this step: "You sent €500.00". */
  title: React.ReactNode
  /** More about it, shown from the start so that nothing moves as steps complete: "At 1 EUR = 0.8391 GBP". */
  description?: React.ReactNode
  /** When it happened, or when it is expected: a Date, an ISO string, a timestamp, or words such as "Tomorrow". */
  time?: Date | string | number
}

export interface TransferProblem {
  /** What is wrong and what to do, in one or two sentences. */
  message: React.ReactNode
  /** "warning" for a delay or something the person must do, "error" when the transfer stopped. Default "warning". */
  tone?: "warning" | "error"
  /** A button or a link that solves it. */
  action?: React.ReactNode
}

export interface TransferTrackerProps extends Omit<React.ComponentProps<"ol">, "children"> {
  /** The steps, first to last. */
  steps: readonly TransferStep[]
  /** How many steps are done. The next one is in progress; `steps.length` means the money is there. */
  done: number
  /** Something that holds the current step up. */
  problem?: TransferProblem
  /** BCP 47 locale for the times. Default "en-US". */
  locale?: string
  /** IANA time zone for the times, such as "Europe/Paris". Default: the viewer's own. */
  timeZone?: string
}

type State = "done" | "current" | "warning" | "error" | "next"

/**
 * Where a transfer is, step by step, with the time each one happened. When a step completes, its check
 * draws and the line runs on to the next. A problem shows on the step it holds up, with what to do.
 */
export function TransferTracker({
  steps,
  done,
  problem,
  locale = "en-US",
  timeZone,
  "aria-label": ariaLabel = "Transfer progress",
  className,
  ...props
}: TransferTrackerProps) {
  const reduceMotion = usePrefersReducedMotion()
  const hydrated = useHydrated()
  const current = Math.min(Math.max(done, 0), steps.length)
  const step = steps[current]
  // Times come in one by one. Their room is kept, or a title could wrap when its own arrives.
  const timed = steps.some((item) => item.time !== undefined)

  // Said when a step completes or a problem comes up, not on mount: the list already reads it.
  const status = problem && step ? "problem" : step ? "current" : "arrived"
  const [said, setSaid] = React.useState({ current, status, changed: false })
  if (said.current !== current || said.status !== status) setSaid({ current, status, changed: true })

  return (
    <>
      <ol {...props} aria-label={ariaLabel} className={cn("relative w-full", className)}>
        {steps.map((item, index) => {
          const state: State =
            index < current ? "done" : index > current ? "next" : problem ? (problem.tone ?? "warning") : "current"
          const last = index === steps.length - 1
          const held = problem && index === current
          const time = item.time === undefined ? undefined : formatTime(item.time, locale, timeZone)
          return (
            <li
              key={item.id}
              aria-current={index === current ? "step" : undefined}
              data-state={state}
              className="relative flex gap-3 pb-5 last:pb-0"
            >
              {!last && (
                // From this mark to the next one. It fills once this step is done, after its check.
                <span
                  aria-hidden
                  className="absolute start-[11px] top-[26px] bottom-[2px] w-[2px] overflow-hidden rounded-full bg-border"
                >
                  <motion.span
                    className="absolute inset-0 origin-top bg-positive"
                    initial={false}
                    animate={{ scaleY: state === "done" ? 1 : 0 }}
                    transition={reduceMotion ? { duration: 0 } : { ...DRAW, delay: state === "done" ? 0.2 : 0 }}
                  />
                </span>
              )}
              <Mark state={state} reduceMotion={reduceMotion} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm leading-6">
                  <span
                    className={cn(
                      "min-w-0 flex-1 basis-32 font-medium text-pretty [overflow-wrap:break-word] transition-colors duration-200",
                      state === "next" && "text-muted-foreground"
                    )}
                  >
                    {item.title}
                    <span className="sr-only">{STATE_WORDS[state]}</span>
                  </span>
                  {timed && (
                    <span className="ms-auto min-w-[7rem] text-end text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
                      {time && (
                        <time
                          dateTime={time.dateTime}
                          // Before the viewer's zone is known the hour can be wrong, so it keeps its place unseen.
                          className={cn(time.dateTime && !hydrated && timeZone === undefined && "invisible")}
                        >
                          {time.text}
                        </time>
                      )}
                    </span>
                  )}
                </div>
                {item.description && !held && (
                  <p className="text-[0.8125rem] leading-5 text-pretty [overflow-wrap:break-word] text-muted-foreground">
                    {item.description}
                  </p>
                )}
                {held && (
                  <motion.div
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={FADE}
                    className="mt-1 text-[0.8125rem] leading-5"
                  >
                    <div
                      className={cn(
                        "text-pretty [overflow-wrap:break-word]",
                        state === "error" ? "text-negative" : "text-foreground"
                      )}
                    >
                      {problem.message}
                    </div>
                    {problem.action && <div className="mt-2.5">{problem.action}</div>}
                  </motion.div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {/* Fixed, or it would add to the height of what scrolls around it. */}
      <span role="status" className="sr-only fixed">
        {said.changed && (step ? <>{problem ? problem.message : step.title}</> : <>{steps.at(-1)?.title}, done</>)}
      </span>
    </>
  )
}

const STATE_WORDS: Record<State, string> = {
  done: ", done",
  current: ", in progress",
  warning: ", on hold",
  error: ", stopped",
  next: ", still to come",
}

const MARK: Record<State, string> = {
  done: "bg-positive text-background",
  current: "border-2 border-foreground/20",
  warning: "bg-warning/20 text-[color-mix(in_oklch,var(--color-warning)_65%,var(--color-foreground))]",
  error: "bg-negative/15 text-negative",
  next: "border-2 border-border",
}

// In pixels, like the line between the marks: with larger text, the room goes to the words.
function Mark({ state, reduceMotion }: { state: State; reduceMotion: boolean }) {
  return (
    <span aria-hidden className="relative grid size-[24px] shrink-0 place-items-center">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={state}
          className={cn("absolute inset-0 grid place-items-center rounded-full", MARK[state])}
          {...iconSwap(reduceMotion)}
        >
          {state === "done" && <DrawnPath d="M7 12.4l3.4 3.4L17 9" reduceMotion={reduceMotion} />}
          {state === "current" && (
            <span className="relative grid place-items-center">
              <span className="absolute size-[8px] rounded-full bg-foreground opacity-60 motion-safe:animate-ping motion-safe:[animation-duration:1.8s]" />
              <span className="size-[8px] rounded-full bg-foreground" />
            </span>
          )}
          {state === "warning" && <DrawnPath d="M12 7v5.5M12 16.6v.01" reduceMotion />}
          {state === "error" && <DrawnPath d="M8.5 8.5l7 7M15.5 8.5l-7 7" reduceMotion={reduceMotion} />}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function DrawnPath({ d, reduceMotion }: { d: string; reduceMotion: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[24px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <motion.path
        d={d}
        initial={reduceMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={DRAW}
      />
    </svg>
  )
}

/** "Dec 14, 10:24 AM" for a moment, "Dec 14" for a day without a time, and words as they are. */
function formatTime(
  value: Date | string | number,
  locale: string,
  timeZone: string | undefined
): { text: string; dateTime?: string } | undefined {
  // Words such as "Tomorrow": only what starts like an ISO date is read as one.
  if (typeof value === "string" && !/^\d{4}-\d{2}-\d{2}/.test(value.trim())) {
    return value.trim() ? { text: value } : undefined
  }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return undefined
  // A day without a time is midnight UTC to JavaScript: read there, it is the same day everywhere.
  const wholeDay = typeof value === "string" && value.trim().length === 10
  return {
    text: new Intl.DateTimeFormat(
      locale,
      wholeDay
        ? { day: "numeric", month: "short", timeZone: "UTC" }
        : { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone }
    ).format(date),
    dateTime: wholeDay ? value.trim() : date.toISOString(),
  }
}

const noSubscribe = () => () => {}

function useHydrated() {
  return React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false
  )
}
