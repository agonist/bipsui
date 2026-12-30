"use client"

import * as React from "react"
import { AnimatePresence, motion, type Variants } from "motion/react"

import { cn } from "@/lib/utils"
import { formatAmount, formatUnits, parseUnits } from "@/registry/bips/lib/crypto-format"
import { DRAW_INLINE, SPIN_DURATION, labelSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { TokenIcon, tokenKey, type Token } from "@/registry/bips/ui/token-icon"

/** A moment: a Date, an ISO string or a timestamp in milliseconds (on-chain seconds × 1000). */
export type DateLike = Date | string | number

/** How far apart the steps of a stepped schedule are. */
export type VestingPeriod = "day" | "week" | "month" | "quarter"

/**
 * How a grant unlocks: continuously ("linear"), or in equal steps, such as `{ every: "month" }`.
 * Steps count from the start, on its day of the month and time of day in UTC; a start on the
 * 31st steps on the last day of shorter months. The last step is the end.
 */
export type VestingUnlock = "linear" | { every: VestingPeriod }

/** A grant's terms, as `getVesting` reads them. */
export interface VestingTerms {
  /** Everything the grant unlocks, as a decimal string. */
  total: string
  /** What has been claimed so far, as a decimal string. Default "0". */
  claimed?: string
  /** Decimals of the token's base unit. */
  decimals: number
  /** When vesting starts: a Date, an ISO string or milliseconds. */
  start: DateLike
  /** When everything has vested. */
  end: DateLike
  /** Nothing unlocks before it; at the cliff, everything accrued since the start unlocks at once. */
  cliff?: DateLike
  /** Continuously, or in equal steps: every day, week, month or quarter. Default "linear". */
  unlock?: VestingUnlock
}

/** What unlocks next. */
export interface VestingNext {
  /** When, in milliseconds. */
  at: number
  /** What unlocks then, in base units: everything left for `"end"`, nothing for `"start"`. */
  amount: bigint
  /**
   * `"start"`: linear unlocking begins. `"cliff"`: what accrued so far unlocks at once.
   * `"unlock"`: the next step. `"end"`: linear unlocking completes, or, for an end at or
   * before the start, everything unlocks at once.
   */
  kind: "start" | "cliff" | "unlock" | "end"
  /** Nothing unlocks after this. */
  last: boolean
}

/** A grant at one moment. Amounts are in base units, rounded down, never more than the total. */
export interface Vesting {
  total: bigint
  vested: bigint
  claimed: bigint
  /** Vested less claimed, never below zero. */
  claimable: bigint
  /** Not vested yet. */
  locked: bigint
  /** Undefined once everything has vested. */
  next?: VestingNext
}

export interface VestingScheduleProps extends Omit<React.ComponentProps<"div">, "children"> {
  token: Token
  /** Everything the grant unlocks, as a decimal string. */
  total: string
  /** What has been claimed so far, as a decimal string. Default "0". */
  claimed?: string
  /** When vesting starts: a Date, an ISO string or milliseconds. */
  start: DateLike
  /** When everything has vested. */
  end: DateLike
  /** Nothing unlocks before it; at the cliff, everything accrued since the start unlocks at once. */
  cliff?: DateLike
  /** Continuous (`"linear"`), or in steps such as `{ every: "month" }`. Default "linear". */
  unlock?: VestingUnlock
  /**
   * Claims what has vested. The button says "Claiming…" until it settles; update `claimed`
   * before it resolves. Throw to show that the claim didn't go through. Without it there is no button.
   */
  onClaim?: () => Promise<void>
  /**
   * The moment to show. The schedule moves on from it as time passes, not from the real time,
   * so pass it only for tests or a page rendered per request; on a cached or static page leave
   * it out. Without it the server renders a placeholder and the browser fills in its own time.
   */
  now?: Date
  /** BCP 47 locale for amounts and dates. Default "en-US". */
  locale?: string
  /**
   * IANA time zone for dates, such as "Europe/Paris". Default: the viewer's own, or UTC when every
   * date is a day without a time ("2025-01-15"), so it reads as that day everywhere.
   */
  timeZone?: string
  /** Most decimals shown in amounts, cut rather than rounded. A linear schedule shows all of them while it unlocks. Default 4. */
  fractionDigits?: number
  /** Shows a placeholder while the grant loads. */
  loading?: boolean
  /** Shown above the claimable amount. Default "Claimable". */
  label?: React.ReactNode
}

const ZERO = BigInt(0)
const SECOND = 1000
const HOUR = 3_600_000
const DAY = 86_400_000
const PERIOD_MONTHS: Record<VestingPeriod, number> = { day: 0, week: 0, month: 1, quarter: 3 }

// Up to this many steps the bar is drawn as segments, one per step. More would read as a dashed
// line on a phone, so the bar stays whole: two years of months fit, four don't.
const MAX_SEGMENTS = 24
// Timers wake the schedule when its text next changes; this one also catches up after a sleep.
const MAX_WAIT = HOUR
// A countdown in seconds ticks at most once a second, and so does a live amount.
const MIN_TICK = SECOND

type ClaimPhase = "idle" | "claiming" | "claimed"

/**
 * A token grant: what has vested, what can be claimed now and when the next unlock comes,
 * on a timeline from start to end. A linear grant's claimable amount grows live; a stepped
 * one counts down to its next unlock.
 */
export function VestingSchedule({
  token,
  total,
  claimed = "0",
  start,
  end,
  cliff,
  unlock = "linear",
  onClaim,
  now,
  locale = "en-US",
  timeZone: timeZoneProp,
  fractionDigits = 4,
  loading = false,
  label = "Claimable",
  className,
  ...props
}: VestingScheduleProps) {
  const viewerZone = useViewerTimeZone()
  const timeZone = timeZoneProp ?? ([start, end, cliff].every(isDayOrMissing) ? "UTC" : viewerZone)
  const reduceMotion = usePrefersReducedMotion()
  const [time, sync] = useClock(now)

  const plan = planOf({ total, claimed, decimals: token.decimals, start, end, cliff, unlock })
  const vesting = time === null ? null : vestingOf(plan, time)
  const linear = plan.period === undefined
  // A linear grant between its cliff and its end: the amounts move every moment.
  const live = linear && plan.end > plan.start && vesting?.next?.kind === "end"
  const digits = Math.max(0, Math.floor(fractionDigits))
  const amount = (units: bigint, options: { live?: boolean; compact?: boolean } = {}) =>
    formatAmount(formatUnits(units, token.decimals), {
      maximumFractionDigits: digits,
      minimumFractionDigits: options.live ? digits : 0,
      compact: options.compact,
      locale,
    })
  const date = (at: number) => formatDate(at, locale, timeZone)

  // When the text next changes. Undefined once fully vested, or while loading: the clock then stops.
  const wakeAt =
    !loading && vesting && time !== null ? nextChange(plan, vesting, time, digits, token.decimals) : undefined

  React.useEffect(() => {
    if (time === null || wakeAt === undefined) return
    const timer = window.setTimeout(sync, Math.min(Math.max(wakeAt - time, 1), MAX_WAIT))
    // A tab in the background, or a laptop asleep, lets timers fall behind: catch up on return.
    const onVisible = () => {
      if (document.visibilityState === "visible") sync()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [time, wakeAt, sync])

  // The placeholder stops the clock: when it goes, catch up before paint.
  const wasLoading = React.useRef(loading)
  React.useLayoutEffect(() => {
    if (wasLoading.current && !loading) sync()
    wasLoading.current = loading
  }, [loading, sync])

  // ─── Unlocks, announced as they happen ───
  const upcoming =
    vesting?.next && vesting.next.kind !== "start" && (vesting.next.amount > ZERO || vesting.next.kind === "end")
      ? vesting.next
      : undefined
  const [watching, setWatching] = React.useState<VestingNext | undefined>(undefined)
  const [unlockMessage, setUnlockMessage] = React.useState("")
  if (upcoming?.at !== watching?.at || upcoming?.kind !== watching?.kind) {
    // Only an unlock this page saw happen: a schedule that moved (new props, a new `now`) says nothing.
    if (watching && time !== null && time >= watching.at && time - watching.at < MAX_WAIT) {
      // The date keeps two unlocks of the same amount from reading the same, so both are announced.
      setUnlockMessage(
        watching.kind === "end"
          ? "Fully vested"
          : `${amount(watching.amount, { compact: true })} ${token.symbol} unlocked on ${date(watching.at)}`
      )
    }
    setWatching(upcoming)
  }

  // ─── Claim ───
  const [phase, setPhase] = React.useState<ClaimPhase>("idle")
  const [failed, setFailed] = React.useState(false)
  // A claim started from the keyboard swaps the label at once; what follows still fades.
  const [instant, setInstant] = React.useState(false)
  const [claimedText, setClaimedText] = React.useState("")
  const resetTimer = React.useRef<number | undefined>(undefined)
  // What a claim was for. Another grant in its place drops the claim: neither its progress nor how
  // it ends belongs to the new one.
  const grant = [tokenKey(token), toTime(start), toTime(end), total].join("|")
  const [claimFor, setClaimFor] = React.useState(grant)
  if (claimFor !== grant) {
    setClaimFor(grant)
    setPhase("idle")
    setFailed(false)
    setUnlockMessage("")
  }
  const shownGrant = React.useRef(grant)
  React.useLayoutEffect(() => {
    shownGrant.current = grant
  }, [grant])
  // A claim that settles after the schedule has gone neither sets state nor starts a timer.
  const mounted = React.useRef(false)
  React.useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      window.clearTimeout(resetTimer.current)
    }
  }, [])

  const canClaim = vesting !== null && vesting.claimable > ZERO
  const busy = phase !== "idle"

  async function claim(fromKeyboard: boolean) {
    if (!onClaim || busy || !canClaim || !vesting) return
    window.clearTimeout(resetTimer.current)
    setClaimedText(`${amount(vesting.claimable, { compact: true })} ${token.symbol}`)
    setInstant(fromKeyboard)
    setFailed(false)
    // An unlock already announced is not announced again once the claim is over.
    setUnlockMessage("")
    setPhase("claiming")
    try {
      await onClaim()
    } catch {
      if (!mounted.current || shownGrant.current !== grant) return
      setInstant(false)
      setFailed(true)
      setPhase("idle")
      return
    }
    if (!mounted.current || shownGrant.current !== grant) return
    setInstant(false)
    setPhase("claimed")
    resetTimer.current = window.setTimeout(() => setPhase("idle"), 1800)
  }

  const hasCliff = plan.cliff !== undefined && plan.valid
  if (loading || vesting === null || time === null) {
    return <Placeholder {...props} hasCliff={hasCliff} hasButton={Boolean(onClaim)} className={className} />
  }

  const claimableText = amount(vesting.claimable, { live })
  const solid = position(plan, unlockedUntil(plan, time))
  const reached = position(plan, time)
  const progress = Math.round(reached * 100)
  const next = describeNext(plan, vesting, time, {
    amount: (units) => `${amount(units, { compact: true })} ${token.symbol}`,
    rate: () => `${amount(ratePerDay(plan), { compact: true })} ${token.symbol}`,
    date,
  })

  const fullyVested = plan.valid && vesting.next === undefined
  const fullyClaimed = fullyVested && vesting.claimed >= vesting.total
  const buttonLabel =
    phase === "claiming"
      ? "Claiming…"
      : phase === "claimed"
        ? "Claimed"
        : canClaim
          ? // A live amount would tick inside the button; the number above already shows it.
            live
            ? `Claim ${token.symbol}`
            : `Claim ${amount(vesting.claimable, { compact: true })} ${token.symbol}`
          : fullyClaimed
            ? "All claimed"
            : "Nothing to claim yet"
  const labelKey = phase === "idle" ? `idle-${canClaim}` : phase
  const swap = labelSwap(reduceMotion)
  const variants: Variants = {
    exit: (skip: boolean) => (skip ? { opacity: 0, transition: { duration: 0 } } : swap.exit),
  }
  const announcement =
    phase === "claiming" ? "Claiming" : phase === "claimed" ? `Claimed ${claimedText}` : unlockMessage

  return (
    <div {...props} className={cn("relative w-full", className)}>
      <div className="rounded-2xl bg-muted/60 px-4 py-3.5">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {/* Amounts are never cut: the type shrinks until the digits fit, as in Amount Input, and when
              even that is too wide the token moves under them. 0.45rem is a digit at 0.75rem. */}
          <div
            className="@container min-w-[min(100%,calc(var(--chars)*0.45rem))] flex-1"
            style={{ "--chars": digitWidths(claimableText) } as React.CSSProperties}
          >
            <div className="h-10 text-[length:clamp(0.75rem,calc(100cqi/var(--chars)*1.6),1.875rem)] leading-10 font-semibold tracking-tight">
              <RollingNumber
                value={formatUnits(vesting.claimable, token.decimals)}
                format={() => claimableText}
                decimalSeparator={decimalSeparator(locale)}
              />
            </div>
          </div>
          <span className="ms-auto inline-flex shrink-0 items-center gap-2 text-base font-semibold">
            <TokenIcon token={token} size={28} />
            <span title={token.symbol} className="max-w-[5.5rem] truncate">
              {token.symbol}
            </span>
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
          <span>
            {amount(vesting.vested, { compact: true })} of {amount(vesting.total, { compact: true })} vested
          </span>
          <span>{amount(vesting.claimed, { compact: true })} claimed</span>
        </div>
      </div>

      <div className="px-4 pt-4">
        {plan.cliff !== undefined && plan.valid && (
          <CliffLabel at={position(plan, plan.cliff)} passed={time >= plan.cliff}>
            Cliff <time dateTime={isoDate(plan.cliff)}>{date(plan.cliff)}</time>
          </CliffLabel>
        )}
        <div
          role="meter"
          aria-label="Time through the schedule"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-valuetext={`${progress}% of the way from ${date(plan.start)} to ${date(plan.end)}`}
          dir="ltr"
          className="relative"
        >
          <Track plan={plan} solid={solid} reached={reached} reduceMotion={reduceMotion} />
          {plan.cliff !== undefined && plan.valid && (
            <span
              aria-hidden
              className={cn(
                "absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-4xl ring-2 ring-card",
                time >= plan.cliff ? "bg-muted-foreground" : "bg-foreground"
              )}
              style={{ left: `${round(position(plan, plan.cliff) * 100)}%` }}
            />
          )}
        </div>
        <div dir="ltr" className="mt-2 flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
          <time dir="auto" dateTime={isoDate(plan.start)}>
            {date(plan.start)}
          </time>
          <time dir="auto" dateTime={isoDate(plan.end)} className="text-right">
            {date(plan.end)}
          </time>
        </div>

        <div className="mt-4 mb-3.5 flex items-start gap-2.5">
          <ClockIcon done={fullyVested} />
          <div className="min-w-0 text-sm leading-5">
            <div className="font-medium tabular-nums">{next.title}</div>
            <div className="text-[0.8125rem] text-muted-foreground tabular-nums">{next.detail}</div>
          </div>
        </div>
      </div>

      {onClaim && (
        <>
          {/* Never `disabled`: a disabled button drops focus to the page once a keyboard claim is done.
              `claim` ignores presses while there is nothing to claim or a claim is running. */}
          <button
            type="button"
            aria-disabled={busy || !canClaim || undefined}
            // One name for screen readers, even while the old and new labels crossfade.
            aria-label={buttonLabel}
            title={buttonLabel}
            onClick={(event) => void claim(event.detail === 0)}
            className={cn(
              // One column that can shrink, so a long label truncates instead of spilling past the edges.
              "grid h-14 w-full cursor-pointer touch-manipulation grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden rounded-2xl px-4 text-base font-semibold select-none aria-disabled:cursor-default",
              "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
              canClaim && !busy && "active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
              phase === "claimed"
                ? "bg-positive/15 text-positive"
                : canClaim || busy
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-muted text-muted-foreground",
              busy && "pointer-events-none"
            )}
          >
            <AnimatePresence initial={false} mode="popLayout" custom={instant}>
              <motion.span
                key={labelKey}
                className="col-start-1 row-start-1 flex max-w-full min-w-0 items-center gap-2"
                initial={instant ? false : swap.initial}
                animate={swap.animate}
                exit="exit"
                variants={variants}
                transition={swap.transition}
              >
                {phase === "claiming" && <Spinner reduceMotion={reduceMotion} />}
                {phase === "claimed" && <Check reduceMotion={reduceMotion} />}
                <span className="truncate">{buttonLabel}</span>
              </motion.span>
            </AnimatePresence>
          </button>
          <p role="status" className={cn("px-1 text-[0.8125rem] leading-5 text-negative", failed && "mt-2")}>
            {failed ? "The claim didn't go through." : ""}
          </p>
        </>
      )}
      {/* Unlocks and the claim's progress; the countdown itself would talk every second. */}
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  )
}

/**
 * A grant at one moment: what has vested, what can be claimed and what unlocks next.
 * All in base units, never through a float.
 */
export function getVesting(terms: VestingTerms, now: DateLike): Vesting {
  return vestingOf(planOf(terms), toTime(now))
}

// ─── Schedule maths ──────────────────────────────────────────────────────────

interface Plan {
  total: bigint
  claimed: bigint
  start: number
  end: number
  /** Only when it falls after the start. */
  cliff?: number
  /** Undefined for a linear schedule. */
  period?: VestingPeriod
  /** How many steps, the last one at the end. 1 for a linear schedule. */
  steps: number
  /** Start and end are real moments. */
  valid: boolean
}

function planOf(terms: VestingTerms): Plan {
  const total = atLeastZero(parseUnits(terms.total, terms.decimals))
  const claimed = atLeastZero(parseUnits(terms.claimed ?? "0", terms.decimals))
  const start = toTime(terms.start)
  const cliffTime = terms.cliff === undefined ? Number.NaN : toTime(terms.cliff)
  // A cliff at or before the start changes nothing.
  const cliff = cliffTime > start ? cliffTime : undefined
  // An end before the start vests everything at the start; a cliff after the end holds it all until then.
  const end = Math.max(toTime(terms.end), start, cliff ?? start)
  const valid = Number.isFinite(start) && Number.isFinite(end)
  const period = !valid || terms.unlock === undefined || terms.unlock === "linear" ? undefined : terms.unlock.every
  const plan: Plan = { total, claimed, start, end, cliff, period, steps: 1, valid }
  if (period !== undefined && end > start) {
    const before = stepsBy(plan, end)
    plan.steps = Math.max(stepAt(plan, before) === end ? before : before + 1, 1)
  }
  return plan
}

function vestingOf(plan: Plan, time: number): Vesting {
  const vested = vestedAt(plan, time)
  const claimable = vested > plan.claimed ? vested - plan.claimed : ZERO
  return {
    total: plan.total,
    vested,
    claimed: plan.claimed,
    claimable,
    locked: plan.total - vested,
    next: nextUnlock(plan, time, vested),
  }
}

function vestedAt(plan: Plan, time: number): bigint {
  if (!plan.valid || Number.isNaN(time) || plan.total === ZERO) return ZERO
  if (time < plan.start || (plan.cliff !== undefined && time < plan.cliff)) return ZERO
  if (time >= plan.end) return plan.total
  if (plan.period === undefined) {
    return (plan.total * BigInt(time - plan.start)) / BigInt(plan.end - plan.start)
  }
  return (plan.total * BigInt(stepsDone(plan, time))) / BigInt(plan.steps)
}

function nextUnlock(plan: Plan, time: number, vested: bigint): VestingNext | undefined {
  if (!plan.valid || Number.isNaN(time) || time >= plan.end) return undefined
  // An end at or before the start: everything unlocks at once, then.
  if (plan.end <= plan.start) return { at: plan.end, amount: plan.total, kind: "end", last: true }
  const cliff = plan.cliff !== undefined && time < plan.cliff ? plan.cliff : undefined
  if (cliff !== undefined) {
    const atCliff = vestedAt(plan, cliff)
    // A stepped cliff that unlocks nothing gives way to the first step that does.
    if (atCliff > ZERO || plan.period === undefined) {
      return { at: cliff, amount: atCliff, kind: "cliff", last: cliff >= plan.end }
    }
  }
  if (plan.period === undefined) {
    if (time < plan.start) return { at: plan.start, amount: ZERO, kind: "start", last: false }
    return { at: plan.end, amount: plan.total - vested, kind: "end", last: true }
  }
  // The next step that adds at least one base unit, after the cliff if it is still to come:
  // a grant too small to split evenly skips the steps whose share rounds down to nothing.
  const from = cliff ?? time
  const unlocked = vestedAt(plan, from)
  // The first step k where total × k / steps comes to one more base unit than has unlocked.
  const steps = BigInt(plan.steps)
  const nextUnit =
    plan.total === ZERO ? plan.steps : Number(((unlocked + BigInt(1)) * steps + plan.total - BigInt(1)) / plan.total)
  const step = Math.min(Math.max(stepsDone(plan, from) + 1, nextUnit), plan.steps)
  const at = stepTime(plan, step)
  return { at, amount: vestedAt(plan, at) - vested, kind: "unlock", last: step >= plan.steps }
}

/** How many steps have unlocked by `time`, cliff aside. */
function stepsDone(plan: Plan, time: number) {
  return time >= plan.end ? plan.steps : Math.min(stepsBy(plan, time), plan.steps - 1)
}

/** When step `k` unlocks, cliff aside: the last one at the end. */
function stepTime(plan: Plan, k: number) {
  return k >= plan.steps ? plan.end : stepAt(plan, k)
}

/** The k-th step after the start, without the end's cap. */
function stepAt(plan: Plan, k: number) {
  const months = PERIOD_MONTHS[plan.period ?? "day"]
  if (months > 0) return addMonths(plan.start, k * months)
  return plan.start + k * (plan.period === "week" ? 7 * DAY : DAY)
}

/** How many uncapped steps fall at or before `time`. */
function stepsBy(plan: Plan, time: number) {
  if (time < plan.start) return 0
  const months = PERIOD_MONTHS[plan.period ?? "day"]
  if (months === 0) return Math.floor((time - plan.start) / (plan.period === "week" ? 7 * DAY : DAY))
  // A guess from the calendar months between them, then corrected for the day and time of day.
  const from = new Date(plan.start)
  const to = new Date(time)
  const apart = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth()
  let k = Math.max(Math.floor(apart / months), 0)
  while (k > 0 && stepAt(plan, k) > time) k--
  while (stepAt(plan, k + 1) <= time) k++
  return k
}

/** The same day of the month, or the month's last day, and the same time of day, in UTC. */
function addMonths(time: number, months: number) {
  const date = new Date(time)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + months
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return Date.UTC(
    year,
    month,
    Math.min(date.getUTCDate(), lastDay),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds()
  )
}

/** Up to when the bar is solid: unlocked. Past it, up to now, time has passed but its tokens wait for a cliff or a step. */
function unlockedUntil(plan: Plan, time: number) {
  if (!plan.valid) return Number.NaN
  if (time >= plan.end) return plan.end
  if (time < plan.start || (plan.cliff !== undefined && time < plan.cliff)) return plan.start
  if (plan.period === undefined) return time
  // Up to the last step done: a cliff between two steps unlocks only the steps before it.
  return stepTime(plan, stepsDone(plan, time))
}

/** Where a moment sits on the bar, from 0 (start) to 1 (end). */
function position(plan: Plan, time: number) {
  if (!plan.valid || Number.isNaN(time)) return 0
  if (plan.end <= plan.start) return time >= plan.end ? 1 : 0
  return Math.min(Math.max((time - plan.start) / (plan.end - plan.start), 0), 1)
}

function ratePerDay(plan: Plan) {
  if (!plan.valid || plan.end <= plan.start) return ZERO
  return (plan.total * BigInt(DAY)) / BigInt(plan.end - plan.start)
}

// The furthest a JavaScript date reaches either side of 1970. Past it, dates can't be shown.
const MAX_TIME = 8.64e15

/** Milliseconds, or NaN for a moment that can't be read or shown. */
function toTime(value: DateLike) {
  const time = value instanceof Date ? value.getTime() : typeof value === "number" ? value : new Date(value).getTime()
  return Math.abs(time) <= MAX_TIME ? Math.floor(time) : Number.NaN
}

/** "2025-01-15": a day, with no time or time zone. JavaScript reads it as midnight in UTC. */
function isDayOrMissing(value: DateLike | undefined) {
  return value === undefined || (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim()))
}

function atLeastZero(value: bigint) {
  return value > ZERO ? value : ZERO
}

// ─── Time passing ────────────────────────────────────────────────────────────

/**
 * When the schedule's text next changes: the countdown's next second, hour or day, the live
 * amount's next digit, or the next unlock. Undefined once nothing changes any more.
 */
function nextChange(plan: Plan, vesting: Vesting, time: number, digits: number, decimals: number) {
  const next = vesting.next
  if (!next) return undefined
  let at = next.at
  const spread = next.kind === "end" && plan.end > plan.start
  if (!spread) at = Math.min(at, countdownChange(time, next.at))
  if (spread && plan.total > ZERO) {
    // The claimable amount shows `digits` decimals: wake when it reaches the next one.
    const unit = digits >= decimals ? BigInt(1) : BigInt(10) ** BigInt(decimals - digits)
    const target = plan.claimed + (vesting.claimable / unit + BigInt(1)) * unit
    if (target <= plan.total) {
      const span = target * BigInt(plan.end - plan.start)
      const quotient = span / plan.total
      const offset = quotient * plan.total === span ? quotient : quotient + BigInt(1)
      at = Math.min(at, Math.max(plan.start + Number(offset), time + MIN_TICK))
    }
  }
  return at
}

/**
 * The countdown reads whole seconds, rounded up, so it never says 0s before the moment comes.
 * Under a day it ticks every second; up to 90 days it reads days and hours; past that, months.
 */
function countdownParts(ms: number) {
  const seconds = Math.ceil(ms / SECOND)
  return { seconds, days: Math.floor(seconds / 86_400) }
}

function countdownChange(time: number, target: number) {
  const { seconds, days } = countdownParts(target - time)
  const unit = seconds < 86_400 ? 1 : days < 90 ? 3600 : 86_400
  const shown = Math.floor(seconds / unit)
  return target - (shown * unit - 1) * SECOND
}

/** "6h 05m 09s", "4d 6h", "3 months", "1 year 2 months": how long until `target`. */
function formatCountdown(time: number, target: number): string {
  const { seconds, days } = countdownParts(Math.max(target - time, 0))
  if (seconds < 86_400) {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const rest = seconds % 60
    if (hours > 0) return `${hours}h ${pad(minutes)}m ${pad(rest)}s`
    if (minutes > 0) return `${minutes}m ${pad(rest)}s`
    return `${rest}s`
  }
  if (days < 90) return `${days}d ${Math.floor((seconds % 86_400) / 3600)}h`
  const months = monthsBetween(time, target)
  const years = Math.floor(months / 12)
  const rest = months % 12
  const parts = [years > 0 && plural(years, "year"), rest > 0 && plural(rest, "month")].filter(Boolean)
  return parts.join(" ")
}

/** Whole calendar months from one moment to a later one, in UTC. */
function monthsBetween(from: number, to: number) {
  const a = new Date(from)
  const b = new Date(to)
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth()
  while (months > 0 && addMonths(from, months) > to) months--
  return months
}

function plural(count: number, unit: string) {
  return `${count} ${unit}${count === 1 ? "" : "s"}`
}

function pad(value: number) {
  return String(value).padStart(2, "0")
}

/**
 * Keeps the time shown, moving on as time passes. With `now`, it starts there, on the server and
 * in the browser alike; without it there is no time until the browser reads its own clock.
 */
function useClock(now: Date | undefined) {
  const given = now !== undefined && !Number.isNaN(now.getTime()) ? now.getTime() : undefined
  const [reading, setReading] = React.useState<{ given: number | undefined; time: number | null }>({
    given,
    time: given ?? null,
  })
  // A new `now` starts the clock again from it.
  let current = reading
  if (reading.given !== given) {
    current = { given, time: given ?? null }
    setReading(current)
  }
  // When `now` was first shown, on the real clock, so the time shown moves on from it.
  const anchor = React.useRef<{ given: number; at: number } | null>(null)

  const sync = React.useCallback(() => {
    let time = Date.now()
    if (given !== undefined) {
      const shownAt = anchor.current?.given === given ? anchor.current.at : time
      time = given + (time - shownAt)
    }
    setReading({ given, time })
  }, [given])

  // Before paint, so a schedule mounted in the browser never flashes its placeholder.
  React.useLayoutEffect(() => {
    if (given !== undefined) anchor.current = { given, at: Date.now() }
    else sync()
  }, [given, sync])

  return [current.time, sync] as const
}

// The server can't know the viewer's time zone, so it renders dates in UTC; the browser then
// switches to its own. No hydration mismatch.
const noSubscribe = () => () => {}

function useViewerTimeZone() {
  return React.useSyncExternalStore(
    noSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "UTC"
  )
}

// ─── Words ───────────────────────────────────────────────────────────────────

function describeNext(
  plan: Plan,
  vesting: Vesting,
  time: number,
  format: { amount: (units: bigint) => string; rate: () => string; date: (at: number) => string }
) {
  if (!plan.valid) return { title: "Schedule unavailable", detail: "Its start or end date isn't a valid date" }
  if (plan.total === ZERO) return { title: "Nothing to unlock", detail: `This grant holds ${format.amount(ZERO)}` }
  const next = vesting.next
  if (!next) {
    return { title: "Fully vested", detail: `All ${format.amount(plan.total)} unlocked on ${format.date(plan.end)}` }
  }
  const until = formatCountdown(time, next.at)
  switch (next.kind) {
    case "start":
      return { title: `Starts in ${until}`, detail: `${format.rate()} a day from ${format.date(next.at)}` }
    case "cliff":
      return { title: `Cliff in ${until}`, detail: `${format.amount(next.amount)} unlocks on ${format.date(next.at)}` }
    case "end":
      // An end at or before the start unlocks everything at once.
      if (plan.end <= plan.start) {
        return { title: `Unlocks in ${until}`, detail: `${format.amount(next.amount)} on ${format.date(next.at)}` }
      }
      return { title: `Fully vested on ${format.date(next.at)}`, detail: `Unlocking ${format.rate()} a day` }
    default: {
      const which =
        plan.steps === 1
          ? "Unlocks"
          : vesting.vested === ZERO
            ? "First unlock"
            : next.last
              ? "Last unlock"
              : "Next unlock"
      return { title: `${which} in ${until}`, detail: `${format.amount(next.amount)} on ${format.date(next.at)}` }
    }
  }
}

const dateFormats = new Map<string, Intl.DateTimeFormat>()

function formatDate(time: number, locale: string, timeZone: string) {
  if (!Number.isFinite(time)) return "–"
  const key = `${locale}|${timeZone}`
  let format = dateFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone })
    dateFormats.set(key, format)
  }
  return format.format(time)
}

function isoDate(time: number) {
  return Number.isFinite(time) ? new Date(time).toISOString() : undefined
}

function decimalSeparator(locale: string) {
  return new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === "decimal")?.value ?? "."
}

/** Width of a number in digits: separators count half. */
function digitWidths(text: string) {
  const digits = text.replace(/\D/g, "").length
  return Math.max(digits + (text.length - digits) * 0.5, 4)
}

/** Four decimals: longer floats would not match after hydration. */
function round(value: number) {
  return Math.round(value * 1e4) / 1e4
}

// ─── Pieces ──────────────────────────────────────────────────────────────────

/**
 * The bar from start to end. Solid where tokens have unlocked; faded where time has passed but
 * its tokens wait for the cliff or the next step. A stepped schedule shows one segment per step.
 */
function Track({
  plan,
  solid,
  reached,
  reduceMotion,
}: {
  plan: Plan
  solid: number
  reached: number
  reduceMotion: boolean
}) {
  const segments: [number, number][] = []
  if (plan.period !== undefined && plan.steps > 1 && plan.steps <= MAX_SEGMENTS) {
    for (let step = 1; step <= plan.steps; step++) {
      segments.push([position(plan, stepTime(plan, step - 1)), position(plan, stepTime(plan, step))])
    }
  } else {
    segments.push([0, 1])
  }
  return (
    <div className="flex h-2 gap-0.5 overflow-hidden rounded-4xl">
      {segments.map(([from, to]) => (
        <Segment key={from} from={from} to={to} solid={solid} reached={reached} reduceMotion={reduceMotion} />
      ))}
    </div>
  )
}

function Segment({
  from,
  to,
  solid,
  reached,
  reduceMotion,
}: {
  from: number
  to: number
  solid: number
  reached: number
  reduceMotion: boolean
}) {
  const span = to - from
  const local = (at: number) => (span <= 0 ? (at >= to ? 1 : 0) : Math.min(Math.max((at - from) / span, 0), 1))
  const fill = cn(
    "absolute inset-0 origin-left",
    // BAR from motion-presets, typed out: Tailwind only sees whole class names.
    !reduceMotion && "transition-transform duration-300 ease-[cubic-bezier(0.77,0,0.175,1)]"
  )
  return (
    <div className="relative min-w-px overflow-hidden bg-muted" style={{ flex: `${round(span)} 1 0%` }}>
      <div className={cn(fill, "bg-primary/25")} style={{ transform: `scaleX(${round(local(reached))})` }} />
      <div className={cn(fill, "bg-primary")} style={{ transform: `scaleX(${round(local(solid))})` }} />
    </div>
  )
}

/** The cliff's date above the bar, kept inside it at either end. */
function CliffLabel({ at, passed, children }: { at: number; passed: boolean; children: React.ReactNode }) {
  const percent = round(at * 100)
  return (
    <div dir="ltr" className="relative mb-2 h-4 text-xs leading-4 tabular-nums">
      <span
        dir="auto"
        className={cn("absolute whitespace-nowrap", passed ? "text-muted-foreground" : "font-medium text-foreground")}
        style={{ left: `${percent}%`, transform: `translateX(-${percent}%)` }}
      >
        {children}
      </span>
    </div>
  )
}

/** Same heights as the schedule, so nothing moves when it fills in. */
function Placeholder({
  hasCliff,
  hasButton,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & { hasCliff: boolean; hasButton: boolean }) {
  return (
    <div {...props} aria-busy className={cn("relative w-full", className)}>
      <span className="sr-only">Loading vesting schedule</span>
      <div aria-hidden>
        <div className="rounded-2xl bg-muted/60 px-4 py-3.5">
          <div className="flex h-5 items-center">
            <Bar className="h-3.5 w-20" />
          </div>
          <div className="mt-1 flex h-10 items-center justify-between gap-3">
            <Bar className="h-8 w-36" />
            <Bar className="size-7 rounded-full" />
          </div>
          <div className="mt-1.5 flex h-5 items-center">
            <Bar className="h-3 w-40" />
          </div>
        </div>
        <div className="px-4 pt-4">
          {hasCliff && (
            // On the left in every language, like the cliff's label.
            <div dir="ltr" className="mb-2 flex h-4 items-center">
              <Bar className="ml-[20%] h-3 w-24" />
            </div>
          )}
          <Bar className="h-2 w-full rounded-4xl" />
          <div className="mt-2 flex h-4 items-center justify-between">
            <Bar className="h-3 w-16" />
            <Bar className="h-3 w-16" />
          </div>
          <div className="mt-4 mb-3.5 flex gap-2.5">
            <Bar className="size-4 rounded-full" />
            <div className="flex-1">
              <div className="flex h-5 items-center">
                <Bar className="h-3.5 w-36" />
              </div>
              <div className="flex h-5 items-center">
                <Bar className="h-3 w-28" />
              </div>
            </div>
          </div>
        </div>
        {hasButton && <div className="h-14 rounded-2xl bg-muted" />}
      </div>
    </div>
  )
}

/** A placeholder bar. It pulses only for people who haven't asked for less motion. */
function Bar({ className }: { className?: string }) {
  return <div className={cn("rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", className)} />
}

function ClockIcon({ done }: { done: boolean }) {
  return (
    <svg
      className={cn("mt-0.5 size-4 shrink-0", done ? "text-positive" : "text-muted-foreground")}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      {done ? <path d="M8 12.5l2.75 2.75L16 9.5" /> : <path d="M12 7v5l3 2" />}
    </svg>
  )
}

function Check({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      className="size-5 shrink-0"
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
