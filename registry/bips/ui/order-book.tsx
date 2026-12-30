"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatUnits,
  isZeroAmount,
  parseUnits,
  toDecimalString,
} from "@/registry/bips/lib/crypto-format"
import { EASE_OUT_CSS, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

/** Everything resting at one price. */
export interface OrderBookLevel {
  /** Price in the quote token, as a decimal string: "3412.10". */
  price: string
  /** Amount at that price in the base token, as a decimal string. A size of 0 removes the level. */
  size: string
}

export type OrderBookSide = "bid" | "ask"

export interface OrderBookProps extends Omit<React.ComponentProps<"div">, "children" | "role"> {
  /** Buy orders, in any order. The book sorts them, highest price first. */
  bids: OrderBookLevel[]
  /** Sell orders, in any order. The book sorts them, lowest price first. */
  asks: OrderBookLevel[]
  /** Levels shown on each side. A side with fewer keeps its height with empty rows. Default 8. */
  rows?: number
  /** The token being traded, such as "ETH". Names the size and total columns. */
  baseSymbol?: string
  /** The token prices are in, such as "USDC". Names the price column. */
  quoteSymbol?: string
  /** The latest trade price, as a decimal string. Shown between the sides, green after a rise and red after a fall. */
  lastPrice?: string
  /** Steps the book can be grouped by, finest first, such as ["0.01", "0.1", "1", "10"]. Two or more show a picker. */
  tickSizes?: string[]
  /** The step prices are grouped by. Pass it with `onTickSizeChange` to control the grouping. */
  tickSize?: string
  /**
   * The starting step when the book keeps its own grouping. One missing from `tickSizes` joins the
   * picker, as a controlled `tickSize` does. Default: the first of `tickSizes`.
   */
  defaultTickSize?: string
  /** Called with the step picked in the grouping picker. */
  onTickSizeChange?: (tickSize: string) => void
  /**
   * Makes each row a button, to fill an order form's price. Gets the price as the row shows it,
   * as a plain decimal string ("3412.10"), and the side it was on.
   */
  onPriceClick?: (price: string, side: OrderBookSide) => void
  /** Fraction digits for sizes and totals, cut and never rounded. Default: as many as the sizes have, up to 4. */
  sizeDecimals?: number
  /** Shows placeholder rows while the first snapshot loads. */
  loading?: boolean
  /** Shown above the book, and its name for screen readers. Default "Order book". */
  label?: React.ReactNode
}

interface Level {
  /** The price as a plain decimal, whatever decimals the rows show: "3412.1". Keys the row. */
  value: string
  /** Size in units of `sizeScale` decimals. */
  size: bigint
  /** The size as a plain decimal: what the flash watches, the same whatever the scale. */
  exactSize: string
  /** Everything from the best price up to and including this one. */
  total: bigint
}

interface Book {
  /** Best price first, at most `rows` of them. */
  asks: Level[]
  bids: Level[]
  /** The deeper side's total at its last shown row: a full depth bar. */
  depth: bigint
  /** Decimals sizes are counted in. */
  sizeScale: number
  /** Most fraction digits any size has, trailing zeros aside. */
  sizeDigits: number
  /**
   * The book's own decimals: those of the best prices as given, as many as there are rows. Only the
   * levels a person can see count, so one deep in the book doesn't reformat every price.
   */
  ownDecimals: number
  /** Best ask less best bid, before grouping, and that as a percent of the mid price. */
  spread?: { value: string; percent: number }
}

/** The price button that has focus: its side, and its place counted from the spread. */
interface FocusedRow {
  node: HTMLElement
  side: OrderBookSide
  index: number
}

const ZERO = BigInt(0)
const MAX_SIZE_DIGITS = 4

// One grid for the whole book, so every row lines up. Prices are never cut: their column grows to
// fit them and sizes and totals share the rest. Below 17rem the total column gives way, and the
// depth bars still show it.
const BOOK_GRID =
  "grid grid-cols-[minmax(max-content,1fr)_minmax(0,1fr)] gap-x-3 @min-[17rem]:grid-cols-[minmax(max-content,1fr)_minmax(0,1fr)_minmax(0,1fr)]"
const SUBGRID = "col-span-full grid grid-cols-subgrid"
const ROW = `${SUBGRID} h-6 items-center px-2`
const TOTAL_CELL = "hidden @min-[17rem]:block"
// Between the sides. Contained, so its text never widens the price column it spans.
const BAND =
  "col-span-full my-1 flex h-9 items-center justify-between rounded-xl bg-muted/60 px-2 [contain:inline-size]"

const FLASH_KEYFRAMES: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }]
const FLASH_TIMING: KeyframeAnimationOptions = { duration: 700, easing: EASE_OUT_CSS }

/**
 * A market's live bids and asks around the spread, with the depth behind each price as a bar.
 * Prices group into steps exactly, a size that changes flashes without moving anything, and
 * with `onPriceClick` a row fills an order form's price.
 */
export function OrderBook({
  bids,
  asks,
  rows: rowsProp = 8,
  baseSymbol,
  quoteSymbol,
  lastPrice,
  tickSizes = [],
  tickSize: tickSizeProp,
  defaultTickSize,
  onTickSizeChange,
  onPriceClick,
  sizeDecimals,
  loading = false,
  label = "Order book",
  className,
  ref,
  ...props
}: OrderBookProps) {
  const labelId = `order-book-${React.useId().replace(/[^\w-]/g, "")}`
  const reduceMotion = usePrefersReducedMotion()
  const rows = Number.isFinite(rowsProp) ? Math.max(1, Math.floor(rowsProp)) : 8

  const [ownTick, setOwnTick] = React.useState(defaultTickSize)
  // Left to itself, the book keeps a step from the list, or the default it was given: a new market's
  // list starts on its first.
  const tickSize =
    tickSizeProp ??
    (ownTick !== undefined && (tickSizes.length === 0 || ownTick === defaultTickSize || tickSizes.includes(ownTick))
      ? ownTick
      : tickSizes[0])
  const tick = validTick(tickSize)

  const book = React.useMemo(() => buildBook(bids, asks, tick, rows), [bids, asks, tick, rows])
  const last = cleanDecimal(lastPrice)

  const [market, setMarket] = React.useState({ baseSymbol, quoteSymbol })
  const [sizeDigits, setSizeDigits] = React.useState(book.sizeDigits)
  const [priceDigits, setPriceDigits] = React.useState(book.ownDecimals)
  const [seenLast, setSeenLast] = React.useState(last)
  const [trend, setTrend] = React.useState<"up" | "down" | null>(null)
  if (market.baseSymbol !== baseSymbol || market.quoteSymbol !== quoteSymbol) {
    // A new market starts afresh: its own step and decimals, and no move measured from the last
    // market's price.
    setMarket({ baseSymbol, quoteSymbol })
    setOwnTick(defaultTickSize)
    setSizeDigits(book.sizeDigits)
    setPriceDigits(book.ownDecimals)
    setSeenLast(last)
    setTrend(null)
  } else {
    // Decimals only ever grow, so a column doesn't change format each time a round size or price
    // arrives: a book in cents keeps showing 3,411.90 when every price on screen ends in 0.
    if (book.sizeDigits > sizeDigits) setSizeDigits(book.sizeDigits)
    if (book.ownDecimals > priceDigits) setPriceDigits(book.ownDecimals)
    if (last !== seenLast) {
      setSeenLast(last)
      const order = last !== undefined && seenLast !== undefined ? compareAmounts(last, seenLast) : 0
      // An unchanged trade keeps the colour of the last move, as on every exchange.
      if (last === undefined) setTrend(null)
      else if (order !== 0) setTrend(order > 0 ? "up" : "down")
    }
  }
  const shownSizeDecimals = sizeDecimals ?? Math.min(sizeDigits, MAX_SIZE_DIGITS)
  // The rows show the step's decimals, or the book's own without one. The spread and the last
  // price always show the book's own: grouping changes the rows, not what a trade cost.
  const priceDecimals = tick ? significantDigits(tick) : priceDigits

  const rootRef = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => rootRef.current as HTMLDivElement)
  const focusedRow = React.useRef<FocusedRow | null>(null)

  // A row whose level leaves the book takes the focus with it, down to the page's body. Put it on the
  // row now in the same place on that side, or the nearest one, so a keyboard user keeps their place.
  React.useLayoutEffect(() => {
    const row = focusedRow.current
    const root = rootRef.current
    if (!root) return
    // Before the focus moves: a row taken away can be what Tab stopped at.
    setTabStop(root)
    if (!row) return
    if (row.node.isConnected) {
      // Still there: note where it sits now, for the update that takes it away.
      row.index = Math.max(sideButtons(root, row.side).indexOf(row.node), 0)
      return
    }
    focusedRow.current = null
    const active = document.activeElement
    if (active && active !== document.body) return
    const same = sideButtons(root, row.side)
    const target =
      same.length > 0
        ? same[Math.min(row.index, same.length - 1)]
        : sideButtons(root, row.side === "ask" ? "bid" : "ask")[0]
    target?.focus()
  })

  // Which row has the focus, from the focus events of the whole book.
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const onFocusIn = (event: FocusEvent) => {
      const node = event.target
      if (!(node instanceof HTMLElement) || !node.hasAttribute("data-price-button")) return
      const side = node.closest<HTMLElement>("[data-side]")?.dataset.side
      if (side !== "ask" && side !== "bid") return
      setTabStop(root, node)
      focusedRow.current = { node, side, index: Math.max(sideButtons(root, side).indexOf(node), 0) }
    }
    const onFocusOut = (event: FocusEvent) => {
      const row = focusedRow.current
      if (!row || event.target !== row.node) return
      // On to another row, which notes itself, or out of the book.
      if (event.relatedTarget) {
        focusedRow.current = null
        return
      }
      // Down to the body: a click outside the book, or the row taken away, which some browsers report
      // as a blur. Once the update is done, a row taken away is off the page; a click outside leaves it.
      queueMicrotask(() => {
        if (focusedRow.current === row && row.node.isConnected && document.activeElement !== row.node) {
          focusedRow.current = null
        }
      })
    }
    root.addEventListener("focusin", onFocusIn)
    root.addEventListener("focusout", onFocusOut)
    return () => {
      root.removeEventListener("focusin", onFocusIn)
      root.removeEventListener("focusout", onFocusOut)
    }
  }, [])

  const formatSize = (units: bigint) =>
    formatAmount(formatUnits(units, book.sizeScale), {
      maximumFractionDigits: shownSizeDecimals,
      minimumFractionDigits: shownSizeDecimals,
      compact: true,
    })

  const ticks = tickSize !== undefined && !tickSizes.includes(tickSize) ? [...tickSizes, tickSize] : tickSizes
  const showTicks = ticks.length > 1
  const sideProps = {
    rows,
    depth: book.depth,
    baseSymbol,
    quoteSymbol,
    onPriceClick,
    formatSize,
    priceDecimals,
    reduceMotion,
  }
  const empty = book.asks.length === 0 && book.bids.length === 0

  return (
    <div
      {...props}
      ref={rootRef}
      role="group"
      aria-labelledby={label ? labelId : props["aria-labelledby"]}
      aria-label={label ? undefined : (props["aria-label"] ?? "Order book")}
      aria-busy={loading || undefined}
      data-order-book=""
      className={cn("@container relative w-full", className)}
    >
      {(label || showTicks) && (
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 ps-2 pe-1">
          {label ? (
            <div id={labelId} className="min-w-0 truncate text-sm font-medium">
              {label}
            </div>
          ) : (
            <span />
          )}
          {showTicks && (
            <TickPicker
              ticks={ticks}
              value={tickSize ?? ticks[0]}
              onChange={(next) => {
                if (tickSizeProp === undefined) setOwnTick(next)
                onTickSizeChange?.(next)
              }}
            />
          )}
        </div>
      )}

      <div className={BOOK_GRID}>
        {/* Each row says what its numbers are, so screen readers skip these. */}
        <div
          aria-hidden
          className={cn(ROW, "h-auto min-h-6 items-end py-1 text-[0.6875rem] leading-4 text-muted-foreground")}
        >
          <ColumnHeader name="Price" symbol={quoteSymbol} />
          <ColumnHeader name="Size" symbol={baseSymbol} className="text-end" />
          <ColumnHeader name="Total" symbol={baseSymbol} className={cn("text-end", TOTAL_CELL)} />
        </div>

        {loading ? (
          <>
            <span className="sr-only">Loading order book</span>
            <PlaceholderRows count={rows} />
            <div aria-hidden className={BAND}>
              <Bar className="h-3.5 w-16" />
              <Bar className="h-3 w-24" />
            </div>
            <PlaceholderRows count={rows} />
          </>
        ) : (
          <>
            {/* Regrouping redraws the rows from scratch: nothing should slide from one grouping to the next. */}
            <Side key={`ask-${tick ?? ""}`} side="ask" levels={book.asks} {...sideProps} />
            <div className={cn(BAND, "gap-3 tabular-nums")}>
              {last !== undefined ? (
                <span
                  className={cn(
                    "flex shrink-0 items-center gap-0.5 text-sm font-semibold",
                    trend === "up" ? "text-positive" : trend === "down" ? "text-negative" : "text-foreground"
                  )}
                >
                  <span className="sr-only">Last price </span>
                  {formatBookPrice(
                    last,
                    Math.max(priceDigits, significantDigits(last), Math.min(fractionDigits(last), 2))
                  )}
                  <TrendIcon trend={trend} />
                  {trend && <span className="sr-only">, {trend}</span>}
                </span>
              ) : (
                <span className="shrink-0 text-xs text-muted-foreground">{empty ? "No orders yet" : "Spread"}</span>
              )}
              {/* Without room beside the spread, the percent wraps onto a second line that is clipped away.
                  Narrower still, as with large text on a phone, the last price stands alone. */}
              <span className="hidden h-9 min-w-0 flex-1 flex-wrap justify-end overflow-hidden text-xs leading-9 whitespace-nowrap text-muted-foreground @min-[10rem]:flex">
                {/* Short of room, the word gives way before the value does. */}
                <span className="flex max-w-full min-w-0">
                  {last !== undefined && <span className="min-w-0 truncate">{"Spread "}</span>}
                  <span className="font-medium text-foreground">
                    {book.spread ? formatBookPrice(book.spread.value, priceDigits) : "–"}
                  </span>
                </span>
                {book.spread && <span>{`\u00a0(${formatSpreadPercent(book.spread.percent)})`}</span>}
              </span>
            </div>
            <Side key={`bid-${tick ?? ""}`} side="bid" levels={book.bids} {...sideProps} />
          </>
        )}
      </div>
    </div>
  )
}

/**
 * Merges levels into steps of `tickSize`, best price first. Bids round down to the step and asks
 * round up, so a grouped price is never better than the orders in it; sizes add up exactly. A bid
 * below one step would round down to a price of 0, and is left out. Without a step, levels at the
 * same price merge. Prices come back with the step's decimals.
 */
export function groupLevels(levels: OrderBookLevel[], side: OrderBookSide, tickSize?: string): OrderBookLevel[] {
  const clean = cleanLevels(levels)
  const tick = validTick(tickSize)
  const priceScale = Math.max(
    tick ? fractionDigits(tick) : 0,
    maxOf(clean, (level) => fractionDigits(level.price))
  )
  const sizeScale = maxOf(clean, (level) => fractionDigits(level.size))
  const decimals = tick ? significantDigits(tick) : maxOf(clean, (level) => significantDigits(level.price))
  return group(clean, side, tick, priceScale, sizeScale).map((bucket) => ({
    price: padFraction(bucket.value, decimals),
    size: formatUnits(bucket.size, sizeScale),
  }))
}

interface SideProps {
  side: OrderBookSide
  levels: Level[]
  rows: number
  depth: bigint
  baseSymbol?: string
  quoteSymbol?: string
  onPriceClick?: (price: string, side: OrderBookSide) => void
  formatSize: (units: bigint) => string
  /** Fraction digits every price on the rows shows. */
  priceDecimals: number
  reduceMotion: boolean
}

/** One side, best price nearest the spread. Missing levels leave empty rows on the far side. */
function Side({ side, levels, rows, depth, formatSize, priceDecimals, ...rowProps }: SideProps) {
  const name = side === "ask" ? "Asks" : "Bids"
  const spacers = Array.from({ length: Math.max(rows - levels.length, 0) }, (_, index) => (
    <div key={index} aria-hidden data-empty="" className="col-span-full h-6" />
  ))
  const list =
    levels.length > 0 ? (
      <ul aria-label={name} className={SUBGRID}>
        {(side === "ask" ? [...levels].reverse() : levels).map((level) => (
          <LevelRow
            key={level.value}
            side={side}
            price={padFraction(level.value, priceDecimals)}
            size={level.exactSize}
            priceText={formatBookPrice(level.value, priceDecimals)}
            sizeText={formatSize(level.size)}
            totalText={formatSize(level.total)}
            depth={ratio(level.total, depth)}
            {...rowProps}
          />
        ))}
      </ul>
    ) : (
      <span className="sr-only">No {name.toLowerCase()}</span>
    )

  return (
    <div data-side={side} className={SUBGRID}>
      {side === "ask" && spacers}
      {list}
      {side === "bid" && spacers}
    </div>
  )
}

interface LevelRowProps {
  side: OrderBookSide
  price: string
  /** The size as a plain decimal: a change flashes the row. */
  size: string
  priceText: string
  sizeText: string
  totalText: string
  /** Share of the deeper side's total, from 0 to 1. */
  depth: number
  baseSymbol?: string
  quoteSymbol?: string
  onPriceClick?: (price: string, side: OrderBookSide) => void
  /** Under reduced motion a changed size shows without the flash. */
  reduceMotion: boolean
}

function LevelRow({
  side,
  price,
  size,
  priceText,
  sizeText,
  totalText,
  depth,
  baseSymbol,
  quoteSymbol,
  onPriceClick,
  reduceMotion,
}: LevelRowProps) {
  const flashRef = React.useRef<HTMLSpanElement>(null)
  // Starts at the first size, so a row that just appeared (or mounted twice in Strict Mode) stays still.
  const seenSize = React.useRef(size)

  React.useEffect(() => {
    if (seenSize.current === size) return
    seenSize.current = size
    // Rows flash several times a second in a busy book: too much for someone who asked for less motion.
    if (reduceMotion) return
    const node = flashRef.current
    // A fade in place, and no layout: rows never move for a flash. jsdom has no animate().
    if (node && typeof node.animate === "function") node.animate(FLASH_KEYFRAMES, FLASH_TIMING)
  }, [size, reduceMotion])

  const bid = side === "bid"
  const content = (
    <>
      <span
        aria-hidden
        data-depth-bar=""
        className={cn(
          "pointer-events-none absolute inset-0 origin-right rtl:origin-left",
          "transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
          bid ? "bg-positive/10 dark:bg-positive/12" : "bg-negative/10 dark:bg-negative/12"
        )}
        style={{ transform: `scaleX(${depth})` }}
      />
      <span
        ref={flashRef}
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 opacity-0",
          bid ? "bg-positive/20 dark:bg-positive/18" : "bg-negative/20 dark:bg-negative/18"
        )}
      />
      {/* Each cell ends with its unit and a comma for screen readers: the row reads as one sentence. */}
      <span className={cn("relative truncate text-start", bid ? "text-positive" : "text-negative")}>
        {priceText}
        <span className="sr-only">{quoteSymbol ? ` ${quoteSymbol},` : ","}</span>
      </span>
      <span className="relative truncate text-end">
        {sizeText}
        <span className="sr-only">{baseSymbol ? ` ${baseSymbol},` : ","}</span>
      </span>
      <span className={cn("relative truncate text-end text-muted-foreground", TOTAL_CELL)}>
        <span className="sr-only">total </span>
        {totalText}
        {baseSymbol && <span className="sr-only"> {baseSymbol}</span>}
      </span>
    </>
  )

  const rowClass = cn(ROW, "relative text-xs tabular-nums")
  if (!onPriceClick) {
    return (
      <li data-level="" className={rowClass}>
        {content}
      </li>
    )
  }
  return (
    <li data-level="" className={SUBGRID}>
      <button
        type="button"
        data-price-button=""
        // One stop for Tab in the whole book, moved by `setTabStop`; the arrow keys do the rest.
        tabIndex={-1}
        onClick={() => onPriceClick(price, side)}
        onKeyDown={moveFocus}
        className={cn(
          rowClass,
          "cursor-pointer touch-manipulation rounded-md select-none hover:bg-accent active:bg-muted",
          "transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
          // Above its neighbours, so the next row's bar doesn't cover the ring.
          "focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        )}
      >
        {content}
      </button>
    </li>
  )
}

/** Up and down move between the rows, across the spread, and Home and End go to the first and the last. */
function moveFocus(event: React.KeyboardEvent<HTMLButtonElement>) {
  const root = event.currentTarget.closest("[data-order-book]")
  const buttons = Array.from(root?.querySelectorAll<HTMLButtonElement>("[data-price-button]") ?? [])
  const at = buttons.indexOf(event.currentTarget)
  const targets: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }
  const next = buttons[targets[event.key] ?? -1]
  if (!next) return
  event.preventDefault()
  next.focus()
}

/**
 * Lets Tab stop at one row, so it takes one press to pass the book: the row given, or the one it
 * stopped at before while that is still there, or the best price.
 */
function setTabStop(root: HTMLElement, row?: HTMLElement) {
  const stop =
    row ??
    root.querySelector<HTMLElement>('[data-price-button][tabindex="0"]') ??
    sideButtons(root, "ask")[0] ??
    sideButtons(root, "bid")[0]
  for (const button of root.querySelectorAll<HTMLElement>("[data-price-button]")) {
    const tabIndex = button === stop ? 0 : -1
    if (button.tabIndex !== tabIndex) button.tabIndex = tabIndex
  }
}

/** A side's price buttons, best price first: asks run up from the spread, so theirs turn around. */
function sideButtons(root: HTMLElement, side: OrderBookSide) {
  const buttons = Array.from(root.querySelectorAll<HTMLElement>(`[data-side="${side}"] [data-price-button]`))
  return side === "ask" ? buttons.reverse() : buttons
}

function TickPicker({ ticks, value, onChange }: { ticks: string[]; value: string; onChange: (tick: string) => void }) {
  return (
    // A native select: any number of steps fits, and phones open their own picker.
    <div className="relative inline-flex shrink-0 items-center">
      <select
        aria-label="Group prices by"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          // 16px on touch screens, or iOS zooms the page when the picker opens.
          "h-7 cursor-pointer appearance-none rounded-4xl bg-muted ps-3 pe-7 text-xs font-medium tabular-nums pointer-coarse:text-base",
          "transition-colors duration-150 hover:bg-accent dark:[color-scheme:dark]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        )}
      >
        {ticks.map((tick) => (
          <option key={tick} value={tick}>
            {formatTick(tick)}
          </option>
        ))}
      </select>
      <ChevronIcon />
    </div>
  )
}

function ColumnHeader({ name, symbol, className }: { name: string; symbol?: string; className?: string }) {
  return (
    // Contained, so a long symbol never widens the price column: it takes its own line, and is cut only past that.
    <span title={symbol && `${name} (${symbol})`} className={cn("[contain:inline-size]", className)}>
      {name} {symbol && <span className="inline-block max-w-full truncate align-bottom">({symbol})</span>}
    </span>
  )
}

function PlaceholderRows({ count }: { count: number }) {
  return (
    <div aria-hidden className={SUBGRID}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={ROW}>
          <Bar className={cn("h-3", index % 3 === 1 ? "w-12" : "w-14")} />
          <Bar className={cn("ms-auto h-3", index % 2 === 0 ? "w-10" : "w-8")} />
          <Bar className={cn("ms-auto h-3 w-12", TOTAL_CELL)} />
        </div>
      ))}
    </div>
  )
}

/** A placeholder bar. It pulses only for people who haven't asked for less motion. */
function Bar({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("block rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", className)} />
  )
}

function TrendIcon({ trend }: { trend: "up" | "down" | null }) {
  // Always drawn, invisible without a trend, so the first move doesn't push anything aside.
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-3.5 shrink-0", !trend && "invisible")}
    >
      <path d={trend === "down" ? "M12 5v14M19 12l-7 7-7-7" : "M12 19V5M5 12l7-7 7 7"} />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="pointer-events-none absolute end-2.5 size-3 text-muted-foreground"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

// ─── Maths ───────────────────────────────────────────────────────────────────

/** Every level as an exact decimal, without the ones a feed can't mean: no price, no size, not a number. */
function cleanLevels(levels: OrderBookLevel[]): OrderBookLevel[] {
  const clean: OrderBookLevel[] = []
  for (const level of levels) {
    const price = cleanDecimal(level.price)
    const size = cleanDecimal(level.size)
    if (price !== undefined && size !== undefined) clean.push({ price, size })
  }
  return clean
}

/** A positive decimal string, or undefined for anything else. */
function cleanDecimal(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  try {
    const decimal = toDecimalString(value)
    return decimal.startsWith("-") || isZeroAmount(decimal) ? undefined : decimal
  } catch {
    return undefined
  }
}

function validTick(tick: string | undefined) {
  return cleanDecimal(tick)
}

function buildBook(bids: OrderBookLevel[], asks: OrderBookLevel[], tick: string | undefined, rows: number): Book {
  const cleanBids = cleanLevels(bids)
  const cleanAsks = cleanLevels(asks)
  const all = cleanBids.concat(cleanAsks)

  // One scale for both sides, so prices compare across the spread and totals across the bars.
  const priceScale = Math.max(
    tick ? fractionDigits(tick) : 0,
    maxOf(all, (level) => fractionDigits(level.price))
  )
  const sizeScale = maxOf(all, (level) => fractionDigits(level.size))

  // The best prices as given, as many as there are rows: their decimals are the book's own.
  const ownAsks = group(cleanAsks, "ask", undefined, priceScale, sizeScale).slice(0, rows)
  const ownBids = group(cleanBids, "bid", undefined, priceScale, sizeScale).slice(0, rows)
  const ownDecimals = maxOf(ownAsks.concat(ownBids), (bucket) => significantDigits(bucket.value))

  const withTotals = (buckets: Bucket[]): Level[] => {
    let total = ZERO
    return buckets.slice(0, rows).map((bucket) => {
      total += bucket.size
      return {
        value: bucket.value,
        size: bucket.size,
        exactSize: formatUnits(bucket.size, sizeScale),
        total,
      }
    })
  }
  const groupedAsks = withTotals(tick ? group(cleanAsks, "ask", tick, priceScale, sizeScale) : ownAsks)
  const groupedBids = withTotals(tick ? group(cleanBids, "bid", tick, priceScale, sizeScale) : ownBids)
  const askDepth = groupedAsks.length > 0 ? groupedAsks[groupedAsks.length - 1].total : ZERO
  const bidDepth = groupedBids.length > 0 ? groupedBids[groupedBids.length - 1].total : ZERO

  // The spread from the prices as given: grouping widens what the rows show, not what crossing costs.
  let spread: Book["spread"]
  if (ownAsks.length > 0 && ownBids.length > 0) {
    const bestAsk = ownAsks[0].units
    const bestBid = ownBids[0].units
    const value = bestAsk - bestBid
    // Of the mid price, in hundred-millionths of a percent, through an integer first.
    const precision = BigInt(10) ** BigInt(8)
    const percent = Number((value * BigInt(200) * precision) / (bestAsk + bestBid)) / Number(precision)
    spread = { value: formatUnits(value, priceScale), percent }
  }

  return {
    asks: groupedAsks,
    bids: groupedBids,
    depth: askDepth > bidDepth ? askDepth : bidDepth,
    sizeScale,
    sizeDigits: maxOf(all, (level) => significantDigits(level.size)),
    ownDecimals,
    spread,
  }
}

/** Orders merged at one price. */
interface Bucket {
  /** The price in units of `priceScale` decimals. */
  units: bigint
  /** The price as a plain decimal: "3412.1". */
  value: string
  /** Everything at that price, in units of `sizeScale` decimals. */
  size: bigint
}

function group(
  levels: OrderBookLevel[],
  side: OrderBookSide,
  tick: string | undefined,
  priceScale: number,
  sizeScale: number
): Bucket[] {
  const step = tick ? parseUnits(tick, priceScale) : BigInt(1)
  const buckets = new Map<bigint, bigint>()
  for (const level of levels) {
    const units = parseUnits(level.price, priceScale)
    const rest = units % step
    // Bids round down and asks round up: a grouped price is never better than its orders.
    const bucket = rest === ZERO ? units : side === "bid" ? units - rest : units - rest + step
    // A bid below one step would round down to 0: no price anyone sells at, so it is left out.
    if (bucket === ZERO) continue
    buckets.set(bucket, (buckets.get(bucket) ?? ZERO) + parseUnits(level.size, sizeScale))
  }
  return Array.from(buckets.keys())
    .sort((a, b) => (a === b ? 0 : a < b === (side === "ask") ? -1 : 1))
    .map((units) => ({ units, value: formatUnits(units, priceScale), size: buckets.get(units) ?? ZERO }))
}

/** `part ÷ whole` from 0 to 1, in integers until the last step. A bar's scale may be a float; an amount may not. */
function ratio(part: bigint, whole: bigint) {
  if (whole <= ZERO) return 0
  const scale = BigInt(10000)
  return Number((part * scale) / whole) / 10000
}

function fractionDigits(decimal: string) {
  return decimal.split(".")[1]?.length ?? 0
}

/** Fraction digits without trailing zeros: some feeds send "3412.10000000". */
function significantDigits(decimal: string) {
  return decimal.split(".")[1]?.replace(/0+$/, "").length ?? 0
}

function padFraction(decimal: string, decimals: number) {
  const [whole, fraction = ""] = decimal.split(".")
  return decimals > 0 ? `${whole}.${fraction.padEnd(decimals, "0")}` : whole
}

function maxOf<T>(items: T[], read: (item: T) => number) {
  let max = 0
  for (const item of items) max = Math.max(max, read(item))
  return max
}

/** A price with exactly `decimals` fraction digits, padded or cut, never rounded. */
function formatBookPrice(price: string, decimals: number) {
  return formatAmount(price, { maximumFractionDigits: decimals, minimumFractionDigits: decimals })
}

function formatTick(tick: string) {
  const decimal = cleanDecimal(tick)
  return decimal === undefined ? tick : formatAmount(decimal, { maximumFractionDigits: significantDigits(decimal) })
}

/**
 * A spread is a sliver of the price on a busy market, so under 1% it keeps two significant
 * digits (0.0029%) instead of reading 0.00%. Digits are cut, never rounded up.
 */
function formatSpreadPercent(percent: number) {
  // `roundingMode` is typed only from ES2023; some app templates stop at ES2022.
  const options: Intl.NumberFormatOptions & { roundingMode?: "trunc" } =
    Math.abs(percent) < 1
      ? { style: "percent", maximumSignificantDigits: 2, roundingMode: "trunc" }
      : { style: "percent", maximumFractionDigits: 2, roundingMode: "trunc" }
  return new Intl.NumberFormat("en-US", options).format(percent / 100)
}
