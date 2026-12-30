"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatFiat,
  isZeroAmount,
  maxSpendable,
  sanitizeAmountInput,
} from "@/registry/bips/lib/crypto-format"
import { TokenIcon, type Token } from "@/registry/bips/ui/token-icon"

/** A token as the field needs it. A `TokenOption` from token-select fits as is. */
export interface AmountToken extends Token {
  /** Amount held, as a decimal string. */
  balance?: string
  /** Price of one token in USD, to show what the amount is worth. */
  usdPrice?: number
  /** Amount that Max leaves behind, for the chain's own token. */
  reserve?: string
}

export interface AmountInputProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "children" | "size"
> {
  /** The token being entered. Its decimals cap what can be typed. */
  token: AmountToken
  /** The amount, as a decimal string. Pass it with `onValueChange` to control the field. */
  value?: string
  /** The starting amount when the field keeps its own state. */
  defaultValue?: string
  /** Called with the cleaned amount: digits and at most one ".", never more decimals than the token has. */
  onValueChange?: (value: string) => void
  /** Text above the amount, such as "You deposit". */
  label?: React.ReactNode
  /** What can be spent, as a decimal string. Default: the token's balance. */
  balance?: string
  /** Word in front of the balance, such as "Available" or "Deposited". */
  balanceLabel?: string
  /**
   * Amount that Max leaves behind, so the transaction can still pay its network fee.
   * Default: the token's reserve.
   */
  reserve?: string
  /** A problem your app found, such as "Minimum deposit is 10 USDC". Shown in place of the USD value. */
  error?: string
  /** Replaces the token on the right, for example with a TokenSelect. */
  children?: React.ReactNode
}

/**
 * An amount field for one token: deposit, withdraw, stake, bridge. Takes typed or
 * pasted amounts without ever rounding them, shows what they are worth, and says
 * when they are more than the balance. Max fills the exact balance, less any reserve.
 */
export function AmountInput({
  token,
  value,
  defaultValue = "",
  onValueChange,
  label,
  balance = token.balance,
  balanceLabel = "Balance",
  reserve = token.reserve,
  error,
  children,
  className,
  id,
  disabled,
  onPaste,
  "aria-describedby": describedBy,
  ...props
}: AmountInputProps) {
  const generatedId = React.useId()
  const inputId = id ?? `amount-${generatedId.replace(/[^\w-]/g, "")}`
  const messageId = `${inputId}-message`
  const [ownValue, setOwnValue] = React.useState(defaultValue)
  const amount = value ?? ownValue

  function update(next: string) {
    // A refused keystroke changes nothing, and React puts the old text back.
    if (next === amount) return
    if (value === undefined) setOwnValue(next)
    onValueChange?.(next)
  }

  const hasAmount = amount !== "" && !isZeroAmount(amount)
  const max = balance === undefined ? undefined : maxSpendable(balance, reserve, token.decimals)
  const exceeds = hasAmount && balance !== undefined && compareAmounts(amount, balance) > 0
  const intoReserve =
    hasAmount && !exceeds && reserve !== undefined && max !== undefined && compareAmounts(amount, max) > 0
  const worth = hasAmount && token.usdPrice !== undefined ? Number(amount) * token.usdPrice : undefined

  const problem = error ?? (exceeds ? `Not enough ${token.symbol}` : undefined)
  const warning =
    !problem && intoReserve && reserve !== undefined
      ? `Leaves less than ${formatAmount(reserve)} ${token.symbol} for fees`
      : undefined

  return (
    <div
      className={cn(
        "relative w-full rounded-2xl border border-transparent bg-muted/60 px-4 py-3.5",
        "has-[[data-amount-input]:focus]:border-ring/40 has-[[data-amount-input]:focus]:bg-muted/40",
        problem && "border-negative/30 has-[[data-amount-input]:focus]:border-negative/50",
        disabled && "opacity-60",
        className
      )}
    >
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm text-muted-foreground">
          {label}
        </label>
      )}
      {/* Amounts are never cut: the type shrinks until the digits fit, from 2rem down to 0.75rem,
          and when even that is too wide the token moves under the amount. 0.45rem is a digit at 0.75rem. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div
          className="@container min-w-[min(100%,calc(var(--chars)*0.45rem))] flex-1"
          style={{ "--chars": digitWidths(amount) } as React.CSSProperties}
        >
          <div className="h-10 text-[length:clamp(0.75rem,calc(100cqi/var(--chars)*1.6),2rem)] leading-10 font-medium tracking-tight">
            <input
              id={inputId}
              data-amount-input=""
              inputMode="decimal"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="0"
              aria-label={label ? undefined : `Amount of ${token.symbol}`}
              aria-invalid={problem ? true : undefined}
              aria-describedby={describedBy ? `${messageId} ${describedBy}` : messageId}
              disabled={disabled}
              {...props}
              value={amount}
              title={amount || undefined}
              onChange={(event) => {
                const clean = sanitizeAmountInput(event.target.value, token.decimals, amount)
                keepCaret(event.currentTarget, event.target.value, clean)
                update(clean)
              }}
              onPaste={(event) => {
                onPaste?.(event)
                if (event.defaultPrevented) return
                // Pasted amounts may be grouped or carry a symbol: "1,234.56", "1.234,56", "2.5 ETH".
                event.preventDefault()
                const input = event.currentTarget
                const start = input.selectionStart ?? amount.length
                const end = input.selectionEnd ?? amount.length
                const text = amount.slice(0, start) + event.clipboardData.getData("text") + amount.slice(end)
                const clean = sanitizeAmountInput(text, token.decimals, amount, { pasted: true })
                update(clean)
                // The caret goes after what was pasted, not to the end.
                const after = clean.length - (amount.length - end)
                requestAnimationFrame(() => input.setSelectionRange(after, after))
              }}
              className="w-full bg-transparent tabular-nums outline-none placeholder:text-muted-foreground/60 disabled:cursor-not-allowed"
            />
          </div>
        </div>
        <div className="ms-auto shrink-0">
          {children ?? (
            <span className="inline-flex items-center gap-2 text-base font-semibold">
              <TokenIcon token={token} size={28} />
              <span title={token.symbol} className="max-w-[5.5rem] truncate">
                {token.symbol}
              </span>
            </span>
          )}
        </div>
      </div>
      {/* A long message takes the whole row and the balance moves under it, instead of both squeezing. */}
      <div className="mt-1.5 flex min-h-5 flex-wrap items-start justify-between gap-x-3 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
        <span id={messageId} className={cn("min-w-0", problem ? "text-negative" : !warning && "truncate")}>
          {problem ??
            (warning ? (
              <span className="inline-flex items-start gap-1.5 text-foreground">
                <WarningIcon />
                {warning}
              </span>
            ) : worth !== undefined ? (
              <bdi>{formatFiat(worth, { compact: worth >= 1e9 })}</bdi>
            ) : (
              ""
            ))}
        </span>
        {balance !== undefined && (
          <span className="ms-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-x-1.5">
            <span className={cn(exceeds && "text-negative")}>
              {balanceLabel} <bdi>{formatAmount(balance, { maximumFractionDigits: 4, compact: true })}</bdi>
            </span>
            {max !== undefined && !isZeroAmount(balance) && (
              <button
                type="button"
                disabled={disabled || isZeroAmount(max)}
                title={reserve ? `Keeps ${formatAmount(reserve)} ${token.symbol} for network fees` : undefined}
                onClick={() => update(max)}
                className={cn(
                  // The after: box gives a finger more to hit than the word, without moving anything.
                  "relative -my-0.5 cursor-pointer touch-manipulation rounded-md px-1.5 py-0.5 text-xs font-semibold text-foreground select-none disabled:cursor-default",
                  "after:absolute after:-inset-x-1.5 after:-top-1 after:-bottom-2.5",
                  "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]",
                  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                )}
              >
                Max
              </button>
            )}
          </span>
        )}
      </div>
      {/* Screen readers hear a problem when it appears, not the USD value on every keystroke. */}
      <span className="sr-only" aria-live="polite">
        {problem ?? warning ?? ""}
      </span>
    </div>
  )
}

/**
 * A refused keystroke, or a comma turned into a point, makes React write the value back,
 * which sends the caret to the end. This puts it back where the person was typing.
 */
function keepCaret(input: HTMLInputElement, raw: string, clean: string) {
  if (clean === raw) return
  const position = Math.max(0, (input.selectionStart ?? clean.length) - (raw.length - clean.length))
  requestAnimationFrame(() => {
    if (document.activeElement === input) input.setSelectionRange(position, position)
  })
}

/** Width of an amount in digits: grouping and decimal marks are about half as wide. Never below 4. */
function digitWidths(text: string) {
  const digits = text.replace(/\D/g, "").length
  return Math.max(digits + (text.length - digits) * 0.5, 4)
}

function WarningIcon() {
  return (
    <svg
      className="mt-[3px] size-3.5 shrink-0 text-warning"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01" />
    </svg>
  )
}
