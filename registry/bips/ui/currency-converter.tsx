"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import {
  amountToConvert,
  compareMoney,
  convertMoney,
  currencyDigits,
  formatMoney,
  sumMoney,
  withLatinDigits,
} from "@/registry/bips/lib/payment-format"
import { CurrencySelect, type CurrencyOption } from "@/registry/bips/ui/currency-select"
import { MoneyInput } from "@/registry/bips/ui/money-input"

/** Which of the two amounts was typed: the other one is worked out from it. */
export type ConversionSide = "send" | "receive"

export interface ConversionRequest {
  /** ISO 4217 code of the money sent. */
  from: string
  /** ISO 4217 code of the money received. */
  to: string
  /** What was typed, as a decimal string: in `from` for the "send" side, in `to` for "receive". */
  amount: string
  /** Which amount was typed. */
  side: ConversionSide
}

export interface ConversionQuote {
  /** How much of `to` one unit of `from` gives, as a decimal string: "0.8421". */
  rate: string
  /** What you charge, in `from`, as a decimal string. It comes off before the rest is converted. */
  fee?: string
  /** Until when the rate holds: a Date, an ISO string or milliseconds. The converter counts down, then asks again. */
  expiresAt?: Date | string | number
  /** When the money gets there, in a few words: "By Tuesday". */
  arrival?: string
}

/** A conversion as it stands. */
export interface Conversion {
  /** ISO 4217 code of the money sent. */
  from: string
  /** ISO 4217 code of the money received. */
  to: string
  /** The full cost, fee included, as a decimal string. Empty until it is known. */
  sent: string
  /** What arrives, as a decimal string. Empty until it is known. */
  received: string
  /** The quote behind these amounts, or null while there is none for exactly them. */
  quote: ConversionQuote | null
}

export interface CurrencyConverterProps extends Omit<React.ComponentProps<"div">, "children" | "onChange"> {
  /** The currencies on offer, as codes or with a balance and an icon. A balance caps what can be sent. */
  currencies: (string | CurrencyOption)[]
  /** Code of the currency to send at first. Default: the first of `currencies`. */
  defaultFrom?: string
  /** Code of the currency to receive at first. Default: the first other one. */
  defaultTo?: string
  /** The amount to send at first, as a decimal string. */
  defaultAmount?: string
  /**
   * Prices a conversion. Asked again when an amount or a currency changes, and once a rate has
   * expired. Throw when there is no price: the converter says so and offers to try again.
   */
  getQuote: (request: ConversionRequest) => Promise<ConversionQuote>
  /** Called when an amount, a currency or the quote changes. */
  onChange?: (conversion: Conversion) => void
  /** Adds a button to go on with the conversion. It works only with a price that still holds. */
  onContinue?: (conversion: Conversion) => void
  /** Text of that button. Default "Continue". */
  continueLabel?: string
  /** The least that can be sent, in the currency sent. */
  min?: string
  /** The most that can be sent, in the currency sent. */
  max?: string
  /** Codes listed first in the currency lists. */
  recent?: string[]
  /** Text above the amount to send. Default "You send". */
  sendLabel?: string
  /** Text above the amount to receive. Default "They get". */
  receiveLabel?: string
  /** BCP 47 locale for amounts and currency names. Default "en-US". */
  locale?: string
}

// How long typing has to pause before a price is asked for.
const TYPING_PAUSE = 250
// A quote that arrives already expired (a clock that is off) must not be asked for in a loop.
const MIN_REFRESH = 5_000
// The longest delay a browser's timer takes.
const MAX_TIMER = 2 ** 31 - 1

interface Priced {
  /** The request it answers. */
  key: string
  /** The two currencies: its rate still means something for another amount of the same pair. */
  pair: string
  quote: ConversionQuote
  /** The rate no longer holds. */
  expired: boolean
}

/**
 * Sends money in one currency to arrive in another. Type either amount and the other follows, with
 * the fee, what is converted and the rate in between, and how long that rate holds.
 */
export function CurrencyConverter({
  currencies,
  defaultFrom,
  defaultTo,
  defaultAmount = "",
  getQuote,
  onChange,
  onContinue,
  continueLabel = "Continue",
  min,
  max,
  recent,
  sendLabel = "You send",
  receiveLabel = "They get",
  locale = "en-US",
  className,
  ...props
}: CurrencyConverterProps) {
  const [pair, setPair] = React.useState(() => startingPair(currencies, defaultFrom, defaultTo))
  const [typed, setTyped] = React.useState<{ side: ConversionSide; amount: string }>({
    side: "send",
    amount: defaultAmount,
  })
  const [priced, setPriced] = React.useState<Priced | null>(null)
  const [failedKey, setFailedKey] = React.useState<string | null>(null)
  const [attempt, setAttempt] = React.useState(0)

  const { from, to } = pair
  const pairKey = `${from}>${to}`
  const hasAmount = /[1-9]/.test(typed.amount)
  const request = hasAmount && from && to ? { from, to, ...typed } : null
  const key = request ? `${pairKey}:${typed.side}:${typed.amount.replace(/\.$/, "")}` : null

  // The effects below read the newest props without running again on every render.
  const latest = React.useRef({ request, getQuote, onChange })
  React.useEffect(() => {
    latest.current = { request, getQuote, onChange }
  })

  React.useEffect(() => {
    if (!key) return
    let stopped = false
    // The rate ran out while the page was in the background: ask on return, not for nobody.
    let waiting = false
    let timer = window.setTimeout(ask, TYPING_PAUSE)

    async function ask() {
      const asked = latest.current.request
      if (!asked) return
      let quote: ConversionQuote
      try {
        quote = readQuote(await latest.current.getQuote(asked), asked)
      } catch {
        if (!stopped) setFailedKey(key)
        return
      }
      if (stopped) return
      setFailedKey(null)
      setPriced({ key: key!, pair: `${asked.from}>${asked.to}`, quote, expired: false })
      const lasts = quote.expiresAt === undefined ? Number.NaN : new Date(quote.expiresAt).getTime() - Date.now()
      if (Number.isFinite(lasts)) timer = window.setTimeout(expire, Math.min(Math.max(lasts, MIN_REFRESH), MAX_TIMER))
    }
    function expire() {
      setPriced((current) => current && { ...current, expired: true })
      if (document.hidden) waiting = true
      else void ask()
    }
    function onVisible() {
      if (!waiting || document.hidden) return
      waiting = false
      void ask()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [key, attempt])

  const failed = key !== null && failedKey === key
  // Another amount at the last rate for this pair: close enough to follow the typing, and dimmed
  // until its own price arrives.
  const quote = !failed && priced?.pair === pairKey ? priced.quote : null
  const settled = quote !== null && priced?.key === key && !priced.expired
  const amounts = request && quote ? workOut(request, quote) : null
  const sent = typed.side === "send" ? typed.amount : (amounts?.sent ?? "")
  const received = typed.side === "receive" ? typed.amount : (amounts?.received ?? "")

  const conversion: Conversion = {
    from,
    to,
    sent: sent.replace(/\.$/, ""),
    received: received.replace(/\.$/, ""),
    quote: settled ? quote : null,
  }
  const state = React.useRef(conversion)
  React.useEffect(() => {
    state.current = conversion
  })
  React.useEffect(() => {
    latest.current.onChange?.(state.current)
  }, [conversion.from, conversion.to, conversion.sent, conversion.received, conversion.quote])

  const balance = balanceOf(currencies, from)
  // The digits of the fields, for every number around them.
  const latinLocale = withLatinDigits(locale)
  const money = (amount: string, currency: string) => formatMoney(amount, currency, { locale: latinLocale })
  // What stands in the way of going on, said on the button.
  const obstacle = !hasAmount
    ? "Enter an amount"
    : balance !== undefined && isMore(sent, balance)
      ? `Not enough ${from}`
      : max !== undefined && isMore(sent, max)
        ? `Send ${money(max, from)} at most`
        : min !== undefined && sent !== "" && isMore(min, sent)
          ? `Send ${money(min, from)} at least`
          : amounts && !/[1-9]/.test(amounts.received)
            ? "Too little to convert"
            : undefined
  const ready = settled && obstacle === undefined

  function flip() {
    setPair({ from: to, to: from })
    setTyped((current) => ({ ...current, amount: cut(current.amount, current.side === "send" ? to : from) }))
  }

  function pick(side: ConversionSide, code: string) {
    // Picking the currency on the other side means the other way round.
    if (code === (side === "send" ? to : from)) {
      flip()
      return
    }
    setPair(side === "send" ? { from: code, to } : { from, to: code })
    // 12.50 isn't an amount of yen.
    if (typed.side === side) setTyped({ side, amount: cut(typed.amount, code) })
  }

  const showsFee = priced === null || priced.quote.fee !== undefined
  const fee = hasAmount ? quote?.fee : undefined
  // Dimmed while they follow the typing at the last rate; back at once with their own price.
  const following = hasAmount && !settled && !failed

  return (
    <div {...props} className={cn("relative w-full", className)}>
      <MoneyInput
        label={sendLabel}
        value={sent}
        onValueChange={(amount) => setTyped({ side: "send", amount })}
        currency={from}
        locale={locale}
        balance={balance}
        min={min}
        max={max}
        className={cn(following && typed.side === "receive" && DIMMED)}
      >
        <CurrencySelect
          currencies={currencies}
          value={from}
          onValueChange={(code) => pick("send", code)}
          recent={recent}
          locale={latinLocale}
          align="end"
          aria-label={`${sendLabel} in`}
        />
      </MoneyInput>

      {/* From one amount to the other, along a line: what comes off, what is left, at which rate. */}
      <div className="@container relative px-[16px] py-1.5">
        <span aria-hidden className="absolute inset-y-0 start-[29px] w-px bg-border" />
        <dl className="relative text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
          {showsFee && (
            <>
              <Step sign="M4.5 8h7" label="Fee" dimmed={following}>
                {fee === undefined ? undefined : /[1-9]/.test(fee) ? money(fee, from) : "No fee"}
              </Step>
              <Step sign="M4.5 6h7M4.5 10h7" label="Converted" dimmed={following}>
                {amounts ? money(amounts.converted, from) : undefined}
              </Step>
            </>
          )}
          <div className="flex min-h-9 flex-wrap items-center gap-x-[10px]">
            <button
              type="button"
              onClick={flip}
              aria-label={`Switch to sending ${to}`}
              title="Switch currencies"
              className={cn(
                "relative grid size-[28px] shrink-0 cursor-pointer touch-manipulation place-items-center rounded-4xl border bg-card text-foreground shadow-xs select-none hover:bg-accent",
                "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95]",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                // A finger gets 44px.
                "before:absolute before:-inset-2"
              )}
            >
              <FlipIcon />
            </button>
            {failed ? (
              <>
                <dt className="min-w-0 flex-1 text-negative">Couldn&apos;t get a rate.</dt>
                <dd>
                  <button
                    type="button"
                    onClick={() => {
                      setFailedKey(null)
                      setAttempt((count) => count + 1)
                    }}
                    className="relative cursor-pointer rounded-md px-1 font-medium text-foreground underline underline-offset-2 after:absolute after:-inset-2 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    Try again
                  </button>
                </dd>
              </>
            ) : (
              <>
                <dt className="flex-auto whitespace-nowrap">
                  Rate
                  {settled && quote.expiresAt !== undefined && <TimeLeft until={quote.expiresAt} />}
                </dt>
                <dd
                  className={cn("ms-auto max-w-[calc(100%-38px)] text-end text-foreground", following && "opacity-60")}
                >
                  {quote ? (
                    <bdi>
                      1 {from} = {formatRate(quote.rate, latinLocale)} {to}
                    </bdi>
                  ) : hasAmount ? (
                    <Bar className="w-32" />
                  ) : (
                    "–"
                  )}
                </dd>
              </>
            )}
          </div>
        </dl>
      </div>

      <MoneyInput
        label={
          <span className="flex flex-wrap justify-between gap-x-3">
            <span>{receiveLabel}</span>
            {/* On a line that is always there, so its arrival moves nothing. */}
            {quote?.arrival && <span className="ms-auto min-w-0 text-end">{quote.arrival}</span>}
          </span>
        }
        aria-label={receiveLabel}
        value={received}
        onValueChange={(amount) => setTyped({ side: "receive", amount })}
        currency={to}
        locale={locale}
        className={cn(following && typed.side === "send" && DIMMED)}
      >
        <CurrencySelect
          currencies={currencies}
          value={to}
          onValueChange={(code) => pick("receive", code)}
          recent={recent}
          locale={latinLocale}
          align="end"
          aria-label={`${receiveLabel} in`}
        />
      </MoneyInput>

      {onContinue && (
        <button
          type="button"
          // Never `disabled`: the focus would drop to the page each time the price is refreshed.
          aria-disabled={!ready || undefined}
          onClick={() => {
            if (ready) onContinue(conversion)
          }}
          className={cn(
            "mt-2 min-h-14 w-full cursor-pointer touch-manipulation rounded-2xl px-4 py-3 text-base font-semibold text-balance select-none aria-disabled:cursor-default",
            "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
            obstacle || failed
              ? "bg-muted text-muted-foreground"
              : // It keeps its look while a price is on its way, rather than blinking at every pause in typing.
                "bg-primary text-primary-foreground",
            ready && "hover:bg-primary/90 active:scale-[0.97]"
          )}
        >
          {obstacle ?? continueLabel}
        </button>
      )}
      {/* The amount that wasn't typed changes without a word otherwise. */}
      <span role="status" className="sr-only">
        {failed
          ? "Couldn't get a rate."
          : !settled
            ? ""
            : typed.side === "send"
              ? `${receiveLabel} ${money(conversion.received, to)}`
              : `${sendLabel} ${money(conversion.sent, from)}`}
      </span>
    </div>
  )
}

/**
 * Both amounts of a conversion, worked out from the one that was typed: exactly, and cut to each
 * currency's own precision. For an amount to receive, the cost is rounded up, so it never falls short.
 */
function workOut(
  { amount, side, from, to }: ConversionRequest,
  { rate, fee = "0" }: ConversionQuote
): { sent: string; converted: string; received: string } {
  if (side === "receive") {
    const converted = amountToConvert(amount, rate, from)
    return { sent: sumMoney([converted, fee]), converted, received: amount }
  }
  const left = sumMoney([amount, `-${fee}`])
  const converted = isMore(left, "0") ? left : "0"
  return { sent: amount, converted, received: convertMoney(converted, rate, to) }
}

const DIMMED = "[&_[data-money-amount]]:opacity-60"

function Step({
  sign,
  label,
  dimmed,
  children,
}: {
  /** Path of its sign: what this line does to the amount above. */
  sign: string
  label: string
  dimmed: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-7 flex-wrap items-center gap-x-2.5">
      <dt className="flex flex-auto items-center gap-[10px]">
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="mx-[4px] size-[20px] shrink-0 rounded-full bg-muted"
        >
          <path d={sign} />
        </svg>
        {label}
      </dt>
      <dd className={cn("ms-auto text-foreground", dimmed && "opacity-60")}>
        {children ?? (dimmed ? <Bar className="w-16" /> : "–")}
      </dd>
    </div>
  )
}

/** ", held for 0:42": how long the rate is good for. */
function TimeLeft({ until }: { until: Date | string | number }) {
  const end = new Date(until).getTime()
  const now = React.useSyncExternalStore(
    everySecond,
    () => Math.floor(Date.now() / 1000),
    () => null
  )
  if (now === null || !Number.isFinite(end)) return null
  const seconds = Math.max(0, Math.floor(end / 1000) - now)
  // Past an hour there is nothing to hurry for.
  if (seconds >= 3600) return null
  return (
    <>
      {/* On a phone the rate itself needs the room. */}
      <span className="hidden @xs:inline"> held for</span> {Math.floor(seconds / 60)}:
      {String(seconds % 60).padStart(2, "0")}
    </>
  )
}

function everySecond(onChange: () => void) {
  const timer = window.setInterval(onChange, 1000)
  return () => window.clearInterval(timer)
}

/** A placeholder while the first price loads. It pulses only for people who haven't asked for less motion. */
function Bar({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("block h-3 rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", className)}
    />
  )
}

/** The quote as given, once its numbers can be used. Throws otherwise, which reads as no price. */
function readQuote(quote: ConversionQuote, request: ConversionRequest): ConversionQuote {
  if (!isMore(quote.rate, "0")) throw new Error(`Not an exchange rate: "${quote.rate}"`)
  workOut(request, quote)
  return quote
}

function isMore(a: string, b: string) {
  return a !== "" && b !== "" && compareMoney(a, b) > 0
}

/** Drops the decimals a currency doesn't have. */
function cut(amount: string, currency: string) {
  const [whole, fraction] = amount.split(".")
  const digits = currencyDigits(currency)
  return fraction === undefined || digits === 0 ? whole : `${whole}.${fraction.slice(0, digits)}`
}

/** Six significant digits: enough to check a rate by hand. Display only, so a float will do. */
function formatRate(rate: string, locale: string) {
  return new Intl.NumberFormat(locale, { maximumSignificantDigits: 6 }).format(Number(rate))
}

function codeOf(currency: string | CurrencyOption) {
  return typeof currency === "string" ? currency : currency.code
}

function balanceOf(currencies: (string | CurrencyOption)[], code: string) {
  const entry = currencies.find((currency) => codeOf(currency) === code)
  return typeof entry === "object" ? entry.balance : undefined
}

/** Two different currencies to start with, whatever the defaults say. */
function startingPair(currencies: (string | CurrencyOption)[], defaultFrom?: string, defaultTo?: string) {
  const codes = currencies.map(codeOf)
  const from = defaultFrom ?? codes.find((code) => code !== defaultTo) ?? ""
  const to = defaultTo !== undefined && defaultTo !== from ? defaultTo : (codes.find((code) => code !== from) ?? "")
  return { from, to }
}

function FlipIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-[14px]"
    >
      <path d="M8 4v16m0 0-4-4m4 4 4-4M16 20V4m0 0-4 4m4-4 4 4" />
    </svg>
  )
}
