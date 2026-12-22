"use client"

import * as React from "react"
import { flushSync } from "react-dom"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatPercent,
  formatPrice,
  formatUnits,
  isZeroAmount,
  parseUnits,
} from "@/registry/bips/lib/crypto-format"
import { fromKeyboard, revealMotion, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { AmountInput } from "@/registry/bips/ui/amount-input"
import { LeverageSlider } from "@/registry/bips/ui/leverage-slider"
import { MoneyInput } from "@/registry/bips/ui/money-input"
import { OrderBook, type OrderBookLevel } from "@/registry/bips/ui/order-book"
import { PositionCard, positionPnl, type Position } from "@/registry/bips/ui/position-card"
import { PriceChart, type PricePoint } from "@/registry/bips/ui/price-chart"
import { SegmentedControl } from "@/registry/bips/ui/segmented-control"
import { TokenIcon, type Token } from "@/registry/bips/ui/token-icon"

export interface TradePageProps extends Omit<React.ComponentProps<"main">, "children"> {
  /** The token being traded. */
  base?: Token
  /** The token margin is paid in. */
  quote?: Token
}

type Side = "long" | "short"

interface OpenPosition extends Omit<Position, "market" | "baseSymbol" | "markPrice"> {
  id: number
}

interface NewOrder {
  side: Side
  margin: string
  leverage: number
  /** The price to wait for. Without one the order is filled at the market. */
  limit?: string
}

interface Order extends NewOrder {
  id: number
  limit: string
}

const LABELS: Record<Side, string> = { long: "Long", short: "Short" }

const SIDES = [
  { value: "long", label: LABELS.long, tone: "positive" },
  { value: "short", label: LABELS.short, tone: "negative" },
] as const

const TYPES = [
  { value: "market", label: "Market" },
  { value: "limit", label: "Limit" },
] as const

const VIEWS = [
  { value: "chart", label: "Chart" },
  { value: "book", label: "Order book" },
] as const

const CARD = "rounded-[1.75rem] border bg-card text-card-foreground shadow-sm"
const BUTTON =
  "touch-manipulation select-none outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97]"

/**
 * A perpetuals exchange: the chart, the book, an order ticket and what is open. A price picked in
 * the book fills the ticket, a limit order waits for its price, and closing pays the margin back.
 */
export function TradePage({ base = BASE, quote = QUOTE, className, ...props }: TradePageProps) {
  const [{ price, balance, positions, orders, news }, dispatch] = React.useReducer(account, ACCOUNT)
  const { bids, asks, history, range, setRange, loading } = useMarket(price, dispatch)
  const [view, setView] = React.useState<(typeof VIEWS)[number]["value"]>("chart")
  const [limit, setLimit] = React.useState<string>()
  const [instant, setInstant] = React.useState(false)
  const positionsHeading = React.useRef<HTMLHeadingElement>(null)
  const mark = price.toFixed(2)

  function pickLimit(next: string | undefined) {
    setInstant(fromKeyboard())
    setLimit(next)
  }

  /** For a button that leaves with its row: if it still has the focus, that goes to the section's title. */
  function dismiss(event: AccountEvent) {
    const heading = positionsHeading.current
    const inside = heading?.parentElement?.contains(document.activeElement)
    flushSync(() => dispatch(event))
    if (inside && document.activeElement === document.body) heading?.focus({ preventScroll: true })
  }

  return (
    <main {...props} className={cn("min-h-dvh bg-background text-foreground", className)}>
      <div className="mx-auto w-full max-w-[90rem] px-4 pt-4 pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-6 lg:pt-5">
        <header className="flex flex-wrap items-center gap-x-8 gap-y-3 px-1">
          <div className="flex items-center gap-3">
            <TokenIcon token={base} size={36} />
            <div>
              <h1 className="text-base leading-5 font-semibold">{base.symbol}-PERP</h1>
              <p className="text-[0.8125rem] leading-5 text-muted-foreground">{base.name} perpetual</p>
            </div>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[0.8125rem] tabular-nums">
            {marketStats(price).map((stat) => (
              <div key={stat.label} className="flex gap-1.5 sm:block">
                <dt className="leading-5 text-muted-foreground">{stat.label}</dt>
                <dd className={cn("leading-5 font-medium", stat.className)}>
                  <bdi>{stat.value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <SegmentedControl
            options={VIEWS}
            value={view}
            onValueChange={setView}
            size="sm"
            aria-label="View"
            className="max-lg:w-full lg:ms-auto lg:w-60 xl:hidden"
          />
        </header>

        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem] xl:grid-cols-[minmax(0,1fr)_18rem_21rem]">
          <section aria-label="Chart" className={cn(CARD, "p-5 xl:h-full", view !== "chart" && "max-xl:hidden")}>
            <PriceChart
              label="Mark price"
              data={history}
              loading={loading}
              ranges={RANGES}
              range={range}
              onRangeChange={setRange}
              plotClassName="h-56 sm:h-80 xl:h-[25.5rem]"
            />
          </section>

          <section aria-label="Order book" className={cn(CARD, "p-2 xl:h-full", view !== "book" && "max-xl:hidden")}>
            <OrderBook
              label="Order book"
              bids={bids}
              asks={asks}
              rows={8}
              baseSymbol={base.symbol}
              quoteSymbol={quote.symbol}
              lastPrice={mark}
              tickSizes={["0.5", "1", "5"]}
              onPriceClick={pickLimit}
            />
          </section>

          <section
            aria-label="New order"
            className={cn(CARD, "p-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 xl:col-start-3")}
          >
            <Ticket
              base={base}
              quote={quote}
              price={price}
              balance={balance}
              limit={limit}
              notice={
                news &&
                `${LABELS[news.side]} ${formatAmount(news.size)} ${base.symbol} ${news.what} at ${formatPrice(news.price)}`
              }
              instant={instant}
              onLimitChange={pickLimit}
              onPlace={(order) => dispatch({ type: "place", order })}
            />
          </section>

          <section aria-labelledby="trade-positions" className={cn(CARD, "p-5 xl:col-span-2")}>
            <h2
              ref={positionsHeading}
              id="trade-positions"
              tabIndex={-1}
              className="text-base font-semibold outline-none"
            >
              Positions
            </h2>
            {positions.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">Nothing open. Your next one shows here.</p>
            )}
            <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-x-8 gap-y-6 empty:hidden">
              {positions.map((position) => (
                <li key={position.id}>
                  <PositionCard
                    position={{
                      ...position,
                      market: `${base.symbol}-PERP`,
                      baseSymbol: base.symbol,
                      markPrice: mark,
                    }}
                    token={base}
                    onClose={async (share) => {
                      await wait(700)
                      const send = share === 100 ? dismiss : dispatch
                      send({ type: "close", id: position.id, share })
                    }}
                  />
                </li>
              ))}
            </ul>
            {orders.length > 0 && (
              <>
                <h3 className="mt-6 mb-1 border-t pt-4 text-sm font-semibold">Waiting for their price</h3>
                <ul className="divide-y text-sm">
                  {orders.map((order) => (
                    <li key={order.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                      <span className={cn("font-medium", order.side === "long" ? "text-positive" : "text-negative")}>
                        {LABELS[order.side]} {order.leverage}×
                      </span>
                      <span className="tabular-nums">
                        {formatAmount(sizeFor(order.margin, order.leverage, order.limit))} {base.symbol} at{" "}
                        {formatPrice(Number(order.limit))}
                      </span>
                      <button
                        type="button"
                        onClick={(event) => {
                          // The next order's button moves up under the pointer: a double-click cancels only one.
                          if (event.detail < 2) dismiss({ type: "cancel", id: order.id })
                        }}
                        className={cn(
                          "relative ms-auto min-h-9 rounded-full bg-muted px-3.5 text-[0.8125rem] font-medium before:absolute before:inset-x-0 before:-inset-y-1 hover:bg-accent",
                          BUTTON
                        )}
                      >
                        Cancel
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

interface TicketProps {
  base: Token
  quote: Token
  price: number
  balance: string
  /** The price picked in the book or typed. Undefined until then. */
  limit: string | undefined
  /** Picked with the keyboard: the price field is then there at once. */
  instant: boolean
  onLimitChange: (price: string | undefined) => void
  /** What happened last, said under the button. */
  notice: string | undefined
  onPlace: (order: NewOrder) => void
}

function Ticket({ base, quote, price, balance, limit, instant, onLimitChange, notice, onPlace }: TicketProps) {
  const reduceMotion = usePrefersReducedMotion()
  const [side, setSide] = React.useState<Side>("long")
  const [margin, setMargin] = React.useState("")
  const [leverage, setLeverage] = React.useState(10)
  const [placing, setPlacing] = React.useState(false)

  // Picking a price in the book, or typing one, is what makes it a limit order.
  const type = limit === undefined ? "market" : "limit"
  const entry = type === "limit" && Number(limit) > 0 ? limit! : price.toFixed(2)
  const hasMargin = margin !== "" && !isZeroAmount(margin)
  const tooMuch = hasMargin && compareAmounts(margin, balance) > 0
  const size = hasMargin ? sizeFor(margin, leverage, entry) : "0"
  const priced = type === "market" || Number(limit) > 0
  const ready = hasMargin && !tooMuch && priced && !isZeroAmount(size) && !placing

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!ready) return
    setPlacing(true)
    // Your order goes here.
    await wait(500)
    onPlace({ side, margin, leverage, limit })
    setMargin("")
    setPlacing(false)
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <SegmentedControl options={SIDES} value={side} onValueChange={setSide} aria-label="Side" />
      <div>
        <SegmentedControl
          options={TYPES}
          value={type}
          onValueChange={(next) => onLimitChange(next === "limit" ? price.toFixed(2) : undefined)}
          size="sm"
          aria-label="Order type"
        />
        <AnimatePresence initial={false} custom={instant}>
          {type === "limit" && (
            <motion.div {...revealMotion(reduceMotion, instant)} className="overflow-hidden">
              <MoneyInput
                label="Price"
                value={limit}
                onValueChange={(next) => onLimitChange(next)}
                currency="USD"
                hint={side === "long" ? "Fills at this price or lower" : "Fills at this price or higher"}
                className="mt-3"
              >
                <span className="text-sm font-medium text-muted-foreground">{quote.symbol}</span>
              </MoneyInput>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AmountInput
        token={{ ...quote, usdPrice: 1 }}
        label="Margin"
        balance={balance}
        balanceLabel="Available"
        value={margin}
        onValueChange={setMargin}
      />
      <div className="rounded-2xl bg-muted/60 px-4 pt-3.5 pb-3">
        <LeverageSlider
          value={leverage}
          onValueChange={setLeverage}
          max={25}
          side={side}
          markPrice={price}
          liquidationPrice={liquidationPrice(side, leverage, Number(entry))}
        />
      </div>
      <dl className="space-y-1.5 px-1 text-sm tabular-nums">
        {[
          ["Size", `${formatAmount(size)} ${base.symbol}`],
          ["Worth", formatPrice(Number(hasMargin ? margin : 0) * leverage)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      <button
        type="submit"
        aria-disabled={!ready || undefined}
        className={cn(
          "min-h-14 w-full rounded-2xl px-4 py-2 text-base font-semibold tabular-nums aria-disabled:pointer-events-none",
          BUTTON,
          !ready
            ? "bg-muted text-muted-foreground"
            : side === "long"
              ? "bg-positive text-background hover:bg-positive/90"
              : "bg-negative text-background hover:bg-negative/90"
        )}
      >
        {placing
          ? "Placing"
          : !hasMargin
            ? "Enter your margin"
            : tooMuch
              ? `Not enough ${quote.symbol}`
              : !priced
                ? "Enter a price"
                : isZeroAmount(size)
                  ? "Too small to trade"
                  : `${LABELS[side]} ${formatAmount(size)} ${base.symbol}`}
      </button>
      <p role="status" className="min-h-5 text-center text-[0.8125rem] text-pretty text-muted-foreground">
        {notice}
      </p>
    </form>
  )
}

/** Exact sums and shares. Six decimals, as USDC has. */
const DECIMALS = 6
const add = (a: string, b: string) => formatUnits(parseUnits(a, DECIMALS) + parseUnits(b, DECIMALS), DECIMALS)
const subtract = (a: string, b: string) => formatUnits(parseUnits(a, DECIMALS) - parseUnits(b, DECIMALS), DECIMALS)
const part = (amount: string, share: number) =>
  formatUnits((parseUnits(amount, DECIMALS) * BigInt(share)) / BigInt(100), DECIMALS)

/** What the margin buys at a price, cut to the exchange's smallest step of 0.0001. */
function sizeFor(margin: string, leverage: number, price: string) {
  const cost = parseUnits(price, DECIMALS)
  if (cost <= BigInt(0)) return "0"
  return formatUnits((parseUnits(margin, DECIMALS) * BigInt(leverage) * BigInt(10_000)) / cost, 4)
}

/** Where the margin left falls to what the exchange asks to keep: 0.5% here. Use your protocol's own rule. */
function liquidationPrice(side: Side, leverage: number, entry: number) {
  if (side === "short") return (entry * (1 + 1 / leverage)) / 1.005
  return leverage <= 1 ? undefined : (entry * (1 - 1 / leverage)) / 0.995
}

const reached = ({ side, limit }: Order, price: number) =>
  side === "long" ? price <= Number(limit) : price >= Number(limit)

interface Account {
  price: number
  balance: string
  positions: OpenPosition[]
  /** Limit orders waiting for their price. */
  orders: Order[]
  /** What happened last. */
  news?: { what: "opened" | "placed" | "filled" | "cancelled" | "closed"; side: Side; size: string; price: number }
  nextId: number
}

type AccountEvent =
  | { type: "price"; price: number }
  | { type: "place"; order: NewOrder }
  | { type: "cancel"; id: number }
  | { type: "close"; id: number; share: number }

function open({ id, side, margin, leverage }: Omit<Order, "limit">, entryPrice: string): OpenPosition {
  return {
    id,
    side,
    leverage,
    margin,
    entryPrice,
    size: sizeFor(margin, leverage, entryPrice),
    liquidationPrice: liquidationPrice(side, leverage, Number(entryPrice))?.toFixed(2),
  }
}

const newsOf = ({ side, margin, leverage, limit }: Order, what: "placed" | "cancelled") => ({
  what,
  side,
  size: sizeFor(margin, leverage, limit),
  price: Number(limit),
})

/** What the exchange does with each thing that happens. Yours answers for real, and sends the result. */
function account(state: Account, event: AccountEvent): Account {
  switch (event.type) {
    case "price": {
      const filled = state.orders
        .filter((order) => reached(order, event.price))
        .map((order) => open(order, order.limit))
      if (filled.length === 0) return { ...state, price: event.price }
      return {
        ...state,
        price: event.price,
        orders: state.orders.filter((order) => !filled.some((position) => position.id === order.id)),
        // After the ones already open: a card must not move under the finger closing it.
        positions: [...state.positions, ...filled],
        news: { ...filled[0], what: "filled", price: Number(filled[0].entryPrice) },
      }
    }
    case "place": {
      const { limit, ...order } = event.order
      const id = state.nextId
      const next = { ...state, nextId: id + 1, balance: subtract(state.balance, order.margin) }
      // A limit the market already beats fills at the market, which is the better price.
      if (limit === undefined || reached({ ...order, id, limit }, state.price)) {
        const position = open({ ...order, id }, state.price.toFixed(2))
        return {
          ...next,
          positions: [...state.positions, position],
          news: { ...position, what: "opened", price: state.price },
        }
      }
      return {
        ...next,
        orders: [{ ...order, id, limit }, ...state.orders],
        news: newsOf({ ...order, id, limit }, "placed"),
      }
    }
    case "cancel": {
      // It can fill while the finger is on its way to the button.
      const order = state.orders.find((option) => option.id === event.id)
      if (!order) return state
      return {
        ...state,
        balance: add(state.balance, order.margin),
        orders: state.orders.filter((option) => option !== order),
        news: newsOf(order, "cancelled"),
      }
    }
    case "close": {
      const position = state.positions.find((option) => option.id === event.id)
      if (!position) return state
      const { size, margin, funding } = position
      const { pnl } = positionPnl({ ...position, markPrice: state.price.toFixed(2) })
      const paidBack = add(part(margin, event.share), part(pnl, event.share))
      const rest = {
        ...position,
        size: subtract(size, part(size, event.share)),
        margin: subtract(margin, part(margin, event.share)),
        funding: funding && subtract(funding, part(funding, event.share)),
      }
      return {
        ...state,
        // An isolated position can't lose more than its margin.
        balance: paidBack.startsWith("-") ? state.balance : add(state.balance, paidBack),
        positions: state.positions.flatMap((option) =>
          option !== position ? option : event.share === 100 ? [] : rest
        ),
        news: { what: "closed", side: position.side, size: part(size, event.share), price: state.price },
      }
    }
  }
}

/*
 * Sample data. Swap everything below for your own: the feed, the balance and the open positions
 * come from your exchange, and `useMarket` from its websocket.
 */

const BASE: Token = { symbol: "ETH", name: "Ether", decimals: 18, color: "#627EEA" }
const QUOTE: Token = { symbol: "USDC", name: "USD Coin", decimals: DECIMALS, color: "#2775CA" }
const PRICE = 3412.5

function marketStats(price: number) {
  // From the same start as the chart's day, so the two never disagree.
  const change = (price / SHAPES["1D"].from - 1) * 100
  return [
    { label: "24h change", value: formatPercent(change), className: change < 0 ? "text-negative" : "text-positive" },
    { label: "24h volume", value: "$1.84B" },
    { label: "Open interest", value: "$612.4M" },
    { label: "Funding, 8h", value: "0.0091%" },
  ]
}

const SAMPLE_POSITION: OpenPosition = {
  id: 1,
  side: "long",
  leverage: 10,
  size: "1.25",
  entryPrice: "3351.20",
  margin: "418.90",
  liquidationPrice: "3031.24",
  funding: "-1.84",
}

const ACCOUNT: Account = {
  price: PRICE,
  balance: "2480.5",
  positions: [SAMPLE_POSITION],
  orders: [],
  nextId: SAMPLE_POSITION.id + 1,
}

const RANGES = [
  { id: "1H", label: "past hour" },
  { id: "1D", label: "past day" },
  { id: "1W", label: "past week" },
  { id: "1M", label: "past month" },
]

const HOUR = 3_600_000
/** How long each range is, what the price was at its start, and how rough the way was. */
const SHAPES: Record<string, { hours: number; from: number; swing: number }> = {
  "1H": { hours: 1, from: 3404.2, swing: 5 },
  "1D": { hours: 24, from: 3351.2, swing: 16 },
  "1W": { hours: 168, from: 3518.9, swing: 38 },
  "1M": { hours: 720, from: 3104.6, swing: 62 },
}

/** Between 0 and 1, and the same every time for the same number. */
function noise(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

function sampleHistory(range: string, end: number): PricePoint[] {
  const { hours, from, swing } = SHAPES[range]
  const steps = 160
  const drift = [0]
  for (let index = 1; index <= steps; index++) drift.push(drift[index - 1] + (noise(index + hours) - 0.5) * swing)
  return drift.map((value, index) => {
    const progress = index / steps
    const price = from + (PRICE - from) * progress + value - drift[steps] * progress
    return { time: end - hours * HOUR * (1 - progress), value: Math.round(price * 100) / 100 }
  })
}

/** Ten levels on one side of the price, half a dollar apart and deeper further out. */
function sampleLevels(price: number, direction: 1 | -1, turn: number): OrderBookLevel[] {
  const first = direction === 1 ? Math.floor(price * 2) + 1 : Math.ceil(price * 2) - 1
  return Array.from({ length: 40 }, (_, index) => {
    const half = first + direction * index
    // A level keeps its size for a while, so the book doesn't flicker all at once.
    const size = 0.4 + noise(half + Math.floor((turn + index) / 6)) * (3 + index * 0.35)
    return { price: (half / 2).toFixed(2), size: size.toFixed(3) }
  })
}

/** Stands in for the exchange's live feed: a new price every second and a half, and the book around it. */
function useMarket(price: number, onEvent: (event: AccountEvent) => void) {
  const [range, setRange] = React.useState("1D")
  const [openedAt, setOpenedAt] = React.useState<number>()
  const [turn, setTurn] = React.useState(0)

  React.useEffect(() => {
    // Times are the viewer's, so the history is made in the browser.
    const load = window.setTimeout(() => setOpenedAt(Date.now()), 500)
    let last = PRICE
    const feed = window.setInterval(() => {
      if (document.hidden) return
      // Wanders, and drifts back to where it started.
      last = Math.round((last + (PRICE - last) * 0.05 + (Math.random() - 0.5) * 3) * 100) / 100
      onEvent({ type: "price", price: last })
      setTurn((current) => current + 1)
    }, 1500)
    return () => {
      window.clearTimeout(load)
      window.clearInterval(feed)
    }
  }, [onEvent])

  const past = React.useMemo(() => (openedAt === undefined ? [] : sampleHistory(range, openedAt)), [range, openedAt])
  const history = React.useMemo(
    () => past.map((point, index) => (index === past.length - 1 ? { ...point, value: price } : point)),
    [past, price]
  )
  const bids = React.useMemo(() => sampleLevels(price, -1, turn), [price, turn])
  const asks = React.useMemo(() => sampleLevels(price, 1, turn), [price, turn])
  return { bids, asks, history, range, setRange, loading: openedAt === undefined }
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
