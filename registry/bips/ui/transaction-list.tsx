"use client"

import * as React from "react"
import { AnimatePresence, motion, type Variants } from "motion/react"

import { cn } from "@/lib/utils"
import { formatAmount } from "@/registry/bips/lib/crypto-format"
import {
  FADE_OUT,
  REVEAL,
  REVEAL_OUT,
  SPIN_DURATION,
  usePrefersReducedMotion,
} from "@/registry/bips/lib/motion-presets"
import { formatMoney, sumMoney } from "@/registry/bips/lib/payment-format"

export interface Transaction {
  /** Stable id: rows are matched by it when the list updates. */
  id: string
  /** Who the money went to or came from: "Blue Bottle Coffee", "Mara Okafor". */
  title: string
  /** A second line: a category, a note or a reference. */
  description?: string
  /** Signed decimal string in `currency`: "-42.50" for money out, "1250" for money in. */
  amount: string
  /** ISO 4217 code, such as "EUR", or a token's symbol, such as "USDC". */
  currency: string
  /**
   * When it happened: a Date, an ISO string or a timestamp in milliseconds. A day without a time
   * ("2026-12-14"), as many banks send, is that day in every time zone.
   */
  date: Date | string | number
  /** Pending money is on hold; declined money never moved and stays out of day totals. Default "completed". */
  status?: "pending" | "completed" | "declined"
  /** What was spent abroad, before conversion, such as `{ amount: "-42.00", currency: "USD" }`. */
  original?: { amount: string; currency: string }
  /**
   * Money that stays yours, such as a move between two of your accounts. It has no sign and no colour, as nothing came
   * in or went out, and day totals leave it out.
   */
  internal?: boolean
  /** Logo URL. Without one, or when it fails to load, a disc with the first letter stands in. */
  logo?: string
  /** Colour of that disc, in any CSS colour format. Default: one picked from the title. */
  color?: string
  /** Your own avatar content instead, such as an ATM or transfer icon. */
  icon?: React.ReactNode
}

export interface TransactionListProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Any order: the list sorts them, newest first. */
  transactions: Transaction[]
  /** Shows placeholder rows while the first page loads. */
  loading?: boolean
  /** Makes each row a button, to open a transaction's details. */
  onTransactionClick?: (transaction: Transaction) => void
  /** Older transactions exist: shows "Show more". */
  hasMore?: boolean
  /** Loads older transactions. The button spins until the promise settles. Throw to say they couldn't be loaded. */
  onLoadMore?: () => void | Promise<void>
  /** BCP 47 locale for dates and amounts. Default "en-US". */
  locale?: string
  /** IANA time zone the days are counted in, such as "Europe/Paris". Default: the viewer's own. */
  timeZone?: string
  /** Shows each day's net total next to its date. Default true. */
  dayTotals?: boolean
  /** Shown when there are no transactions. */
  emptyMessage?: React.ReactNode
}

const LOAD_FAILED = "Couldn't load older transactions. Try again."

interface Day {
  /** The calendar day, as "2026-12-14", or "" for transactions whose date can't be read. */
  key: string
  rows: Transaction[]
  /** When the day's newest transaction happened, in milliseconds. */
  newest: number
  total?: { amount: string; currency: string }
}

/**
 * A bank statement: transactions grouped by day, newest first, each day with its net total.
 * Pending and declined money look different from money that moved, foreign spending shows
 * what it cost in its own currency, and a new transaction slides in at the top.
 */
export function TransactionList({
  transactions,
  loading = false,
  onTransactionClick,
  hasMore = false,
  onLoadMore,
  locale = "en-US",
  timeZone: timeZoneProp,
  dayTotals = true,
  emptyMessage = "No transactions yet.",
  className,
  ref,
  ...props
}: TransactionListProps) {
  const viewerZone = useViewerTimeZone()
  const timeZone = timeZoneProp ?? viewerZone
  const today = useToday(timeZone)
  const reduceMotion = usePrefersReducedMotion()
  const days = React.useMemo(() => groupByDay(transactions, timeZone), [transactions, timeZone])

  // Only transactions newer than the first ones shown slide in. Older pages from "Show more"
  // simply appear below, the way a statement continues.
  const newest = days[0]?.newest
  const [baseline, setBaseline] = React.useState(newest)
  if (baseline === undefined && newest !== undefined) setBaseline(newest)
  const isNew = (time: number) => baseline !== undefined && time > baseline

  const [loadingMore, setLoadingMore] = React.useState(false)
  const [loadFailed, setLoadFailed] = React.useState(false)
  const listRef = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => listRef.current as HTMLDivElement)
  // After "Show more" from the keyboard, focus goes to the first older row once it arrives.
  const focusAfter = React.useRef<string | null>(null)

  React.useEffect(() => {
    const lastSeen = focusAfter.current
    if (!lastSeen || loadingMore) return
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-transaction]") ?? [])
    const index = rows.findIndex((row) => row.dataset.transaction === lastSeen)
    if (index === -1 || index === rows.length - 1) return
    focusAfter.current = null
    const next = rows[index + 1]
    ;(next.querySelector<HTMLElement>("button") ?? next).focus()
  })

  async function loadMore(fromKeyboard: boolean) {
    if (!onLoadMore || loadingMore) return
    const last = days[days.length - 1]?.rows.at(-1)
    if (fromKeyboard && last) focusAfter.current = last.id
    setLoadFailed(false)
    setLoadingMore(true)
    try {
      await onLoadMore()
    } catch {
      focusAfter.current = null
      setLoadFailed(true)
    } finally {
      setLoadingMore(false)
    }
  }

  const rowVariants: Variants = {
    // Under reduced motion a new row fades in at its full height.
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 },
    shown: { opacity: 1, height: "auto", transition: REVEAL },
    gone: reduceMotion ? { opacity: 0, transition: FADE_OUT } : { opacity: 0, height: 0, transition: REVEAL_OUT },
  }

  if (loading) {
    return (
      <div {...props} ref={listRef} aria-busy className={cn("@container relative w-full", className)}>
        <span className="sr-only">Loading transactions</span>
        {[3, 2].map((count, group) => (
          <div key={group} aria-hidden>
            <div className="flex h-9 items-end px-2 pb-1.5">
              <Bar className="h-3 w-20" />
            </div>
            {Array.from({ length: count }, (_, index) => (
              <div key={index} className="flex h-15 items-center gap-3 px-2">
                <Bar className="size-[40px] rounded-full" />
                <div className="flex-1">
                  <Bar className="h-3.5 w-28" />
                  <Bar className="mt-1.5 h-3 w-16" />
                </div>
                <Bar className="h-3.5 w-14" />
              </div>
            ))}
          </div>
        ))}
      </div>
    )
  }

  if (transactions.length === 0) {
    return (
      <div
        {...props}
        ref={listRef}
        className={cn("relative w-full px-2 py-8 text-center text-sm text-muted-foreground", className)}
      >
        {emptyMessage}
      </div>
    )
  }

  return (
    <div {...props} ref={listRef} className={cn("@container relative w-full", className)}>
      <AnimatePresence initial={false}>
        {days.map((day) => (
          <motion.div
            key={day.key}
            variants={rowVariants}
            initial={isNew(day.newest) ? "initial" : false}
            animate="shown"
            exit="gone"
            className="overflow-hidden"
          >
            <h3 className="flex min-h-9 flex-wrap content-end items-end gap-x-3 px-2 pb-1.5 text-[0.8125rem] font-medium text-muted-foreground">
              <span>{dayLabel(day.key, today, locale)}</span>
              {dayTotals && day.total && (
                <span className="ms-auto font-normal tabular-nums">
                  {/* Signed both ways: a day that brought money in shouldn't read like spending. */}
                  <bdi>{money(day.total.amount, day.total.currency, locale, "always")}</bdi>
                </span>
              )}
            </h3>
            <ul>
              <AnimatePresence initial={false}>
                {day.rows.map((transaction) => (
                  <motion.li
                    key={transaction.id}
                    data-transaction={transaction.id}
                    // Focusable from script only, for "Show more" to land on when rows aren't buttons.
                    tabIndex={onTransactionClick ? undefined : -1}
                    variants={rowVariants}
                    initial={isNew(readDate(transaction.date, timeZone).time) ? "initial" : false}
                    animate="shown"
                    exit="gone"
                    className="overflow-hidden rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                  >
                    <TransactionRow
                      transaction={transaction}
                      locale={locale}
                      timeZone={timeZone}
                      onClick={onTransactionClick}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </motion.div>
        ))}
      </AnimatePresence>

      {hasMore && onLoadMore && (
        <div className="mt-1 flex justify-center">
          <button
            type="button"
            aria-disabled={loadingMore || undefined}
            onClick={(event) => void loadMore(event.detail === 0)}
            className={cn(
              // The before: box makes a 44px target of it.
              "relative inline-grid h-9 cursor-pointer touch-manipulation place-items-center rounded-4xl px-3.5 text-[0.8125rem] font-medium text-muted-foreground select-none before:absolute before:-inset-1 hover:bg-accent hover:text-foreground aria-disabled:cursor-default",
              "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none"
            )}
          >
            {/* Both labels hold the width, so the button doesn't change size under the pointer. */}
            <span className={cn("col-start-1 row-start-1", loadingMore && "invisible")}>Show more</span>
            <span className={cn("col-start-1 row-start-1 inline-flex items-center gap-2", !loadingMore && "invisible")}>
              {loadingMore ? <Spinner reduceMotion={reduceMotion} /> : <span className="size-3.5" />}
              Loading
            </span>
          </button>
        </div>
      )}
      {hasMore && loadFailed && (
        <p className="mt-1 text-center text-[0.8125rem] leading-5 text-negative">{LOAD_FAILED}</p>
      )}
      <span className="sr-only" aria-live="polite">
        {loadingMore ? "Loading older transactions" : loadFailed ? LOAD_FAILED : ""}
      </span>
    </div>
  )
}

/** With room to spare the second line gets a column of its own, and the time another. */
function TransactionRow({
  transaction,
  locale,
  timeZone,
  onClick,
}: {
  transaction: Transaction
  locale: string
  timeZone: string
  onClick?: (transaction: Transaction) => void
}) {
  const { title, description, amount, currency, status = "completed", original, internal = false } = transaction
  const incoming = !internal && !amount.trim().startsWith("-") && !/^[0.\s]*$/.test(amount)
  const declined = status === "declined"
  const pending = status === "pending"
  const formatted = money(amount, currency, locale, internal ? "never" : incoming ? "always" : "auto")
  // An amount that can't be read is neither money in nor money out.
  const readable = formatted !== UNKNOWN

  const content = (
    <>
      <TransactionAvatar transaction={transaction} />
      <div className="min-w-0 flex-1 basis-24">
        <div title={title} className="truncate text-sm font-medium">
          {title}
        </div>
        {(description || status !== "completed") && (
          <div
            className={cn(
              "flex min-w-0 items-center gap-1.5 text-[0.8125rem] text-muted-foreground",
              status === "completed" && "@min-[40rem]:hidden"
            )}
          >
            {status !== "completed" && (
              <span className={cn("shrink-0", declined && "text-negative")}>{declined ? "Declined" : "Pending"}</span>
            )}
            {status !== "completed" && description && (
              <span aria-hidden className="@min-[40rem]:hidden">
                ·
              </span>
            )}
            {description && (
              <span title={description} className="min-w-0 truncate @min-[40rem]:hidden">
                {description}
              </span>
            )}
          </div>
        )}
      </div>
      <div title={description} className="hidden w-[30%] truncate text-sm text-muted-foreground @min-[40rem]:block">
        {description}
      </div>
      <div className="hidden w-16 shrink-0 text-sm text-muted-foreground tabular-nums @min-[40rem]:block">
        {timeOf(transaction.date, locale, timeZone)}
      </div>
      {/* Amounts are never cut: the title gives way, and under 6rem the amount moves below it. */}
      <div className="ms-auto shrink-0 text-end tabular-nums @min-[40rem]:min-w-32">
        <div
          className={cn(
            "text-sm font-medium whitespace-nowrap transition-colors duration-300",
            incoming && readable && !pending && !declined && "text-positive",
            (pending || declined) && "text-muted-foreground",
            declined && "line-through decoration-muted-foreground/60"
          )}
        >
          {declined && <span className="sr-only">Declined: </span>}
          {/* On its own, so the sign stays in front of the amount on a right-to-left page. */}
          <bdi>{formatted}</bdi>
        </div>
        {original && (
          <div className="text-[0.8125rem] whitespace-nowrap text-muted-foreground">
            <bdi>{money(original.amount, original.currency, locale, "never")}</bdi>
          </div>
        )}
      </div>
    </>
  )

  const rowClass = "flex min-h-15 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2.5 text-start"
  if (!onClick) return <div className={rowClass}>{content}</div>
  return (
    <button
      type="button"
      onClick={() => onClick(transaction)}
      className={cn(
        rowClass,
        "cursor-pointer touch-manipulation transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-accent active:scale-[0.99]",
        // Inside the row's edge: the list cuts off what hangs over it while rows grow in.
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
      )}
    >
      {content}
    </button>
  )
}

const UNKNOWN = "–"

/** An amount as text, or a dash for one that can't be read: one bad row shouldn't take the statement down. */
function money(amount: string, currency: string, locale: string, sign: "always" | "auto" | "never") {
  try {
    if (isCurrency(currency)) return formatMoney(amount, currency, { locale, sign })
    const size = formatAmount(amount.trim().replace(/^[+-]/, ""), { locale })
    const mark = amount.trim().startsWith("-") ? "-" : "+"
    // "<0.000001" says enough, and a sign in front of it reads as an arrow.
    const bare = sign === "never" || (sign === "auto" && mark === "+") || size.startsWith("<")
    return `${bare ? "" : mark}${size} ${currency}`
  } catch {
    return UNKNOWN
  }
}

let currencies: Set<string> | undefined

/** Whether it is a currency's code. "ETH" looks like one, and would lose all but two of its decimals. */
function isCurrency(code: string) {
  currencies ??= new Set(Intl.supportedValuesOf("currency"))
  return currencies.has(code.toUpperCase())
}

/** The merchant's logo, your icon, or a coloured disc with the first letter. */
function TransactionAvatar({ transaction }: { transaction: Transaction }) {
  const { logo, icon, title, color } = transaction
  // Remembers which URL failed, so a transaction whose logo changes gets to try again.
  const [failedLogo, setFailedLogo] = React.useState<string | null>(null)
  const showLogo = logo && logo !== failedLogo && !icon

  return (
    // In pixels, like the logos: with larger text, the room goes to the words.
    <span
      aria-hidden
      className={cn(
        "relative grid size-[40px] shrink-0 place-items-center overflow-hidden rounded-full text-[15px] font-semibold select-none",
        icon ? "bg-muted text-foreground" : !showLogo && "text-white"
      )}
      style={
        icon || showLogo
          ? undefined
          : { background: color ?? `oklch(0.62 0.13 ${hashString(title.toLowerCase()) % 360})` }
      }
    >
      {icon ??
        (showLogo ? (
          <img
            src={logo}
            alt=""
            width={40}
            height={40}
            onError={(event) => setFailedLogo(event.currentTarget.getAttribute("src"))}
            className="size-full object-cover"
          />
        ) : (
          initial(title)
        ))}
      <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-black/8 ring-inset dark:ring-white/10" />
    </span>
  )
}

function Bar({ className }: { className?: string }) {
  return <div className={cn("rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", className)} />
}

function Spinner({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={cn("size-3.5", reduceMotion ? "animate-pulse" : "animate-spin")}
      style={reduceMotion ? undefined : { animationDuration: SPIN_DURATION }}
      fill="none"
    >
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

// ─── Days ────────────────────────────────────────────────────────────────────

const dayKeyFormats = new Map<string, Intl.DateTimeFormat>()

/** The calendar day a moment falls on in a time zone, as "2026-12-14". */
function dayKey(date: Date, timeZone: string) {
  let format = dayKeyFormats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    dayKeyFormats.set(timeZone, format)
  }
  return format.format(date)
}

/** The day a transaction belongs to and its place in time. One whose date can't be read has neither. */
function readDate(date: Transaction["date"], timeZone: string): { key: string; time: number } {
  const time = new Date(date).getTime()
  if (!Number.isFinite(time)) return { key: "", time: -Infinity }
  // A day without a time is midnight UTC to JavaScript: west of London that reads as the day before.
  const day = typeof date === "string" ? /^\s*(\d{4}-\d{2}-\d{2})\s*$/.exec(date)?.[1] : undefined
  return { key: day ?? dayKey(new Date(time), timeZone), time }
}

/** "14:05", or nothing for a day sent without a time. */
function timeOf(date: Transaction["date"], locale: string, timeZone: string) {
  const time = new Date(date)
  if (Number.isNaN(time.getTime()) || (typeof date === "string" && !date.includes(":"))) return ""
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone }).format(time)
}

function groupByDay(transactions: Transaction[], timeZone: string): Day[] {
  const sorted = transactions
    .map((transaction, order) => ({ transaction, order, ...readDate(transaction.date, timeZone) }))
    // By day first: a day without a time and a moment on it belong together. Undated ones come last.
    .sort((a, b) => (a.key === b.key ? b.time - a.time || a.order - b.order : a.key < b.key ? 1 : -1))

  const days: Day[] = []
  for (const { transaction, key, time } of sorted) {
    const last = days[days.length - 1]
    if (last?.key === key) last.rows.push(transaction)
    else days.push({ key, rows: [transaction], newest: time })
  }

  for (const day of days) {
    // Money that came, went or is on hold; declined payments never left, and internal ones only changed places.
    const counted = day.rows.filter((row) => row.status !== "declined" && !row.internal)
    const currencies = new Set(counted.map((row) => row.currency))
    // A day in two currencies has no single total worth showing, nor does a pile without a day.
    if (counted.length === 0 || currencies.size > 1 || day.key === "") continue
    try {
      day.total = { amount: sumMoney(counted.map((row) => row.amount)), currency: counted[0].currency }
    } catch {
      // An amount that can't be read: no total is better than one that leaves it out.
    }
  }
  return days
}

/** "Today", "Yesterday", a weekday within the week, then the date; the year only when it isn't this one. */
function dayLabel(key: string, today: string | null, locale: string) {
  if (key === "") return "No date"
  const day = keyToUtc(key)
  if (today) {
    const daysAgo = Math.round((keyToUtc(today) - day) / 86_400_000)
    if (daysAgo === 0 || daysAgo === 1) {
      const text = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-daysAgo, "day")
      return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
    }
    if (daysAgo > 1 && daysAgo < 7) {
      return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(day)
    }
  }
  const sameYear = today ? today.slice(0, 4) === key.slice(0, 4) : false
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  }).format(day)
}

function keyToUtc(key: string) {
  const [year, month, day] = key.split("-").map(Number)
  return Date.UTC(year, month - 1, day)
}

// The server can't know the viewer's time zone or day, so it renders in UTC with full dates;
// the client then switches to its own zone and to "Today" and "Yesterday". No hydration mismatch.
const noSubscribe = () => () => {}

function useViewerTimeZone() {
  return React.useSyncExternalStore(
    noSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "UTC"
  )
}

function useToday(timeZone: string) {
  const subscribe = React.useCallback((onChange: () => void) => {
    // A list left open past midnight moves "Today" along with the clock.
    const timer = window.setInterval(onChange, 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return React.useSyncExternalStore(
    subscribe,
    () => dayKey(new Date(), timeZone),
    () => null
  )
}

/** First character of a name, kept whole when it is an emoji. */
function initial(title: string) {
  const first = Array.from(title.trim())[0]
  return first ? first.toLocaleUpperCase() : "?"
}

/** FNV-1a: small, fast and stable across runs. Not for anything security related. */
function hashString(text: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}
