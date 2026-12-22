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
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { TokenIcon, tokenKey, type Token } from "@/registry/bips/ui/token-icon"

export interface TokenBalance extends Token {
  /** Amount held, as a decimal string. Tokens with none are left out. */
  balance: string
  /** Price of one token in USD. Without it the token shows no value and stays out of the total. */
  usdPrice?: number
  /** Price change over 24 hours, in percent: 1.8 means +1.8%. */
  change24h?: number
}

export interface TokenBalancesProps extends Omit<React.ComponentProps<"div">, "children"> {
  tokens: TokenBalance[]
  /**
   * Balances worth less than this many dollars count as small and start hidden, with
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
 * A wallet's tokens by value, with the total and how it moved in 24 hours. Small and
 * unpriced balances start hidden behind a toggle.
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
  const [showSmall, setShowSmall] = React.useState(false)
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
  const listed = showSmall ? rows : rows.filter((row) => !isSmall(row))
  const page = listed.slice(0, limit)
  const remaining = listed.length - page.length
  // Small balances come last, so they are offered once every larger one is on screen.
  const smallToggle = small.length > 0 && (showSmall || remaining === 0)

  const { total, change, changePercent, unpriced } = summarize(rows)

  return (
    <div {...props} className={cn("w-full", className)}>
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
            <ul ref={listRef} className={cn(showTotal && "mt-3")}>
              {page.map((row) => (
                <li
                  key={tokenKey(row.token)}
                  // Focusable from script only, for "Show more" to land on when rows aren't buttons.
                  tabIndex={onTokenClick ? undefined : -1}
                  className="rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <TokenRow row={row} onClick={onTokenClick} />
                </li>
              ))}
            </ul>
          )}
          {(remaining > 0 || smallToggle) && (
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
              {smallToggle && (
                <FooterButton
                  onClick={() => {
                    // Room for the rows it promises, up to a page of them.
                    if (!showSmall) setLimit(Math.max(limit, listed.length + Math.min(small.length, MORE)))
                    setShowSmall(!showSmall)
                  }}
                  className="ms-auto"
                >
                  {showSmall
                    ? "Hide small balances"
                    : `Show ${small.length.toLocaleString("en-US")} small ${small.length === 1 ? "balance" : "balances"}`}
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
        </>
      )}
    </div>
  )
}

function TokenRow({ row, onClick }: { row: Row; onClick?: (token: TokenBalance) => void }) {
  const { token, worth } = row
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
        <div className="flex flex-wrap items-baseline gap-x-1.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
          {token.usdPrice === undefined ? (
            <span title={token.name} className="min-w-0 truncate">
              {token.name}
            </span>
          ) : (
            <bdi>{formatPrice(token.usdPrice)}</bdi>
          )}
          {token.change24h !== undefined && (
            <span
              className={cn(
                token.change24h > 0 ? "text-positive" : token.change24h < 0 ? "text-negative" : "text-muted-foreground"
              )}
            >
              <bdi>{formatPercent(token.change24h)}</bdi>
            </span>
          )}
        </div>
      </div>
      <div className="ms-auto shrink-0 text-end tabular-nums">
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

  const rowClass = "flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2.5 text-start"
  if (!onClick) return <div className={rowClass}>{content}</div>
  return (
    <button
      type="button"
      onClick={() => onClick(token)}
      className={cn(
        rowClass,
        "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.99]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      )}
    >
      {content}
    </button>
  )
}

function FooterButton({
  onClick,
  className,
  children,
}: {
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg px-1.5 py-1 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground",
        "transition-[scale,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        className
      )}
    >
      {children}
    </button>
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
