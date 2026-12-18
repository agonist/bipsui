"use client"

import * as React from "react"
import { AnimatePresence, motion, type Transition } from "motion/react"

import { cn } from "@/lib/utils"
import { shortenAddress } from "@/registry/bips/lib/crypto-format"
import {
  DRAW,
  FADE,
  FADE_OUT,
  SPIN_DURATION,
  iconSwap,
  usePrefersReducedMotion,
} from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"

export type TxState = "pending" | "confirmed" | "failed"

export interface TxStatusProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  status: TxState
  /** What the transaction does, such as "Swap 1.5 ETH for 5,118 USDC". */
  title: React.ReactNode
  /** Transaction hash, shown shortened. */
  hash?: string
  /** Confirmations so far, for the progress ring while pending. */
  confirmations?: number
  /** Confirmations needed before the transaction counts as final. Default 12. */
  requiredConfirmations?: number
  /** Why the transaction failed, shown when `status` is "failed". */
  error?: string
  /** Link to the transaction on a block explorer. */
  explorerUrl?: string
}

/**
 * A transaction's life in one row: a confirmation ring while pending, then a
 * check or a cross drawn in place. Use it on its own or inside a toast.
 */
export function TxStatus({
  status,
  title,
  hash,
  confirmations = 0,
  requiredConfirmations = 12,
  error,
  explorerUrl,
  className,
  ...props
}: TxStatusProps) {
  const reduceMotion = usePrefersReducedMotion()

  const confirming = status === "pending" && confirmations > 0
  // Keyed by stage, not text: a new confirmation rolls the count instead of sliding the whole line.
  const subtitleKey = status === "pending" ? (confirming ? "confirming" : "waiting") : status
  const subtitle: React.ReactNode = confirming ? (
    <>
      <RollingNumber value={Math.min(confirmations, requiredConfirmations)} /> of {requiredConfirmations}{" "}
      {requiredConfirmations === 1 ? "confirmation" : "confirmations"}
    </>
  ) : status === "pending" ? (
    "Waiting for the network"
  ) : status === "confirmed" ? (
    "Confirmed"
  ) : (
    (error ?? "Transaction failed")
  )

  return (
    <div
      role="status"
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border bg-card p-3 pr-4 text-card-foreground shadow-sm",
        className
      )}
      {...props}
    >
      <div className="relative grid size-10 shrink-0 place-items-center">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div key={status} className="absolute inset-0 grid place-items-center" {...iconSwap(reduceMotion)}>
            {status === "pending" && (
              <PendingRing
                progress={Math.min(confirmations / Math.max(requiredConfirmations, 1), 1)}
                reduceMotion={!!reduceMotion}
              />
            )}
            {status === "confirmed" && <ResultMark kind="confirmed" reduceMotion={!!reduceMotion} />}
            {status === "failed" && <ResultMark kind="failed" reduceMotion={!!reduceMotion} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="min-w-0 flex-1">
        {/* Wraps instead of clamping: a title like "Swap 48,203,113,402.51 SHIB" must never lose its amount. */}
        <div className="text-sm font-medium [overflow-wrap:anywhere]">{title}</div>
        <div className="@container relative h-5 overflow-hidden text-xs">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={subtitleKey}
              title={status === "failed" ? error : undefined}
              className={cn(
                "absolute inset-0 flex leading-5 whitespace-nowrap tabular-nums",
                status === "failed" ? "text-negative" : "text-muted-foreground"
              )}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(2px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={
                reduceMotion
                  ? { opacity: 0, transition: FADE_OUT }
                  : { opacity: 0, y: -8, filter: "blur(2px)", transition: FADE_OUT }
              }
              transition={FADE}
            >
              <span className="truncate">{subtitle}</span>
              {/* The hash is never cut: below 15rem it steps aside for the status, and the explorer link still has it. */}
              {hash && (
                <span className="hidden shrink-0 font-mono @min-[15rem]:inline">&nbsp;· {shortenAddress(hash)}</span>
              )}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {explorerUrl && (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="View on block explorer"
          // The before: box makes a 44px target for a finger around the 32px circle.
          className="relative grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] before:absolute before:-inset-1.5 hover:bg-accent hover:text-foreground active:scale-[0.97] active:bg-accent"
        >
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M7 17 17 7M9 7h8v8" />
          </svg>
        </a>
      )}
    </div>
  )
}

function PendingRing({ progress, reduceMotion }: { progress: number; reduceMotion: boolean }) {
  const radius = 16
  const circumference = 2 * Math.PI * radius
  const spinning = progress === 0 && !reduceMotion
  // The svg itself spins, not the arc inside it: a transform on the svg box stays smooth when the page is busy.
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("size-10 -rotate-90", spinning && "animate-spin")}
      style={spinning ? { animationDuration: SPIN_DURATION } : undefined}
      aria-hidden
    >
      <circle cx="20" cy="20" r={radius} fill="none" strokeWidth="3" className="stroke-muted" />
      {progress > 0 ? (
        <motion.circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-foreground"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: circumference * (1 - progress) }}
          // The same spring as the count beside it, so ring and number land together.
          transition={reduceMotion ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0 }}
        />
      ) : (
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className={cn("stroke-foreground", reduceMotion && "animate-pulse")}
          strokeDasharray={`${circumference * 0.22} ${circumference}`}
        />
      )}
    </svg>
  )
}

function ResultMark({ kind, reduceMotion }: { kind: "confirmed" | "failed"; reduceMotion: boolean }) {
  const draw: Transition = reduceMotion ? { duration: 0 } : DRAW
  return (
    <span
      className={cn(
        "grid size-10 place-items-center rounded-full",
        kind === "confirmed" ? "bg-positive/15 text-positive" : "bg-negative/15 text-negative"
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {kind === "confirmed" ? (
          <motion.path
            d="M5 12.5l4.5 4.5L19 7.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={draw}
          />
        ) : (
          <>
            <motion.path d="M7 7l10 10" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={draw} />
            <motion.path
              d="M17 7L7 17"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={reduceMotion ? draw : { ...draw, delay: 0.2 }}
            />
          </>
        )}
      </svg>
    </span>
  )
}
