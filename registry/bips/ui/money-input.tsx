"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import {
  compareMoney,
  currencyDigits,
  currencySymbol,
  formatMoney,
  formatMoneyInput,
  numberMarks,
  parseMoney,
  reformatInput,
  toLatinDigits,
  withLatinDigits,
} from "@/registry/bips/lib/payment-format"
import { useFormReset } from "@/registry/bips/lib/use-form-reset"

export interface MoneyInputProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "children" | "size" | "min" | "max"
> {
  /** The amount, as a decimal string: "1234.5". Pass it with `onValueChange` to control the field. */
  value?: string
  /** The starting amount when the field keeps its own state. */
  defaultValue?: string
  /** Called with the amount as a decimal string, whatever marks the locale writes. Empty when the field is. */
  onValueChange?: (value: string) => void
  /** ISO 4217 code. Its decimals cap what can be typed: two for euros, none for yen. Default "USD". */
  currency?: string
  /** BCP 47 locale for grouping, the decimal mark and the side the symbol goes on. Default "en-US". */
  locale?: string
  /** Text above the amount, such as "You send". */
  label?: React.ReactNode
  /** What can be spent, as a decimal string. Shown under the amount; more than it is a problem. */
  balance?: string
  /** Word in front of the balance. Default "Balance". */
  balanceLabel?: string
  /** The least you accept. Said once the field is left, not while the first digits go in. */
  min?: string
  /** The most you accept, said at once. */
  max?: string
  /** Amounts offered as one-tap chips under the field, such as ["20", "50", "100"]. */
  quickAmounts?: string[]
  /** A quiet line under the amount, such as a fee or an arrival date. A problem takes its place. */
  hint?: React.ReactNode
  /** A problem your app found. */
  error?: string
  /** Submits the amount with a form under this name, as a plain decimal: "1234.5". */
  name?: string
  /** Replaces the currency code on the right, for example with a CurrencySelect. */
  children?: React.ReactNode
}

/**
 * An amount of money: groups the digits as they are typed, in the marks of the person's locale,
 * and gives back an exact decimal string. Pastes in any country's format land as they were meant.
 */
export function MoneyInput({
  value,
  defaultValue = "",
  onValueChange,
  currency = "USD",
  locale = "en-US",
  label,
  balance,
  balanceLabel = "Balance",
  min,
  max,
  quickAmounts,
  hint,
  error,
  children,
  name,
  form,
  className,
  id,
  ref,
  disabled,
  placeholder = "0",
  onBlur,
  onFocus,
  onPaste,
  "aria-describedby": describedBy,
  ...props
}: MoneyInputProps) {
  const generatedId = React.useId()
  const inputId = id ?? `money-${generatedId.replace(/[^\w-]/g, "")}`
  const messageId = `${inputId}-message`
  const [ownValue, setOwnValue] = React.useState(defaultValue)
  const [focused, setFocused] = React.useState(false)
  const [left, setLeft] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)
  // The decimal mark was typed with the key this locale groups with: see `handleChange`.
  const borrowedMark = React.useRef(false)

  const digits = currencyDigits(currency)
  const marks = numberMarks(locale)
  const { symbol, position } = currencySymbol(currency, locale)
  const amount = value ?? ownValue
  const shown = formatMoneyInput(amount, locale)

  useFormReset(inputRef, () => {
    setLeft(false)
    update(defaultValue)
  })

  function update(next: string) {
    if (next === amount) return
    if (value === undefined) setOwnValue(next)
    onValueChange?.(next)
  }

  /** The digits and at most one mark in a piece of the field's text, as the amount holds them. */
  function clean(text: string) {
    let result = ""
    for (const character of toLatinDigits(text)) {
      if (/\d/.test(character)) result += character
      else if (character === marks.decimal && digits > 0 && !result.includes(".")) result += "."
    }
    return result.replace(/^0+(?=\d)/, "")
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const { inputType, data } = event.nativeEvent as InputEvent
    let next = input.value
    let caret = input.selectionStart ?? next.length

    // The other mark is a decimal mark too: a phone's keypad has one key, and it may be the wrong one.
    const otherMark = (data === "." || data === ",") && data !== marks.decimal
    if (otherMark && digits > 0 && !amount.includes(".")) {
      next = next.slice(0, caret - 1) + marks.decimal + next.slice(caret)
      borrowedMark.current = true
    } else if (data === marks.decimal || !amount.includes(".")) {
      borrowedMark.current = false
    }

    let result = reformatInput(
      {
        previous: shown,
        next,
        caret,
        deletion:
          inputType === "deleteContentBackward"
            ? "backward"
            : inputType === "deleteContentForward"
              ? "forward"
              : undefined,
      },
      clean,
      (text) => formatMoneyInput(text, locale)
    )

    const [whole, fraction = ""] = result.clean.split(".")
    if (fraction.length > digits) {
      // "1,000" typed by hand: the comma read as a decimal mark, until a third digit says it was grouping.
      const grouping = borrowedMark.current && fraction.length === digits + 1 && fraction.length === 3
      if (!grouping) {
        restore(input, shown, next.length)
        return
      }
      borrowedMark.current = false
      const joined = formatMoneyInput(whole + fraction, locale)
      result = { value: joined, clean: whole + fraction, caret: joined.length }
    }
    // Whole parts past fifteen digits are a stuck key, not money.
    if (whole.length > 15 || result.value === shown) {
      restore(input, shown, next.length)
      return
    }
    caret = result.caret
    flushSync(() => update(result.clean))
    input.setSelectionRange(caret, caret)
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    onPaste?.(event)
    if (event.defaultPrevented) return
    event.preventDefault()
    const input = event.currentTarget
    const text = event.clipboardData.getData("text")
    const start = input.selectionStart ?? shown.length
    const end = input.selectionEnd ?? shown.length
    // Bare digits go in at the caret. Anything written as money replaces the field: two amounts are never joined.
    const inPlace = /^\d+$/.test(text.trim()) && (start > 0 || end < shown.length)
    const pasted = inPlace
      ? clean(shown.slice(0, start) + text.trim() + shown.slice(end))
      : parseMoney(text, currency, locale)
    if (pasted === undefined || (pasted.split(".")[1]?.length ?? 0) > digits || pasted.split(".")[0].length > 15) return
    borrowedMark.current = false
    const after = inPlace ? shown.length - end : 0
    flushSync(() => update(pasted))
    const caret = Math.max(0, input.value.length - after)
    input.setSelectionRange(caret, caret)
  }

  const hasAmount = /[1-9]/.test(amount)
  const settled = left && !focused
  const exceeds = hasAmount && balance !== undefined && compareMoney(amount, balance) > 0
  const latinLocale = withLatinDigits(locale)
  const money = (text: string) => formatMoney(text, currency, { locale: latinLocale })
  const problem =
    error ??
    (exceeds
      ? "More than you have"
      : max !== undefined && hasAmount && compareMoney(amount, max) > 0
        ? `The most is ${money(max)}`
        : min !== undefined && hasAmount && settled && compareMoney(amount, min) < 0
          ? `The least is ${money(min)}`
          : undefined)

  const withLine =
    Boolean(hint) || balance !== undefined || min !== undefined || max !== undefined || error !== undefined
  const describing = [withLine && messageId, describedBy].filter(Boolean).join(" ")

  const sign = (
    <span
      aria-hidden
      // "$50", but "50 €" and "CHF 50".
      className={cn(
        "shrink-0",
        position === "after" ? "ps-[0.2em]" : /[a-z]$/i.test(symbol) && "pe-[0.2em]",
        shown === "" && "text-muted-foreground/60"
      )}
    >
      {symbol}
    </span>
  )

  return (
    <div className={cn("relative w-full", className)}>
      <div
        className={cn(
          "rounded-2xl border border-transparent bg-muted/60 px-4 py-3.5",
          "has-[[data-money-input]:focus]:border-ring/40 has-[[data-money-input]:focus]:bg-muted/40",
          problem && "border-negative/30 has-[[data-money-input]:focus]:border-negative/50",
          disabled && "opacity-60"
        )}
      >
        {label && (
          <label htmlFor={inputId} className="mb-1.5 block text-sm text-muted-foreground">
            {label}
          </label>
        )}
        {name && (
          <input
            type="hidden"
            name={name}
            form={form}
            value={amount.replace(/\.$/, "").replace(/^\./, "0.")}
            disabled={disabled}
          />
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {/* Amounts are never cut: the type shrinks until the digits fit, from 2rem down to 0.875rem, and
              when even that is too wide the currency moves under the amount. */}
          {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- widens the field's target; the keys go to the field */}
          <div
            className="@container min-w-[min(100%,calc(var(--chars)*0.53rem))] flex-1 cursor-text"
            style={{ "--chars": textWidth(shown || placeholder, symbol) } as React.CSSProperties}
            onMouseDown={(event) => {
              if (event.target === inputRef.current || disabled) return
              event.preventDefault()
              inputRef.current?.focus()
            }}
          >
            <div
              dir="ltr"
              data-money-amount=""
              className="flex h-10 items-baseline text-[length:clamp(0.875rem,calc(100cqi/var(--chars)*1.6),2rem)] leading-10 font-medium tracking-tight rtl:justify-end"
            >
              {position === "before" && sign}
              {/* The field is as wide as its text, so a symbol after the number stays beside it. */}
              <span className="relative min-w-0">
                <span aria-hidden className="invisible whitespace-pre tabular-nums">
                  {shown || placeholder}
                </span>
                <input
                  ref={inputRef}
                  id={inputId}
                  data-money-input=""
                  inputMode={digits > 0 ? "decimal" : "numeric"}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label={label ? undefined : `Amount in ${currency}`}
                  aria-invalid={problem ? true : undefined}
                  aria-describedby={describing || undefined}
                  disabled={disabled}
                  placeholder={placeholder}
                  {...props}
                  form={form}
                  value={shown}
                  onChange={handleChange}
                  onPaste={handlePaste}
                  onFocus={(event) => {
                    setFocused(true)
                    onFocus?.(event)
                  }}
                  onBlur={(event) => {
                    setFocused(false)
                    setLeft(true)
                    borrowedMark.current = false
                    // "12." is a finished "12" once the field is left.
                    if (amount.endsWith(".")) update(amount.slice(0, -1))
                    onBlur?.(event)
                  }}
                  // Two pixels of room for the caret after the last digit.
                  className="absolute inset-y-0 left-0 w-[calc(100%+2px)] bg-transparent tabular-nums outline-none placeholder:text-muted-foreground/60 disabled:cursor-not-allowed"
                />
              </span>
              {position === "after" && sign}
            </div>
          </div>
          <div className="ms-auto shrink-0">
            {children ?? <span className="text-base font-semibold text-muted-foreground">{currency}</span>}
          </div>
        </div>
        {withLine && (
          <div className="mt-1.5 flex min-h-5 flex-wrap items-start justify-between gap-x-3 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
            <span id={messageId} className={cn("min-w-0", problem && "text-negative")}>
              {problem ?? hint}
            </span>
            {balance !== undefined && (
              <button
                type="button"
                disabled={disabled || !/[1-9]/.test(balance) || balance.startsWith("-")}
                aria-label={`${balanceLabel} ${money(balance)}, use it all`}
                onClick={() => update(trimZeros(balance, digits))}
                className={cn(
                  "relative ms-auto -me-1.5 max-w-full cursor-pointer touch-manipulation rounded-md px-1.5 text-end select-none disabled:cursor-default",
                  "after:absolute after:-inset-x-1 after:-top-1.5 after:-bottom-3",
                  "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:hover:bg-accent enabled:hover:text-foreground enabled:active:scale-[0.97]",
                  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                  exceeds && "text-negative"
                )}
              >
                {balanceLabel} {money(balance)}
              </button>
            )}
          </div>
        )}
      </div>

      {quickAmounts && quickAmounts.length > 0 && (
        <div role="group" aria-label="Quick amounts" className="mt-2 flex flex-wrap gap-1.5">
          {quickAmounts.map((quick) => {
            const active = hasAmount && compareMoney(amount, quick) === 0
            return (
              <button
                key={quick}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => update(quick)}
                className={cn(
                  "h-9 min-w-max flex-1 cursor-pointer touch-manipulation rounded-4xl border px-3 text-sm font-medium tabular-nums select-none disabled:cursor-default",
                  "transition-[scale,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                  active ? "border-foreground/25 bg-accent" : "bg-card hover:bg-accent"
                )}
              >
                {wholeMoney(quick, currency, latinLocale)}
              </button>
            )
          })}
        </div>
      )}

      {/* Screen readers hear a problem when it appears, not the hint on every keystroke. */}
      <span className="sr-only" aria-live="polite">
        {problem ?? ""}
      </span>
    </div>
  )
}

/** A refused keystroke puts the text back with the caret where it was; React would send it to the end. */
function restore(input: HTMLInputElement, shown: string, attempted: number) {
  const caret = Math.max(0, (input.selectionStart ?? shown.length) - (attempted - shown.length))
  input.value = shown
  input.setSelectionRange(caret, caret)
}

/** The balance as a person would type it: "1250.00" → "1250", "12.50" → "12.50". */
function trimZeros(amount: string, digits: number) {
  const [whole, fraction = ""] = amount.split(".")
  const cents = fraction.slice(0, digits).padEnd(digits, "0")
  return /[1-9]/.test(cents) ? `${whole}.${cents}` : whole
}

/** "$20" on a chip, not "$20.00"; "$12.50" keeps its cents. */
function wholeMoney(amount: string, currency: string, locale: string) {
  const text = formatMoney(amount, currency, { locale })
  if (/\.\d*[1-9]/.test(amount)) return text
  const { decimal } = numberMarks(locale)
  const at = text.lastIndexOf(decimal)
  return at === -1 || currencyDigits(currency) === 0
    ? text
    : text.slice(0, at) + text.slice(at + decimal.length + currencyDigits(currency))
}

/** Width of an amount in digits, its symbol included: marks are about half as wide. Never below 4. */
function textWidth(text: string, symbol: string) {
  const digits = text.replace(/\D/g, "").length
  return Math.max(digits + (text.length - digits) * 0.5 + symbol.length * 1.1 + 0.4, 4)
}
