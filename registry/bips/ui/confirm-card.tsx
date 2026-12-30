"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { DRAW_INLINE, SPIN_DURATION, labelSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface ConfirmDetail {
  /** "From", "Arrives". */
  label: string
  value: React.ReactNode
}

/**
 * Where it stands. "unknown": it may or may not have happened. "replaced": the person went on to something
 * else instead of answering.
 */
export type ConfirmState = "waiting" | "running" | "done" | "failed" | "unknown" | "declined" | "replaced"

export interface ConfirmCardProps extends Omit<React.ComponentProps<"section">, "children"> {
  /** What yes would do, as a question, with the exact amount in it: "Send €20.00 to Theo?" */
  question: string
  /** Who or what it is about, in front of the question: a face, a token, a card. */
  icon?: React.ReactNode
  /** What else the person should know before they answer, one line each. */
  details?: readonly ConfirmDetail[]
  /** Something out of the ordinary, such as a first payment to someone. */
  warning?: React.ReactNode
  /** Anything more to show, between the question and the details. */
  children?: React.ReactNode
  /** Default "waiting". */
  state?: ConfirmState
  /** Called when the person says yes. It is called once: the button waits for `state` to move on. */
  onYes?: () => void
  /** Called when the person says no. */
  onNo?: () => void
  /** Default "Yes". Naming what it does is better still: "Yes, send". */
  yesLabel?: string
  /** Default "No". */
  noLabel?: string
  /** On the button while it runs. Default "On it". */
  runningLabel?: string
  /** What came of it, once it is over: "Sent just now", or why it didn't happen. Each state has a sentence by default. */
  outcome?: React.ReactNode
  /** Beside the outcome once it is done, such as a link to the receipt. */
  action?: React.ReactNode
  /** "danger" when yes can't be undone, such as closing an account. Default "default". */
  tone?: "default" | "danger"
}

const OUTCOMES = {
  done: "Done",
  failed: "That didn't go through. Nothing was done.",
  unknown: "It may have gone through. Check your activity first.",
  declined: "You said no. Nothing was done.",
  replaced: "You asked for something else. Nothing was done.",
} as const

/**
 * What an assistant is about to do, for the person to say yes or no to, as a bank app asks. Only its own
 * two buttons answer. From the question to the outcome it keeps its size.
 */
export function ConfirmCard({
  question,
  icon,
  details = [],
  warning,
  children,
  state = "waiting",
  onYes,
  onNo,
  yesLabel = "Yes",
  noLabel = "No",
  runningLabel = "On it",
  outcome,
  action,
  tone = "default",
  className,
  ...props
}: ConfirmCardProps) {
  const id = React.useId()
  const reduceMotion = usePrefersReducedMotion()
  const over = state !== "waiting" && state !== "running"
  const answer = over ? (outcome ?? OUTCOMES[state]) : undefined
  const undone = state === "failed" || state === "declined" || state === "replaced"

  // A second press can land before the first one has changed anything.
  const answered = React.useRef(false)
  React.useEffect(() => {
    if (state === "waiting") answered.current = false
  }, [state])
  // An answer from the keyboard changes the label at once.
  const [instant, setInstant] = React.useState(false)
  const say = (reply?: () => void) => (event: React.MouseEvent) => {
    if (state !== "waiting" || answered.current) return
    answered.current = reply !== undefined
    setInstant(event.detail === 0)
    reply?.()
  }
  const swap = labelSwap(reduceMotion)

  // The button that had the focus is on its way out: what came of it takes over.
  const ending = React.useRef<HTMLDivElement>(null)
  const focused = React.useRef(false)
  React.useLayoutEffect(() => {
    if (!over || !focused.current) return
    focused.current = false
    ending.current?.focus({ preventScroll: true })
  }, [over])

  return (
    <section
      aria-labelledby={`${id}-question`}
      {...props}
      data-state={state}
      data-announce={over ? (typeof answer === "string" ? answer : OUTCOMES[state]) : question}
      className={cn(
        "relative w-full max-w-sm rounded-3xl border bg-card p-4 text-card-foreground shadow-sm",
        "transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
        "group-data-[live]/chat:starting:opacity-0 motion-safe:group-data-[live]/chat:starting:translate-y-1.5",
        className
      )}
    >
      {/* It steps back when nothing was done, and stays as easy to read as anything else in grey. */}
      <div className={cn("transition-colors duration-200", undone && "text-muted-foreground")}>
        {/* With large text the question goes under the icon, instead of into a sliver beside it. */}
        <div className="flex flex-wrap items-center gap-3">
          {icon && (
            <span aria-hidden className={cn("shrink-0 transition-opacity duration-200", undone && "opacity-60")}>
              {icon}
            </span>
          )}
          <h3
            id={`${id}-question`}
            className="min-w-0 flex-1 basis-36 text-[1.0625rem] leading-6 font-semibold tracking-tight text-balance [overflow-wrap:anywhere]"
          >
            <bdi>{question}</bdi>
          </h3>
        </div>
        {children && <div className="mt-4">{children}</div>}
        {details.length > 0 && (
          <dl className="mt-4 space-y-2 text-sm leading-5">
            {details.map(({ label, value }) => (
              <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4">
                <dt className="min-w-0 [overflow-wrap:anywhere] text-muted-foreground">{label}</dt>
                <dd className="ms-auto min-w-0 text-end [overflow-wrap:anywhere] tabular-nums">
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        )}
        {warning && (
          <p className="mt-4 flex flex-wrap gap-x-2 gap-y-1 rounded-2xl bg-warning/15 px-3 py-2.5 text-[0.8125rem] leading-[1.125rem]">
            <svg {...ICON} className="mt-px size-4 shrink-0 text-warning">
              <path d="M12 4.5l8.5 15h-17l8.5-15zM12 10.5v4M12 17v.01" />
            </svg>
            <span className="min-w-0 flex-1 basis-36 text-pretty [overflow-wrap:anywhere]">{warning}</span>
          </p>
        )}
      </div>

      {/* What came of it takes the buttons' place. They stay, unseen, so the card keeps its size. */}
      <div className="mt-5 grid min-h-12 grid-cols-[minmax(0,1fr)]">
        <div
          inert={over}
          onFocus={() => {
            focused.current = true
          }}
          onBlur={() => {
            focused.current = false
          }}
          className={cn(
            // Side by side, or one under the other when the words need it.
            "col-start-1 row-start-1 grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-2",
            // A second press on what was here before the card isn't an answer: for a moment, it goes nowhere.
            "[transition:opacity_120ms_cubic-bezier(0.23,1,0.32,1),visibility_120ms,pointer-events_0s_400ms_allow-discrete]",
            "group-data-[live]/chat:starting:pointer-events-none",
            over && "invisible opacity-0"
          )}
        >
          <button
            type="button"
            aria-describedby={`${id}-question`}
            aria-disabled={state === "running" || undefined}
            onClick={say(onNo)}
            className={cn(BUTTON, "bg-muted hover:bg-muted-foreground/20 aria-disabled:opacity-50")}
          >
            {noLabel}
          </button>
          <button
            type="button"
            // One name for screen readers, even while the old and the new label crossfade.
            aria-label={state === "waiting" ? yesLabel : runningLabel}
            aria-describedby={`${id}-question`}
            aria-disabled={state === "running" || undefined}
            onClick={say(onYes)}
            className={cn(
              BUTTON,
              "relative overflow-hidden",
              tone === "danger"
                ? "bg-negative text-background hover:bg-negative/90"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
          >
            <AnimatePresence initial={false} mode="popLayout" custom={instant}>
              <motion.span
                key={state === "waiting" ? "yes" : "running"}
                initial={instant ? false : swap.initial}
                animate={swap.animate}
                exit="exit"
                variants={{ exit: (now: boolean) => (now ? { opacity: 0, transition: { duration: 0 } } : swap.exit) }}
                transition={swap.transition}
                className="col-start-1 row-start-1 flex max-w-full items-center justify-center gap-2"
              >
                {state !== "waiting" && <Spinner reduceMotion={reduceMotion} />}
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {state === "waiting" ? yesLabel : runningLabel}
                </span>
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
        <AnimatePresence initial={false}>
          {over && (
            <motion.div
              key="over"
              ref={ending}
              tabIndex={-1}
              {...swap}
              className="col-start-1 row-start-1 flex flex-wrap items-center gap-2.5 text-sm leading-5 outline-none"
            >
              <OutcomeIcon state={state} reduceMotion={reduceMotion} />
              <span
                className={cn(
                  "min-w-0 flex-1 basis-36 text-pretty [overflow-wrap:anywhere]",
                  state === "done" && "font-medium"
                )}
              >
                <bdi>{answer}</bdi>
              </span>
              {state === "done" && action && <span className="shrink-0">{action}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}

const BUTTON = cn(
  "grid min-h-12 cursor-pointer touch-manipulation grid-cols-[minmax(0,1fr)] place-items-center rounded-2xl px-3 py-2 text-center text-[0.9375rem] leading-5 font-semibold [overflow-wrap:anywhere] select-none aria-disabled:cursor-default",
  "transition-[scale,background-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none"
)

const ICON = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.25,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const

function OutcomeIcon({ state, reduceMotion }: { state: keyof typeof OUTCOMES; reduceMotion: boolean }) {
  const look = {
    done: "bg-positive/15 text-positive",
    failed: "bg-negative/15 text-negative",
    unknown: "bg-warning/20 text-foreground",
    declined: "bg-muted text-muted-foreground",
    replaced: "bg-muted text-muted-foreground",
  }[state]
  return (
    <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-full", look)}>
      <svg {...ICON} strokeWidth={3} className="size-3.5">
        {state === "done" ? (
          <motion.path
            d="M5 12.5l4.5 4.5L19 7.5"
            initial={reduceMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={DRAW_INLINE}
          />
        ) : state === "unknown" ? (
          <path d="M12 5v9M12 19v.01" />
        ) : (
          <path d="M7 7l10 10M17 7L7 17" />
        )}
      </svg>
    </span>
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
