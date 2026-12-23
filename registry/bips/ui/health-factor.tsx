"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { toDecimalString } from "@/registry/bips/lib/crypto-format"

/** Where the tones change. A position can be liquidated below 1, whatever these are. */
export interface HealthFactorThresholds {
  /** Below this the position is close to liquidation. */
  danger: number
  /** From this up the position is low risk. */
  safe: number
}

export interface HealthFactorProps extends Omit<React.ComponentProps<"div">, "children"> {
  /**
   * The health factor now: collateral × liquidation threshold ÷ debt. `Infinity` when nothing is
   * borrowed; -1 and Aave's largest-uint sentinel read the same. `NaN`, or any other negative
   * value, shows a dash: not known.
   */
  value: number
  /** The health factor after the action being entered, shown as now → after. */
  next?: number
  /** Defaults to Aave's: under 1.1 is high risk, 3 and up is low risk. */
  thresholds?: HealthFactorThresholds
  /** Text above the number. Default "Health factor". */
  label?: React.ReactNode
}

type Tone = "unknown" | "liquidatable" | "danger" | "caution" | "safe"

const DEFAULT_THRESHOLDS: HealthFactorThresholds = { danger: 1.1, safe: 3 }

// Aave reports "nothing borrowed" as the largest uint256: about 1.16e59 once scaled.
const NO_DEBT_FROM = 1e15

// The bar fills on a log scale, so the room just above 1 (where it matters) is wide.
const FULL_AT = 5

// --warning is too light for text on a light card. Mixing in the foreground darkens it there
// and lightens it on a dark card.
const CAUTION_TEXT = "text-[color-mix(in_oklch,var(--color-warning)_65%,var(--color-foreground))]"

const TEXT: Record<Tone, string> = {
  unknown: "text-muted-foreground",
  liquidatable: "text-negative",
  danger: "text-negative",
  caution: CAUTION_TEXT,
  safe: "text-positive",
}

const FILL: Record<Tone, string> = {
  unknown: "",
  liquidatable: "bg-negative",
  danger: "bg-negative",
  caution: "bg-warning",
  safe: "bg-positive",
}

/**
 * How close a lending position is to liquidation, with the value after the action
 * being entered. The bar fills as the position gets safer and is empty at liquidation.
 */
export function HealthFactor({
  value: rawValue,
  next: rawNext,
  thresholds = DEFAULT_THRESHOLDS,
  label = "Health factor",
  className,
  ...props
}: HealthFactorProps) {
  const labelId = `health-factor-${React.useId().replace(/[^\w-]/g, "")}`
  const value = normalize(rawValue)
  const next = rawNext === undefined ? undefined : normalize(rawNext)
  const preview = next !== undefined && !Number.isNaN(next) && next !== value
  const result = preview ? next : value

  const tone = toneOf(value, thresholds)
  const resultTone = toneOf(result, thresholds)
  const full = Math.max(FULL_AT, thresholds.safe * 1.5)
  const at = (healthFactor: number) => position(healthFactor, full)

  const nowAt = at(value)
  const resultAt = at(result)
  // Solid up to the lower of the two, faded over the part that changes.
  const solid = preview ? Math.min(nowAt, resultAt) : nowAt
  const change: [number, number] = preview ? [solid, Math.max(nowAt, resultAt)] : [0, 0]

  const zones: [number, number][] = [
    [0, at(thresholds.danger)],
    [at(thresholds.danger), at(thresholds.safe)],
    [at(thresholds.safe), 1],
  ]

  const message = describe(result, resultTone, preview)
  const known = !Number.isNaN(value)

  return (
    <div {...props} className={cn("relative w-full", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span id={labelId} className="text-sm text-muted-foreground">
          {label}
        </span>
        <span className="ms-auto flex items-baseline gap-1.5 text-lg font-semibold tabular-nums">
          {preview ? (
            <>
              <Reading value={value} className="text-base font-medium text-muted-foreground" />
              <ArrowIcon />
              <span className="sr-only">, after this </span>
              <Reading value={result} className={TEXT[resultTone]} />
            </>
          ) : (
            <Reading value={value} className={TEXT[tone]} />
          )}
        </span>
      </div>
      <div
        role={known ? "meter" : undefined}
        aria-labelledby={known ? labelId : undefined}
        aria-valuemin={known ? 0 : undefined}
        aria-valuemax={known ? full : undefined}
        aria-valuenow={known ? Math.min(Math.max(value, 0), full) : undefined}
        aria-valuetext={
          known
            ? [spoken(value), preview ? `${spoken(result)} after this` : undefined, message].filter(Boolean).join(", ")
            : undefined
        }
        aria-hidden={known ? undefined : true}
        dir="ltr"
        className="mt-2 flex gap-0.5"
      >
        {zones.map(([start, end], index) => (
          <Zone
            // By place: two zones can start at the same point when the thresholds meet.
            key={index}
            start={start}
            end={end}
            solid={solid}
            change={change}
            fill={FILL[preview ? resultTone : tone]}
          />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[0.8125rem] leading-5">
        {/* Announced when the risk changes, not on every new value while an amount is typed. */}
        <span role="status" className={cn("min-w-0", TEXT[resultTone])}>
          {message}
        </span>
        <span className="ms-auto text-muted-foreground tabular-nums">Liquidation below 1.00</span>
      </div>
    </div>
  )
}

/**
 * A health factor as people read it: two decimals, cut rather than rounded, so 0.999
 * reads 0.99 and never 1.00, the liquidation line. `Infinity` reads ∞.
 */
export function formatHealthFactor(value: number): string {
  const healthFactor = normalize(value)
  if (healthFactor === Infinity) return "∞"
  if (Number.isNaN(healthFactor)) return "–"
  if (healthFactor >= 1000) return truncated({ notation: "compact", maximumFractionDigits: 2 }).format(healthFactor)
  const [whole, fraction = ""] = toDecimalString(healthFactor).split(".")
  return `${whole}.${fraction.padEnd(2, "0").slice(0, 2)}`
}

/** A formatter that cuts extra digits instead of rounding: 1,999.999 reads 1.99K, not 2K. */
function truncated(options: Intl.NumberFormatOptions) {
  // `roundingMode` is typed only from ES2023; some app templates stop at ES2022.
  const withMode: Intl.NumberFormatOptions & { roundingMode?: "trunc" } = { ...options, roundingMode: "trunc" }
  return new Intl.NumberFormat("en-US", withMode)
}

/** `Infinity` for the ways protocols say "nothing borrowed", `NaN` for a value that can't be one. */
function normalize(value: number) {
  if (value === -1 || value >= NO_DEBT_FROM) return Infinity
  return value < 0 ? Number.NaN : value
}

function toneOf(healthFactor: number, thresholds: HealthFactorThresholds): Tone {
  if (Number.isNaN(healthFactor)) return "unknown"
  if (healthFactor < 1) return "liquidatable"
  if (healthFactor < thresholds.danger) return "danger"
  if (healthFactor < thresholds.safe) return "caution"
  return "safe"
}

/** Where a health factor sits on the bar, from 0 (liquidation) to 1 (full). */
function position(healthFactor: number, full: number) {
  if (Number.isNaN(healthFactor) || healthFactor <= 1) return 0
  return Math.min(Math.log(healthFactor) / Math.log(full), 1)
}

function describe(healthFactor: number, tone: Tone, preview: boolean) {
  const after = preview ? " after this" : ""
  if (healthFactor === Infinity) return `Nothing borrowed${after}`
  switch (tone) {
    case "liquidatable":
      return preview ? "Can be liquidated after this" : "Can be liquidated now"
    case "danger":
      return "High risk"
    case "caution":
      return "Medium risk"
    case "safe":
      return "Low risk"
    default:
      return ""
  }
}

function spoken(healthFactor: number) {
  return healthFactor === Infinity ? "infinite" : formatHealthFactor(healthFactor)
}

function Reading({ value, className }: { value: number; className?: string }) {
  if (value === Infinity) {
    return (
      <span className={className}>
        {/* The glyph is drawn small and high in most fonts; this brings it to the digits' size and middle. */}
        <span aria-hidden className="relative top-[0.08em] text-[1.3em] leading-none">
          ∞
        </span>
        <span className="sr-only">infinite</span>
      </span>
    )
  }
  const text = formatHealthFactor(value)
  // Above 1,000 the value is shortened; the exact one stays a hover away.
  const exact = value >= 1000 ? truncated({ maximumFractionDigits: 2 }).format(value) : undefined
  return (
    <span className={className} title={exact}>
      {text}
    </span>
  )
}

/** One zone of the bar, filled where the health factor reaches into it. */
function Zone({
  start,
  end,
  solid,
  change,
  fill,
}: {
  start: number
  end: number
  solid: number
  change: [number, number]
  fill: string
}) {
  const span = end - start
  const local = (at: number) => (span <= 0 ? 0 : Math.min(Math.max((at - start) / span, 0), 1) * 100)
  const changeFrom = local(change[0])
  const changeTo = local(change[1])

  return (
    <div
      className="relative h-1.5 min-w-1 overflow-hidden rounded-full bg-muted"
      style={{ flex: `${round(span)} 1 0%` }}
    >
      <div className={cn("absolute inset-y-0 left-0", fill)} style={{ width: `${round(local(solid))}%` }} />
      {changeTo > changeFrom && (
        <div
          className={cn("absolute inset-y-0 opacity-35", fill)}
          style={{ left: `${round(changeFrom)}%`, width: `${round(changeTo - changeFrom)}%` }}
        />
      )}
    </div>
  )
}

/** Four decimals: the browser keeps about six digits, and longer floats would not match after hydration. */
function round(value: number) {
  return Math.round(value * 1e4) / 1e4
}

function ArrowIcon() {
  return (
    <svg
      className="size-3.5 shrink-0 self-center text-muted-foreground rtl:-scale-x-100"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}
