"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { compareAmounts, isZeroAmount } from "@/registry/bips/lib/crypto-format"
import { DRAW_INLINE, SPIN_DURATION, labelSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

/** Passed to `onApprove` and `onAction`. */
export interface ApproveStep {
  /** Call it once the wallet has sent the transaction: the button moves from "Confirm in your wallet" to waiting for the chain. */
  submitted: () => void
}

export interface ApproveButtonProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The token that needs approving. Its address, when there is one, tells apart two tokens with the same symbol. */
  token: { symbol: string; address?: string }
  /** The amount the action spends, as a decimal string. */
  amount: string
  /** What the app may already spend, as a decimal string. Undefined while it is being read. */
  allowance: string | undefined
  /** Sends the approval and resolves once it is confirmed. Throw to show that it failed. */
  onApprove: (step: ApproveStep) => Promise<void>
  /** Runs the action and resolves once it is confirmed. Throw to show that it failed. */
  onAction: (step: ApproveStep) => Promise<void>
  /** The action, such as "Supply". */
  actionLabel: string
  /** Shown while the action confirms. Default: "Confirming supply" for "Supply". */
  pendingLabel?: string
  /** Shown for a moment once the action is done, such as "Supplied". */
  doneLabel?: string
  /** Stops the button, for example while the amount is empty or too high. */
  disabled?: boolean
  /** Shown while disabled, such as "Enter an amount". */
  disabledLabel?: string
}

/** An approval this button got confirmed. */
interface Approval {
  token: string
  amount: string
  /** The allowance the app had read by then. */
  allowance: string | undefined
}

type Phase = "idle" | "approve-wallet" | "approve-chain" | "action-wallet" | "action-chain" | "done"

/**
 * One button for the two-step flow most token actions need: approve the token,
 * then run the action. A step track shows where you are, and each step says
 * whether it is waiting on your wallet or on the chain.
 */
export function ApproveButton({
  token,
  amount,
  allowance,
  onApprove,
  onAction,
  actionLabel,
  pendingLabel = `Confirming ${actionLabel.toLowerCase()}`,
  doneLabel = "Done",
  disabled = false,
  disabledLabel,
  className,
  ...props
}: ApproveButtonProps) {
  const reduceMotion = usePrefersReducedMotion()
  const [phase, setPhase] = React.useState<Phase>("idle")
  const tokenId = token.address?.toLowerCase() ?? token.symbol
  // What this button approved, so step 2 opens before the app has read the new allowance back.
  const [approval, setApproval] = React.useState<Approval | null>(null)
  // The amount whose approval just confirmed. The track animates only for that moment: typing
  // a new amount, or the reset after the action, moves it at once.
  const [confirmedFor, setConfirmedFor] = React.useState<string | null>(null)
  const [failure, setFailure] = React.useState<{ step: "approve" | "action"; token: string } | null>(null)
  const allowanceNow = React.useRef(allowance)
  React.useEffect(() => {
    allowanceNow.current = allowance
  })
  const resetTimer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  const hasAmount = amount !== "" && !isZeroAmount(amount)
  // The approval holds for its own token, and until the app reads a new allowance: a cap lowered in
  // the wallet makes that one smaller than what was asked for, and it is the one the chain goes by.
  const reread =
    allowance !== undefined && approval?.allowance !== undefined && compareAmounts(allowance, approval.allowance) !== 0
  const approvedFor = approval && approval.token === tokenId && !reread ? approval.amount : null
  const failed = failure?.token === tokenId ? failure.step : null
  const covered = (value: string) =>
    (allowance !== undefined && compareAmounts(value, allowance) <= 0) ||
    (approvedFor !== null && compareAmounts(value, approvedFor) <= 0)
  const needsApproval = hasAmount && allowance !== undefined && !covered(amount)
  const checking = hasAmount && allowance === undefined && approvedFor === null
  // Step 1 is done once this button approved enough for the amount now in the field.
  const ownApproval = approval !== null && approval.token === tokenId
  const approved = ownApproval && !needsApproval
  // The track shows whenever approving is part of this flow: before typing too, when nothing is approved yet.
  const showSteps = ownApproval || needsApproval || (!hasAmount && allowance !== undefined && isZeroAmount(allowance))
  const busy = phase !== "idle"
  const filling = confirmedFor !== null && confirmedFor === amount && !reduceMotion

  async function run() {
    if (busy || disabled || checking || !hasAmount) return
    window.clearTimeout(resetTimer.current)
    setFailure(null)
    const approving = needsApproval
    const amountNow = amount
    setPhase(approving ? "approve-wallet" : "action-wallet")
    try {
      await (approving ? onApprove : onAction)({
        submitted: () => setPhase(approving ? "approve-chain" : "action-chain"),
      })
    } catch {
      setFailure({ step: approving ? "approve" : "action", token: tokenId })
      setPhase("idle")
      return
    }
    if (approving) {
      setApproval({ token: tokenId, amount: amountNow, allowance: allowanceNow.current })
      setConfirmedFor(amountNow)
      setPhase("idle")
      return
    }
    setPhase("done")
    resetTimer.current = window.setTimeout(() => {
      setPhase("idle")
      setApproval(null)
      setConfirmedFor(null)
    }, 1800)
  }

  const label =
    phase === "approve-wallet" || phase === "action-wallet"
      ? "Confirm in your wallet"
      : phase === "approve-chain"
        ? `Approving ${token.symbol}`
        : phase === "action-chain"
          ? pendingLabel
          : phase === "done"
            ? doneLabel
            : disabled
              ? (disabledLabel ?? actionLabel)
              : checking
                ? "Checking approval"
                : needsApproval
                  ? `Approve ${token.symbol}`
                  : actionLabel

  const enabled = !busy && !disabled && !checking && hasAmount
  const message =
    failed === "approve"
      ? "The approval didn't go through."
      : failed === "action"
        ? `${actionLabel} didn't go through.`
        : ""
  // Labels change on each step of the flow; between steps the button keeps its text in place.
  const labelKey = phase === "idle" ? "idle" : phase

  return (
    <div {...props} className={cn("relative w-full", className)}>
      {showSteps && (
        <ol className="mb-3 flex items-center gap-2 px-1 text-xs font-medium">
          <Step number={1} done={approved} current={!approved} animated={filling} reduceMotion={reduceMotion}>
            Approve {token.symbol}
          </Step>
          {/* The line between the steps fills in once the approval confirms: the flow moving on, shown once. */}
          <li aria-hidden className="relative h-px min-w-4 flex-1 overflow-hidden rounded-4xl bg-border">
            <span
              className={cn(
                "absolute inset-0 origin-left bg-positive",
                // BAR from motion-presets, typed out: Tailwind only sees whole class names.
                filling && "transition-transform duration-300 ease-[cubic-bezier(0.77,0,0.175,1)]",
                approved ? "scale-x-100" : "scale-x-0"
              )}
            />
          </li>
          {/* Step 2 lights up as the line reaches it, not before. */}
          <Step
            number={2}
            done={phase === "done"}
            current={approved && phase !== "done"}
            animated={filling || (phase === "done" && !reduceMotion)}
            delayed={filling && phase !== "done"}
            reduceMotion={reduceMotion}
          >
            {actionLabel}
          </Step>
        </ol>
      )}
      <button
        type="button"
        disabled={!enabled && !busy}
        aria-disabled={busy || undefined}
        // One name for screen readers, even while the old and new labels crossfade.
        aria-label={label}
        title={label}
        onClick={run}
        className={cn(
          // One column that can shrink, so a long label truncates instead of spilling past the edges.
          "grid h-14 w-full cursor-pointer touch-manipulation grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden rounded-2xl px-4 text-base font-semibold select-none disabled:cursor-default aria-disabled:cursor-default",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          phase === "done"
            ? "bg-positive/15 text-positive"
            : enabled || busy
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-muted text-muted-foreground",
          busy && "pointer-events-none"
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={labelKey}
            className="col-start-1 row-start-1 flex max-w-full min-w-0 items-center gap-2"
            {...labelSwap(reduceMotion)}
          >
            {(checking ||
              phase === "approve-wallet" ||
              phase === "approve-chain" ||
              phase === "action-wallet" ||
              phase === "action-chain") && <Spinner />}
            {phase === "done" && <Check reduceMotion={reduceMotion} className="size-5" />}
            <span className="truncate">{label}</span>
          </motion.span>
        </AnimatePresence>
      </button>
      <p role="status" className={cn("px-1 text-[0.8125rem] leading-5 text-negative", message && "mt-2")}>
        {message}
      </p>
      {/* The button's new name isn't announced while it has focus, so progress is said here. */}
      <span className="sr-only" aria-live="polite">
        {phase === "idle" ? "" : label}
      </span>
    </div>
  )
}

function Step({
  number,
  done,
  current,
  animated = false,
  delayed = false,
  reduceMotion,
  children,
}: {
  number: number
  done: boolean
  current: boolean
  /** Colours fade only when the chain moved the flow on, never on typing. */
  animated?: boolean
  delayed?: boolean
  reduceMotion: boolean
  children: React.ReactNode
}) {
  const fade = animated && cn("transition-colors duration-200", delayed && "delay-150")
  return (
    <li
      aria-current={current ? "step" : undefined}
      className={cn(
        "flex min-w-0 items-center gap-1.5",
        fade,
        current || done ? "text-foreground" : "text-muted-foreground"
      )}
    >
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-full text-[0.6875rem] tabular-nums",
          fade,
          done
            ? "bg-positive text-background"
            : current
              ? "bg-foreground text-background"
              : "bg-muted text-muted-foreground"
        )}
      >
        {done ? <Check reduceMotion={reduceMotion} className="size-3" /> : number}
      </span>
      <span className="truncate">{children}</span>
      {done && <span className="sr-only">, done</span>}
    </li>
  )
}

function Check({ reduceMotion, className }: { reduceMotion: boolean; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={reduceMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={DRAW_INLINE}
      />
    </svg>
  )
}

function Spinner() {
  const reduceMotion = usePrefersReducedMotion()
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
