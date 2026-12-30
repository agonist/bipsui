"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatFiat,
  formatPercent,
  formatPrice,
  formatUnits,
  isZeroAmount,
  parseUnits,
} from "@/registry/bips/lib/crypto-format"
import { AmountInput } from "@/registry/bips/ui/amount-input"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { LeverageSlider } from "@/registry/bips/ui/leverage-slider"
import { MoneyInput } from "@/registry/bips/ui/money-input"
import { OrderBook, type OrderBookLevel } from "@/registry/bips/ui/order-book"
import { ClosePositionDialog, PositionCard, positionPnl, type Position } from "@/registry/bips/ui/position-card"
import { PriceChart, type PricePoint } from "@/registry/bips/ui/price-chart"
import { SegmentedControl } from "@/registry/bips/ui/segmented-control"
import { TokenIcon, type Token } from "@/registry/bips/ui/token-icon"
import { WalletAddress } from "@/registry/bips/ui/wallet-address"

export interface TradePageProps extends Omit<React.ComponentProps<"main">, "children"> {
  /** The token being traded. */
  base?: Token
  /** The token margin is paid in. */
  quote?: Token
}

type Side = "long" | "short"

interface OpenPosition extends Omit<Position, "market" | "baseSymbol" | "markPrice"> {
  id: number
  /** What it is in, when that isn't the market on the screen, and the price there. */
  other?: { token: Token; markPrice: string }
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
const SIDE_TEXT: Record<Side, string> = { long: "text-positive", short: "text-negative" }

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

/** From this width on it is one screen with the ticket on it. Below, the ticket opens in a dialog. */
const WIDE_QUERY = "(min-width: 64rem)"

/** A card that keeps its size on a wide screen: what doesn't fit scrolls inside it. */
const PANEL = "flex min-h-0 min-w-0 flex-col rounded-3xl border bg-card text-card-foreground shadow-sm"
const SCROLL = "lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]"
const BUTTON =
  "touch-manipulation select-none outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97]"
/** A small button at the end of a row. The before: box makes a target for a finger of it. */
const ROW_BUTTON = cn(
  "relative min-h-8 cursor-pointer rounded-4xl bg-muted px-3 text-[0.8125rem] font-medium before:absolute before:-inset-x-1 before:-inset-y-1.5 hover:bg-muted-foreground/20",
  BUTTON
)
/** Left out of a low window, where the fields need the room: the shares first come back, then the lines. */
const FROM_TALL = "[@media(height<49rem)]:hidden"
const FROM_TALLER = "[@media(height<52rem)]:hidden"
/** How much of what is available, in percent. The field has its own button for all of it. */
const SHARES = [10, 25, 50, 75]
const FILL: Record<Side, string> = {
  long: "bg-positive text-background hover:bg-positive/90",
  short: "bg-negative text-background hover:bg-negative/90",
}

/**
 * A perpetuals exchange: the chart, the book, an order ticket and what is open, on one screen that never
 * scrolls. On a phone the ticket opens in a sheet. A price picked in the book fills the ticket, a limit
 * order waits for its price, and closing pays the margin back.
 */
export function TradePage({ base = BASE, quote = QUOTE, className, ...props }: TradePageProps) {
  const [{ price, balance, positions, orders, news }, dispatch] = React.useReducer(account, ACCOUNT)
  const { bids, asks, history, range, setRange, loading } = useMarket(price, dispatch)
  const [view, setView] = React.useState<(typeof VIEWS)[number]["value"]>("chart")
  const [tab, setTab] = React.useState<"positions" | "orders">("positions")
  const [limit, setLimit] = React.useState<string>()
  const [sheet, setSheet] = React.useState<{ open: boolean; side: Side; busy: boolean }>({
    open: false,
    side: "long",
    busy: false,
  })
  const [closing, setClosing] = React.useState<number | null>(null)
  const listHeading = React.useRef<HTMLHeadingElement>(null)
  const { box, rows } = useBookRows()

  const mark = price.toFixed(2)
  const valuedNow = positions.map((position) => valued(position, base, mark))
  const equity = valuedNow.reduce(
    (sum, { position }) => sum + Number(position.margin) + Number(positionPnl(position).pnl),
    Number(balance) + orders.reduce((sum, order) => sum + Number(order.margin), 0)
  )

  function pickPrice(next: string) {
    setLimit(next)
    if (!window.matchMedia(WIDE_QUERY).matches) setSheet((current) => ({ ...current, open: true }))
  }

  /** The list the order went to, so it is there to be seen. */
  function place(order: NewOrder) {
    dispatch({ type: "place", order })
    const waits = order.limit !== undefined && !reached({ side: order.side, limit: order.limit }, price)
    setTab(waits ? "orders" : "positions")
    setLimit(undefined)
  }

  /** Its button leaves with the row: the focus goes to the list's title. */
  function cancel(id: number) {
    flushSync(() => dispatch({ type: "cancel", id }))
    if (document.activeElement === document.body) listHeading.current?.focus({ preventScroll: true })
  }

  const ticket = { base, quote, price, balance, limit, onLimitChange: setLimit }

  return (
    <main
      {...props}
      className={cn("flex min-h-dvh flex-col bg-background text-foreground lg:h-dvh lg:min-h-[42rem]", className)}
    >
      <header className="flex shrink-0 flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-5 lg:max-xl:gap-x-5">
        <div className="flex items-center gap-3 max-sm:order-first">
          <TokenIcon token={base} size={36} />
          <div>
            <h1 className="text-base leading-5 font-semibold">{base.symbol}-PERP</h1>
            <p className="text-[0.8125rem] leading-5 text-muted-foreground">{base.name} perpetual</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-[0.8125rem] tabular-nums max-sm:w-full sm:flex sm:flex-wrap lg:max-xl:gap-x-5">
          {marketStats(price).map((stat) => (
            <div key={stat.label} className="flex flex-wrap justify-between gap-x-2 sm:block">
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
          className="max-lg:order-last max-lg:w-full lg:ms-auto lg:w-52 xl:hidden"
        />
        <div className="ms-auto flex items-center gap-5 max-sm:-order-1 lg:max-xl:ms-0">
          <dl className="text-end text-[0.8125rem] tabular-nums max-xl:hidden">
            <dt className="leading-5 text-muted-foreground">Account value</dt>
            <dd className="leading-5 font-medium">
              <bdi>{formatFiat(equity)}</bdi>
            </dd>
          </dl>
          <WalletAddress address={ACCOUNT_ADDRESS} />
        </div>
      </header>

      <div className="grid flex-1 grid-cols-1 gap-2 px-3 pb-3 max-lg:content-start sm:px-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_20.5rem] lg:grid-rows-[minmax(0,1fr)_16rem] xl:grid-cols-[minmax(0,1fr)_18.5rem_20.5rem]">
        <section aria-label="Chart" className={cn(PANEL, "p-5", view !== "chart" && "max-xl:hidden")}>
          <PriceChart
            label="Mark price"
            data={history}
            loading={loading}
            ranges={RANGES}
            range={range}
            onRangeChange={setRange}
            className="flex min-h-0 flex-1 flex-col"
            plotClassName="h-64 lg:h-auto lg:min-h-0 lg:flex-1"
          />
        </section>

        <section aria-label="Order book" className={cn(PANEL, "p-2", view !== "book" && "max-xl:hidden")}>
          <div ref={box} className="min-h-0 flex-1 lg:overflow-hidden">
            <OrderBook
              label="Order book"
              bids={bids}
              asks={asks}
              rows={rows}
              baseSymbol={base.symbol}
              quoteSymbol={quote.symbol}
              lastPrice={mark}
              tickSizes={["0.5", "1", "5"]}
              onPriceClick={pickPrice}
            />
          </div>
        </section>

        <section
          aria-label="New order"
          className={cn(PANEL, "p-3 max-lg:hidden lg:col-start-2 lg:row-span-2 lg:row-start-1 xl:col-start-3")}
        >
          <Ticket {...ticket} onPlace={place} />
        </section>

        <section aria-labelledby="trade-open" className={cn(PANEL, "p-3 xl:col-span-2")}>
          <h2 ref={listHeading} id="trade-open" tabIndex={-1} className="sr-only">
            Positions and orders
          </h2>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <SegmentedControl
              options={[
                { value: "positions", label: `Positions ${positions.length}` },
                { value: "orders", label: `Orders ${orders.length}` },
              ]}
              value={tab}
              onValueChange={setTab}
              size="sm"
              aria-label="List"
              className="w-full tabular-nums sm:w-64"
            />
            {/* Its line is always there, so the list under it stays put. */}
            <p role="status" className="min-h-5 px-1 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
              {news &&
                `${LABELS[news.side]} ${formatAmount(news.size)} ${news.symbol ?? base.symbol} ${news.what} at ${formatPrice(news.price)}`}
            </p>
          </div>
          <div className={cn(SCROLL, "@container mt-2")}>
            {tab === "orders" ? (
              <Orders base={base} orders={orders} price={price} onCancel={cancel} />
            ) : (
              <Positions positions={valuedNow} onClose={setClosing} />
            )}
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 z-10 flex gap-2 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        {(["long", "short"] as const).map((side) => (
          <button
            key={side}
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              // A price picked in the book was for the ticket it opened.
              setLimit(undefined)
              setSheet({ open: true, side, busy: false })
            }}
            className={cn(
              "min-h-12 min-w-0 flex-1 cursor-pointer rounded-2xl px-2 text-base font-semibold",
              BUTTON,
              FILL[side]
            )}
          >
            {LABELS[side]}
          </button>
        ))}
      </div>

      <FlowDialog
        open={sheet.open}
        onOpenChange={() => setSheet((current) => ({ ...current, open: false }))}
        title={`${base.symbol}-PERP`}
        busy={sheet.busy}
      >
        <Ticket
          {...ticket}
          startSide={sheet.side}
          onBusyChange={(busy) => setSheet((current) => ({ ...current, busy }))}
          onPlace={(order) => {
            place(order)
            setSheet((current) => ({ ...current, open: false }))
          }}
        />
      </FlowDialog>

      <ClosePositionDialog
        position={valuedNow.find(({ id }) => id === closing)?.position ?? null}
        onDismiss={() => setClosing(null)}
        returnFocus={listHeading}
        onConfirm={async (share) => {
          // Your order goes here.
          await wait(700)
          dispatch({ type: "close", id: closing!, share })
        }}
      />
    </main>
  )
}

interface ValuedPosition {
  id: number
  token: Token
  position: Position
}

/** A position with its market's price now. */
function valued({ id, other, ...position }: OpenPosition, base: Token, mark: string): ValuedPosition {
  const token = other?.token ?? base
  return {
    id,
    token,
    position: {
      ...position,
      market: `${token.symbol}-PERP`,
      baseSymbol: token.symbol,
      markPrice: other?.markPrice ?? mark,
    },
  }
}

/** Half the rows of the book that fit in its box, so it ends where its card does. */
function useBookRows() {
  const box = React.useRef<HTMLDivElement>(null)
  const [rows, setRows] = React.useState(9)
  React.useEffect(() => {
    const node = box.current
    if (!node) return
    const observer = new ResizeObserver(() => {
      const book = node.firstElementChild as HTMLElement | null
      if (!book || node.clientHeight === 0) return
      // On a phone the box is as tall as the book, whatever that is.
      if (!window.matchMedia(WIDE_QUERY).matches) return setRows(9)
      const pair = 2 * 1.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)
      setRows((current) => {
        const around = book.offsetHeight - current * pair
        return Math.min(24, Math.max(4, Math.floor((node.clientHeight - around) / pair + 0.05)))
      })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return { box, rows }
}

const TH = "px-2 pb-1.5 text-start font-normal whitespace-nowrap"
const TD = "px-2 py-2 whitespace-nowrap"
// The less a column matters, the sooner it gives its room to the others.
const FROM_40 = "hidden @min-[40rem]:table-cell"
const FROM_48 = "hidden @min-[48rem]:table-cell"

function Positions({ positions, onClose }: { positions: ValuedPosition[]; onClose: (id: number) => void }) {
  if (positions.length === 0) return <Nothing>Nothing open. Your next position shows here.</Nothing>
  return (
    <>
      <table className="w-full text-sm tabular-nums max-lg:hidden">
        <thead className="sticky top-0 z-10 bg-card text-[0.8125rem] text-muted-foreground">
          <tr>
            <th className={TH}>Market</th>
            <th className={cn(TH, "text-end")}>Size</th>
            <th className={cn(TH, "text-end")}>Entry</th>
            <th className={cn(TH, FROM_40, "text-end")}>Mark</th>
            <th className={cn(TH, "text-end")}>Liquidation</th>
            <th className={cn(TH, FROM_48, "text-end")}>Margin</th>
            <th className={cn(TH, "text-end")}>Profit</th>
            <th className={TH}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {positions.map(({ id, token, position }) => {
            const { pnl, roe } = positionPnl(position)
            return (
              <tr key={id}>
                <td className={TD}>
                  <MarketCell token={token} side={position.side} leverage={position.leverage} />
                </td>
                <td className={cn(TD, "text-end")}>
                  <bdi>
                    {formatAmount(position.size)} {token.symbol}
                  </bdi>
                </td>
                <td className={cn(TD, "text-end")}>{formatPrice(Number(position.entryPrice))}</td>
                <td className={cn(TD, FROM_40, "text-end")}>{formatPrice(Number(position.markPrice))}</td>
                <td className={cn(TD, "text-end")}>
                  {position.liquidationPrice === undefined ? "–" : formatPrice(Number(position.liquidationPrice))}
                </td>
                <td className={cn(TD, FROM_48, "text-end")}>{formatFiat(Number(position.margin))}</td>
                <td className={cn(TD, "text-end", Number(pnl) < 0 ? "text-negative" : "text-positive")}>
                  <bdi className="block leading-5 font-medium">{signedFiat(Number(pnl))}</bdi>
                  <bdi className="block text-xs">{formatPercent(roe)}</bdi>
                </td>
                <td className={cn(TD, "w-0 pe-1 text-end")}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`Close ${position.market} ${LABELS[position.side].toLowerCase()}`}
                    onClick={() => onClose(id)}
                    className={ROW_BUTTON}
                  >
                    Close
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <ul className="divide-y lg:hidden">
        {positions.map(({ id, token, position }) => (
          <li key={id} className="px-1 py-4 first:pt-2 last:pb-1">
            <PositionCard position={position} token={token} onClose={() => onClose(id)} />
          </li>
        ))}
      </ul>
    </>
  )
}

interface OrdersProps {
  base: Token
  orders: Order[]
  price: number
  onCancel: (id: number) => void
}

function Orders({ base, orders, price, onCancel }: OrdersProps) {
  if (orders.length === 0) return <Nothing>No orders waiting. Pick a price in the book to place one.</Nothing>
  const rows = orders.map((order) => ({
    ...order,
    size: `${formatAmount(sizeFor(order.margin, order.leverage, order.limit))} ${base.symbol}`,
    at: formatPrice(Number(order.limit)),
  }))
  const cancelButton = ({ id, side, at }: (typeof rows)[number]) => (
    <button
      type="button"
      aria-label={`Cancel ${LABELS[side].toLowerCase()} at ${at}`}
      onClick={(event) => {
        // The next order's button moves up under the pointer: a double-click cancels only one.
        if (event.detail < 2) onCancel(id)
      }}
      className={ROW_BUTTON}
    >
      Cancel
    </button>
  )
  return (
    <>
      <table className="w-full text-sm tabular-nums max-lg:hidden">
        <thead className="sticky top-0 z-10 bg-card text-[0.8125rem] text-muted-foreground">
          <tr>
            <th className={TH}>Market</th>
            <th className={cn(TH, "text-end")}>Size</th>
            <th className={cn(TH, "text-end")}>Price</th>
            <th className={cn(TH, FROM_40, "text-end")}>Away</th>
            <th className={cn(TH, FROM_40, "text-end")}>Margin</th>
            <th className={TH}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((order) => (
            <tr key={order.id}>
              <td className={TD}>
                <MarketCell token={base} side={order.side} leverage={order.leverage} />
              </td>
              <td className={cn(TD, "text-end")}>
                <bdi>{order.size}</bdi>
              </td>
              <td className={cn(TD, "text-end")}>{order.at}</td>
              <td className={cn(TD, FROM_40, "text-end")}>
                <bdi>{formatPercent(Math.abs(Number(order.limit) / price - 1) * 100, { signed: false })}</bdi>
              </td>
              <td className={cn(TD, FROM_40, "text-end")}>{formatFiat(Number(order.margin))}</td>
              <td className={cn(TD, "w-0 pe-1 text-end")}>{cancelButton(order)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y text-sm tabular-nums lg:hidden">
        {rows.map((order) => (
          <li key={order.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-2 py-3 first:pt-2 last:pb-1">
            <MarketCell token={base} side={order.side} leverage={order.leverage} />
            <div className="ms-auto text-end">
              <bdi className="block leading-5 font-medium">{order.at}</bdi>
              <bdi className="block text-xs text-muted-foreground">{order.size}</bdi>
            </div>
            {cancelButton(order)}
          </li>
        ))}
      </ul>
    </>
  )
}

function MarketCell({ token, side, leverage }: { token: Token; side: Side; leverage: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <TokenIcon token={token} size={28} />
      <div>
        <div className="leading-5 font-medium">{token.symbol}-PERP</div>
        <div className={cn("text-xs font-medium", SIDE_TEXT[side])}>
          {LABELS[side]} <bdi>{leverage}×</bdi>
        </div>
      </div>
    </div>
  )
}

function Nothing({ children }: { children: React.ReactNode }) {
  return (
    <p className="grid min-h-28 place-items-center px-4 text-center text-sm text-pretty text-muted-foreground lg:h-full">
      {children}
    </p>
  )
}

function Line({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-wrap justify-between gap-x-4", className)}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">
        <bdi>{children}</bdi>
      </dd>
    </div>
  )
}

const signedFiat = (amount: number) => `${amount > 0 ? "+" : ""}${formatFiat(amount)}`

interface TicketProps {
  base: Token
  quote: Token
  price: number
  balance: string
  /** The price picked in the book or typed. Undefined for an order at the market. */
  limit: string | undefined
  onLimitChange: (price: string | undefined) => void
  startSide?: Side
  onPlace: (order: NewOrder) => void
  /** Called with true while the order is on its way. */
  onBusyChange?: (busy: boolean) => void
}

/**
 * Every field has its place whatever is chosen, so none of them moves another. In a low window the fields
 * scroll, and what it comes to and the button stay in sight.
 */
function Ticket({
  base,
  quote,
  price,
  balance,
  limit,
  onLimitChange,
  startSide = "long",
  onPlace,
  onBusyChange,
}: TicketProps) {
  const [side, setSide] = React.useState<Side>(startSide)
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
    onBusyChange?.(true)
    // Your order goes here.
    await wait(500)
    onBusyChange?.(false)
    onPlace({ side, margin, leverage, limit })
    setMargin("")
    setPlacing(false)
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      {/* What is sent is what the button said: nothing changes on the way. */}
      <div
        inert={placing}
        className={cn(
          SCROLL,
          "-m-1 space-y-2.5 p-1 lg:[mask-image:linear-gradient(to_bottom,black_calc(100%-0.75rem),transparent)] lg:pb-3"
        )}
      >
        <SegmentedControl options={SIDES} value={side} onValueChange={setSide} aria-label="Side" />
        <SegmentedControl
          options={TYPES}
          value={type}
          onValueChange={(next) => onLimitChange(next === "limit" ? price.toFixed(2) : undefined)}
          size="sm"
          aria-label="Order type"
        />
        <MoneyInput
          label="Price"
          value={type === "limit" ? limit : price.toFixed(2)}
          onValueChange={onLimitChange}
          readOnly={type === "market"}
          currency="USD"
          hint={
            type === "market"
              ? "Fills now, at about this price"
              : side === "long"
                ? "Fills at this price or lower"
                : "Fills at this price or higher"
          }
          className={cn(type === "market" && "text-muted-foreground")}
        >
          <span className="text-sm font-medium text-muted-foreground">{quote.symbol}</span>
        </MoneyInput>
        <AmountInput
          token={{ ...quote, usdPrice: 1 }}
          label="Margin"
          balance={balance}
          balanceLabel="Available"
          value={margin}
          onValueChange={setMargin}
        />
        <div className={cn("grid grid-cols-4 gap-1.5", FROM_TALL)}>
          {SHARES.map((share) => (
            <button
              key={share}
              type="button"
              aria-label={`${share}% of what is available`}
              onClick={() => setMargin(part(balance, share))}
              className={cn(
                "min-h-9 cursor-pointer rounded-xl bg-muted/60 text-[0.8125rem] font-medium tabular-nums hover:bg-muted-foreground/20 max-lg:min-h-11",
                BUTTON
              )}
            >
              {share}%
            </button>
          ))}
        </div>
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
      </div>
      <dl className="shrink-0 space-y-1.5 px-1 pt-2 pb-3 text-sm tabular-nums max-lg:pt-3">
        <Line label="Size">
          {formatAmount(size)} {base.symbol}
        </Line>
        <Line label="Order value" className={FROM_TALLER}>
          {formatFiat(Number(hasMargin ? margin : 0) * leverage)}
        </Line>
        <Line label="Left after" className={cn(FROM_TALLER, "max-lg:hidden")}>
          {formatAmount(tooMuch || !hasMargin ? balance : subtract(balance, margin))} {quote.symbol}
        </Line>
      </dl>
      <button
        type="submit"
        aria-disabled={!ready || undefined}
        className={cn(
          "min-h-14 w-full shrink-0 cursor-pointer rounded-2xl px-4 py-2 text-base font-semibold tabular-nums aria-disabled:pointer-events-none aria-disabled:cursor-default",
          BUTTON,
          ready || placing ? FILL[side] : "bg-muted text-muted-foreground"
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

const reached = ({ side, limit }: Pick<Order, "side" | "limit">, price: number) =>
  side === "long" ? price <= Number(limit) : price >= Number(limit)

interface Account {
  price: number
  balance: string
  positions: OpenPosition[]
  /** Limit orders waiting for their price. */
  orders: Order[]
  /** What happened last. */
  news?: {
    what: "opened" | "placed" | "filled" | "cancelled" | "closed"
    side: Side
    size: string
    price: number
    symbol?: string
  }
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
        // After the ones already open: a row must not move under the finger closing it.
        positions: [...state.positions, ...filled],
        news: { ...filled[0], what: "filled", price: Number(filled[0].entryPrice) },
      }
    }
    case "place": {
      const { limit, ...order } = event.order
      const id = state.nextId
      const next = { ...state, nextId: id + 1, balance: subtract(state.balance, order.margin) }
      // A limit the market already beats fills at the market, which is the better price.
      if (limit === undefined || reached({ side: order.side, limit }, state.price)) {
        const position = open({ ...order, id }, state.price.toFixed(2))
        return {
          ...next,
          // First, where it can be seen. Nobody's finger is on the list while placing one.
          positions: [position, ...state.positions],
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
      const { token, markPrice } = position.other ?? { markPrice: state.price.toFixed(2) }
      const { pnl } = positionPnl({ ...position, markPrice })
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
        news: {
          what: "closed",
          side: position.side,
          size: part(size, event.share),
          price: Number(markPrice),
          symbol: token?.symbol,
        },
      }
    }
  }
}

/*
 * Sample data. Swap everything below for your own: the feed, the balance and the open positions
 * come from your exchange, and `useMarket` from its websocket.
 */

const ACCOUNT_ADDRESS = "0x8a3F5b2C9e1D4076aB8C3f9E2d7A10456bC6E3b1"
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

const SAMPLE_POSITIONS: OpenPosition[] = [
  {
    id: 1,
    side: "long",
    leverage: 10,
    size: "1.25",
    entryPrice: "3351.20",
    margin: "418.90",
    liquidationPrice: "3031.24",
    funding: "-1.84",
  },
  {
    id: 2,
    other: {
      token: { symbol: "BTC", name: "Bitcoin", decimals: 8, color: "#F7931A" },
      markPrice: "97210.40",
    },
    side: "short",
    leverage: 5,
    size: "0.042",
    entryPrice: "98640.00",
    margin: "828.58",
    liquidationPrice: "117779.10",
    funding: "3.12",
  },
  {
    id: 3,
    other: {
      token: { symbol: "SOL", name: "Solana", decimals: 9, color: "#9945FF" },
      markPrice: "188.42",
    },
    side: "long",
    leverage: 3,
    size: "8.5",
    entryPrice: "191.75",
    margin: "543.29",
    liquidationPrice: "128.48",
    funding: "-0.67",
  },
]

const ACCOUNT: Account = {
  price: PRICE,
  balance: "2480.5",
  positions: SAMPLE_POSITIONS,
  orders: [],
  nextId: SAMPLE_POSITIONS.length + 1,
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

/** The levels on one side of the price, half a dollar apart and deeper further out. */
function sampleLevels(price: number, direction: 1 | -1, turn: number): OrderBookLevel[] {
  const first = direction === 1 ? Math.floor(price * 2) + 1 : Math.ceil(price * 2) - 1
  return Array.from({ length: 240 }, (_, index) => {
    const half = first + direction * index
    // A level keeps its size for a while, so the book doesn't flicker all at once.
    const size = 0.4 + noise(half + Math.floor((turn + index) / 6)) * (3 + Math.min(index, 40) * 0.35)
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
