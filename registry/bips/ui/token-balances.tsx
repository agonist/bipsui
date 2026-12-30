"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import {
  formatAmount,
  formatFiat,
  formatPercent,
  formatPrice,
  isZeroAmount,
  tryDecimalString,
} from "@/registry/bips/lib/crypto-format"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { MiniChart } from "@/registry/bips/ui/mini-chart"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { TokenIcon, tokenKey, type Token } from "@/registry/bips/ui/token-icon"

export interface TokenBalance extends Token {
  /** Amount held, as a decimal string. Tokens with none are left out. */
  balance: string
  /** Price of one token in USD. Without it the token shows no value and stays out of the total. */
  usdPrice?: number
  /** Price change over 24 hours, in percent: 1.8 means +1.8%. */
  change24h?: number
  /** Its price over the last day, oldest first: drawn as a small line where the list is wide enough. */
  history?: readonly number[]
}

export interface TokenBalancesProps extends Omit<React.ComponentProps<"div">, "children"> {
  tokens: TokenBalance[]
  /**
   * Balances worth less than this many dollars count as small. They open in a dialog, with
   * tokens that have no price (mostly spam airdrops). Default 1.
   */
  smallBelow?: number
  /** Rows shown before "Show more". Default 8. */
  pageSize?: number
  /** Shows placeholder rows while balances load. */
  loading?: boolean
  /** Makes each row a button, to open a token's page or start a swap. */
  onTokenClick?: (token: TokenBalance) => void
  /** Shows the total and its change above the list. Turn it off when the page already says it. Default true. */
  showTotal?: boolean
  /** Shown above the total. Default "Total balance". */
  label?: React.ReactNode
}

// "Show more" adds this many rows at a time, so a wallet with a thousand airdrops stays quick.
const MORE = 50
// From here the value column shortens ($12.4M) to leave the name some room.
const COMPACT_FROM = 1e7

interface Row {
  token: TokenBalance
  worth: number | undefined
  order: number
}

/**
 * A wallet's tokens by value, with the total and how it moved in 24 hours. Small and unpriced balances
 * wait in a dialog. From 40rem on, price, the last day and share of the wallet each get a column.
 */
export function TokenBalances({
  tokens,
  smallBelow = 1,
  pageSize = 8,
  loading = false,
  onTokenClick,
  showTotal = true,
  label = "Total balance",
  className,
  ...props
}: TokenBalancesProps) {
  const [smallOpen, setSmallOpen] = React.useState(false)
  const [smallLimit, setSmallLimit] = React.useState(MORE)
  const [limit, setLimit] = React.useState(pageSize)
  const listRef = React.useRef<HTMLUListElement>(null)
  // Where focus goes after "Show more": the first new row. Set by the click, used after render.
  const focusRow = React.useRef<{ index: number; scroll: boolean } | null>(null)

  React.useEffect(() => {
    const target = focusRow.current
    if (!target) return
    focusRow.current = null
    const item = listRef.current?.children[target.index] as HTMLElement | undefined
    const focusable = item?.querySelector<HTMLElement>("button") ?? item
    focusable?.focus({ preventScroll: !target.scroll })
  })

  const rows = React.useMemo(() => sortByWorth(tokens), [tokens])
  const isSmall = (row: Row) => row.worth === undefined || row.worth < smallBelow
  const small = rows.filter(isSmall)
  const listed = rows.filter((row) => !isSmall(row))
  const page = listed.slice(0, limit)
  const remaining = listed.length - page.length

  const { total, change, changePercent, unpriced } = summarize(rows)
  const smallCount = `${small.length.toLocaleString("en-US")} small ${small.length === 1 ? "balance" : "balances"}`

  return (
    <div {...props} className={cn("relative w-full", className)}>
      {showTotal && (
        <div className="@container px-2">
          <div className="text-sm text-muted-foreground">{label}</div>
          {loading ? (
            // The same heights as the total and the change line, so nothing moves when they arrive.
            <>
              <div className="flex h-9 items-center">
                <Bar className="h-8 w-40" />
              </div>
              <div className="mt-0.5 flex h-5 items-center">
                <Bar className="h-4 w-28" />
              </div>
            </>
          ) : (
            <>
              <RollingNumber
                value={total}
                format={(value) => formatFiat(Number(value), { compact: Number(value) >= 1e9 })}
                className="text-[length:min(1.875rem,12cqi)] leading-9 font-semibold tracking-tight"
              />
              {/* Left out when no token says how it moved: that isn't the same as no change. */}
              {change !== undefined && (
                <div
                  className={cn(
                    "mt-0.5 text-sm tabular-nums",
                    change > 0 ? "text-positive" : change < 0 ? "text-negative" : "text-muted-foreground"
                  )}
                >
                  {/* On its own, so the signs stay in front of the numbers on a right-to-left page. */}
                  <bdi>
                    {change === 0
                      ? "No change"
                      : `${change > 0 ? "+" : "-"}${formatFiat(Math.abs(change))} (${formatPercent(changePercent)})`}
                  </bdi>
                  <span className="text-muted-foreground"> in 24h</span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {loading ? (
        <ul aria-label="Loading tokens" className={cn(showTotal && "mt-3")}>
          {Array.from({ length: 4 }, (_, index) => (
            <li key={index} className="flex items-center gap-3 px-2 py-2.5">
              <Bar className="size-9 rounded-full" />
              <div className="flex-1">
                <Bar className="h-3.5 w-16" />
                <Bar className="mt-1.5 h-3 w-24" />
              </div>
              <div className="flex flex-col items-end">
                <Bar className="h-3.5 w-16" />
                <Bar className="mt-1.5 h-3 w-10" />
              </div>
            </li>
          ))}
        </ul>
      ) : rows.length === 0 ? (
        <p className={cn("px-2 py-6 text-center text-sm text-muted-foreground", showTotal && "mt-3")}>
          No tokens in this wallet yet.
        </p>
      ) : (
        <>
          {page.length === 0 ? (
            <p className={cn("px-2 py-4 text-center text-sm text-muted-foreground", showTotal && "mt-3")}>
              Every token here is worth less than {formatFiat(smallBelow)}.
            </p>
          ) : (
            <div className={cn("@container", showTotal && "mt-3")}>
              {/* The rows say it all by themselves: these only name the columns to the eye. */}
              <div aria-hidden className="hidden gap-x-4 px-2 pb-1 text-xs text-muted-foreground @min-[40rem]:flex">
                <span className="flex-1">Token</span>
                <span className={COLUMN.price}>Price</span>
                {page.some(({ token }) => token.history) && <span className={COLUMN.history}>Past day</span>}
                <span className={COLUMN.share}>Share</span>
                <span className={COLUMN.worth}>Value</span>
              </div>
              <ul ref={listRef}>
                {page.map((row) => (
                  <li
                    key={tokenKey(row.token)}
                    // Focusable from script only, for "Show more" to land on when rows aren't buttons.
                    tabIndex={onTokenClick ? undefined : -1}
                    className="rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <TokenRow row={row} total={total} onClick={onTokenClick} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(remaining > 0 || small.length > 0) && (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
              {remaining > 0 && (
                <FooterButton
                  onClick={(event) => {
                    // From the keyboard, or when this button is about to go, focus moves to the first new row.
                    const fromKeyboard = event.detail === 0
                    if (fromKeyboard || remaining <= MORE)
                      focusRow.current = { index: page.length, scroll: fromKeyboard }
                    setLimit(limit + MORE)
                  }}
                >
                  {remaining > MORE
                    ? `Show ${MORE} more of ${remaining.toLocaleString("en-US")}`
                    : `Show ${remaining} more`}
                </FooterButton>
              )}
              {small.length > 0 && (
                <FooterButton
                  aria-haspopup="dialog"
                  onClick={() => {
                    setSmallLimit(MORE)
                    setSmallOpen(true)
                  }}
                  className="ms-auto"
                >
                  {smallCount}
                </FooterButton>
              )}
            </div>
          )}
          {showTotal && unpriced > 0 && (
            <p className="mt-2 px-2 text-xs text-muted-foreground">
              The total leaves out {unpriced.toLocaleString("en-US")} {unpriced === 1 ? "token" : "tokens"} without a
              price.
            </p>
          )}
          <FlowDialog
            open={smallOpen}
            onOpenChange={setSmallOpen}
            title={smallCount}
            step="small"
            description={`Worth less than ${formatFiat(smallBelow)}, or without a price. Be careful with tokens you didn't ask for.`}
          >
            {/* It scrolls by itself, so showing more of them doesn't make the dialog grow. */}
            <div className="@container -mx-2 max-h-[min(24rem,55dvh)] [scrollbar-width:thin] overflow-y-auto overscroll-contain">
              <ul>
                {small.slice(0, smallLimit).map((row) => (
                  <li key={tokenKey(row.token)}>
                    <TokenRow
                      row={row}
                      total={total}
                      onClick={
                        onTokenClick &&
                        ((token) => {
                          setSmallOpen(false)
                          onTokenClick(token)
                        })
                      }
                    />
                  </li>
                ))}
              </ul>
              {small.length > smallLimit && (
                <FooterButton onClick={() => setSmallLimit(smallLimit + MORE)} className="mx-1">
                  Show {Math.min(MORE, small.length - smallLimit)} more
                </FooterButton>
              )}
            </div>
          </FlowDialog>
        </>
      )}
    </div>
  )
}

/** The columns of a wide list, which its rows and their names share. */
const COLUMN = {
  price: "w-[14%] text-end",
  history: "w-[17%] px-4",
  share: "w-[17%]",
  worth: "w-[15%] text-end",
}

interface TokenRowProps {
  row: Row
  /** What the wallet is worth, for the token's share of it. */
  total: number
  onClick?: (token: TokenBalance) => void
}

function TokenRow({ row, total, onClick }: TokenRowProps) {
  const { token, worth } = row
  const price = token.usdPrice !== undefined && <bdi>{formatPrice(token.usdPrice)}</bdi>
  const change = token.change24h !== undefined && (
    <bdi
      className={cn(
        token.change24h > 0 ? "text-positive" : token.change24h < 0 ? "text-negative" : "text-muted-foreground"
      )}
    >
      {formatPercent(token.change24h)}
    </bdi>
  )
  const share = worth !== undefined && total > 0 ? worth / total : undefined
  const content = (
    <>
      <TokenIcon token={token} size={36} />
      {/* 6rem for the name before the amounts move under it, as they do with very large text. */}
      <div className="min-w-0 flex-1 basis-24">
        <div title={token.symbol} className="truncate text-sm font-semibold">
          {token.symbol}
          {/* The badge on the logo says it to everyone else. */}
          {token.network && <span className="sr-only"> on {token.network.name}</span>}
        </div>
        {price && (
          <div className="flex flex-wrap items-baseline gap-x-1.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums @min-[40rem]:hidden">
            {price}
            {change}
          </div>
        )}
        <div
          title={token.name}
          className={cn("truncate text-xs text-muted-foreground", price && "hidden @min-[40rem]:block")}
        >
          {token.name}
        </div>
      </div>
      <div className={cn("hidden tabular-nums @min-[40rem]:block", COLUMN.price)}>
        <div className="text-sm">{price}</div>
        <div className="text-xs">{change}</div>
      </div>
      {token.history && (
        <div className={cn("hidden @min-[40rem]:block", COLUMN.history)}>
          <MiniChart data={token.history} area={false} aria-hidden className="h-8" />
        </div>
      )}
      <div className={cn("hidden items-center gap-2.5 @min-[40rem]:flex", COLUMN.share)}>
        {share !== undefined && (
          <>
            <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-4xl bg-muted">
              <span
                className="block h-full rounded-4xl"
                style={{ width: `${Math.max(share * 100, 3)}%`, background: token.color ?? "var(--foreground)" }}
              />
            </span>
            <span className="w-9 text-end text-sm text-muted-foreground tabular-nums">
              {share < 0.01 ? "<1%" : `${Math.round(share * 100)}%`}
            </span>
          </>
        )}
      </div>
      <div className="ms-auto shrink-0 text-end tabular-nums @min-[40rem]:ms-0 @min-[40rem]:w-[15%]">
        <div className={cn("text-sm font-medium", worth === undefined && "text-muted-foreground")}>
          <bdi>{worth === undefined ? "No price" : formatFiat(worth, { compact: worth >= COMPACT_FROM })}</bdi>
        </div>
        <div className="text-xs text-muted-foreground">
          <bdi>
            {tryDecimalString(token.balance) === undefined
              ? "–"
              : formatAmount(token.balance, { maximumFractionDigits: 4, compact: true })}
          </bdi>
        </div>
      </div>
    </>
  )

  const rowClass =
    "flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2 text-start @min-[40rem]:gap-x-4"
  if (!onClick) return <div className={rowClass}>{content}</div>
  return (
    <button
      type="button"
      onClick={() => onClick(token)}
      className={cn(
        rowClass,
        "cursor-pointer touch-manipulation transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-accent active:scale-[0.99]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      )}
    >
      {content}
    </button>
  )
}

function FooterButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "relative cursor-pointer rounded-lg px-1.5 py-1 text-[0.8125rem] font-medium text-muted-foreground before:absolute before:-inset-1.5 hover:text-foreground",
        "touch-manipulation transition-[scale,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        className
      )}
    />
  )
}

/** A placeholder bar. It pulses only for people who haven't asked for less motion. */
function Bar({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", className)} />
}

/**
 * Priced tokens by value, largest first; unpriced ones after, in the order given. Empty balances go.
 * One that can't be read stays, without a value: it is still a token someone holds.
 */
function sortByWorth(tokens: TokenBalance[]): Row[] {
  return tokens
    .filter((token) => tryDecimalString(token.balance) === undefined || !isZeroAmount(token.balance))
    .map((token, order) => {
      const worth = token.usdPrice === undefined ? undefined : Number(token.balance) * token.usdPrice
      return { token, order, worth: worth !== undefined && Number.isFinite(worth) ? worth : undefined }
    })
    .sort((a, b) => (b.worth ?? -1) - (a.worth ?? -1) || a.order - b.order)
}

/** The total, and how it moved: each token's value 24 hours ago, from its own change. Undefined when none has one. */
function summarize(rows: Row[]) {
  let total = 0
  let before = 0
  let unpriced = 0
  let moved = false
  for (const { token, worth } of rows) {
    if (worth === undefined) {
      unpriced++
      continue
    }
    total += worth
    if (token.change24h !== undefined) moved = true
    const factor = token.change24h === undefined ? 1 : 1 + token.change24h / 100
    // A token that lost everything has no value to go back from: count it as unchanged.
    before += factor > 0 ? worth / factor : worth
  }
  // Float leftovers under half a cent read as no change, not "+<$0.01".
  const change = !moved ? undefined : Math.abs(total - before) < 0.005 ? 0 : total - before
  return { total, change, changePercent: change && before > 0 ? (change / before) * 100 : 0, unpriced }
}
