"use client"

import * as React from "react"
import { flushSync } from "react-dom"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { fromKeyboard, revealMotion, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { compareMoney, formatIban, formatMoney, numberMarks, sumMoney } from "@/registry/bips/lib/payment-format"
import { CashFlowChart, type CashFlowMonth } from "@/registry/bips/ui/cash-flow-chart"
import { MoneyInput } from "@/registry/bips/ui/money-input"
import { PaymentCard } from "@/registry/bips/ui/payment-card"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { SpendingLimit } from "@/registry/bips/ui/spending-limit"
import { TransactionList, type Transaction } from "@/registry/bips/ui/transaction-list"

export interface BankPageProps extends Omit<React.ComponentProps<"main">, "children"> {
  /** BCP 47 locale for dates and amounts. Default "en-IE". */
  locale?: string
}

/** A transaction, and whether it was paid with the card: those count against the card's limit. */
interface BankTransaction extends Transaction {
  card?: boolean
}

type Move = "add" | "send"

const AMOUNT_ID = "bank-amount"

const CARD = "rounded-[1.75rem] border bg-card text-card-foreground shadow-sm"
const BUTTON =
  "touch-manipulation text-base font-semibold select-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]"
const PRIMARY = "bg-primary text-primary-foreground hover:bg-primary/90"
const QUIET = "bg-muted hover:bg-accent"
const FOCUS = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"

/**
 * A current account: the balance, money in and out, the statement, and the card with its limit.
 * Everything on it is counted from one list of transactions, so the numbers always agree.
 */
export function BankPage({ locale = "en-IE", className, ...props }: BankPageProps) {
  const [transactions, setTransactions] = useTransactions()
  const [frozen, setFrozen] = React.useState(false)
  const loading = transactions === null
  const list = transactions ?? []

  // Declined money never moved. Everything else has left the account, or is on its way out.
  const moved = list.filter((transaction) => transaction.status !== "declined")
  const balance = sumMoney([OPENING_BALANCE, ...moved.map((transaction) => transaction.amount)])
  const thisMonth = moved.filter((transaction) => monthOf(transaction.date) === monthOf(new Date()))
  const spentOnCard = (pending: boolean) =>
    sumMoney(
      thisMonth
        .filter((transaction) => transaction.card && (transaction.status === "pending") === pending)
        .map((transaction) => unsigned(transaction.amount))
    )

  function add(transaction: Pick<BankTransaction, "title" | "description" | "amount" | "color">) {
    setTransactions((current) => [
      { ...transaction, id: `new-${current?.length}`, currency: CURRENCY, date: new Date() },
      ...(current ?? []),
    ])
  }

  return (
    <main {...props} className={cn("min-h-dvh bg-background text-foreground", className)}>
      <div className="mx-auto w-full max-w-5xl px-4 pt-5 pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-6 lg:pt-8">
        <header className="px-1">
          <h1 className="text-xl font-semibold tracking-tight">Current account</h1>
          <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
            <bdi>{formatIban(IBAN)}</bdi>
          </p>
        </header>

        {/* On a phone the card and its limit come right after the balance. On a wide screen they get a column. */}
        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-5">
          <section aria-label="Balance" className={cn(CARD, "@container p-5")}>
            <Balance balance={balance} loading={loading} locale={locale} onMove={add} />
          </section>

          <div className="grid grid-cols-1 gap-4 sm:max-lg:grid-cols-2 sm:max-lg:items-start lg:sticky lg:top-5 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:gap-5">
            <Card frozen={frozen} onFrozenChange={setFrozen} />
            <section aria-label="Card limit" className={cn(CARD, "p-5")}>
              {loading ? (
                <div aria-hidden className="h-[8.375rem] animate-pulse rounded-2xl bg-muted" />
              ) : (
                <SpendingLimit
                  label="Card limit"
                  spent={spentOnCard(false)}
                  pending={spentOnCard(true)}
                  limit={CARD_LIMIT}
                  currency={CURRENCY}
                  locale={locale}
                  resetsAt={firstOfNextMonth()}
                />
              )}
            </section>
          </div>

          <section aria-labelledby="bank-flow" className={cn(CARD, "p-5")}>
            <h2 id="bank-flow" className="mb-3 text-base font-semibold">
              In and out
            </h2>
            <CashFlowChart months={monthsWith(thisMonth)} loading={loading} currency={CURRENCY} locale={locale} />
          </section>

          <section aria-labelledby="bank-transactions" className={cn(CARD, "p-3")}>
            <h2 id="bank-transactions" className="px-2 pt-2 pb-1 text-base font-semibold">
              Transactions
            </h2>
            <TransactionList transactions={list} loading={loading} locale={locale} />
          </section>
        </div>
      </div>
    </main>
  )
}

interface BalanceProps {
  balance: string
  loading: boolean
  locale: string
  onMove: (transaction: Pick<BankTransaction, "title" | "description" | "amount" | "color">) => void
}

function Balance({ balance, loading, locale, onMove }: BalanceProps) {
  const reduceMotion = usePrefersReducedMotion()
  const [move, setMove] = React.useState<Move | null>(null)
  const [instant, setInstant] = React.useState(false)
  const buttons = React.useRef<Record<Move, HTMLButtonElement | null>>({ add: null, send: null })
  const money = (value: string | number) => formatMoney(value, CURRENCY, { locale })

  function show(next: Move | null) {
    const keyboard = fromKeyboard()
    flushSync(() => {
      setInstant(keyboard)
      setMove(next)
    })
  }

  /** Opens a form with the caret in its amount, so a phone's keypad comes up with it. */
  function open(next: Move) {
    show(next)
    document.getElementById(AMOUNT_ID)?.focus({ preventScroll: true })
  }

  /** Closes the form and hands focus back to the button that opened it. */
  function close() {
    const from = move
    show(null)
    if (from) buttons.current[from]?.focus({ preventScroll: true })
  }

  return (
    <>
      <div className="text-sm text-muted-foreground">Available</div>
      {loading ? (
        <div className="flex h-11 items-center">
          <div className="h-9 w-44 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : (
        <RollingNumber
          value={balance}
          format={money}
          decimalSeparator={numberMarks(locale).decimal}
          // A long balance shrinks until it fits.
          style={{ fontSize: `min(2.25rem, ${(165 / money(balance).length).toFixed(1)}cqi)` }}
          className="flex h-11 items-center font-semibold tracking-tight"
        />
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {(["add", "send"] as const).map((kind) => (
          <button
            key={kind}
            ref={(node) => {
              buttons.current[kind] = node
            }}
            type="button"
            aria-expanded={move === kind}
            disabled={loading}
            onClick={() => (move === kind ? close() : open(kind))}
            className={cn(
              "min-h-12 flex-1 basis-32 rounded-2xl px-4 py-2 disabled:opacity-50",
              BUTTON,
              FOCUS,
              kind === "add" ? PRIMARY : QUIET
            )}
          >
            {kind === "add" ? "Add money" : "Send"}
          </button>
        ))}
      </div>
      <AnimatePresence initial={false} custom={instant}>
        {move && (
          <motion.div
            // One form at a time: switching between the two keeps the height and only changes what's in it.
            key="form"
            {...revealMotion(reduceMotion, instant)}
            // The room around it is for the focus rings, which overflow-hidden would cut.
            className="-mx-1 -mb-1 overflow-hidden px-1 pb-1"
          >
            <MoveForm
              key={move}
              move={move}
              balance={balance}
              locale={locale}
              onCancel={close}
              onMove={(transaction) => {
                onMove(transaction)
                close()
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

interface MoveFormProps extends Pick<BalanceProps, "balance" | "locale" | "onMove"> {
  move: Move
  onCancel: () => void
}

/** Adding money or sending it. Either ends up in the transactions, and so in every number on the page. */
function MoveForm({ move, balance, locale, onMove, onCancel }: MoveFormProps) {
  const [amount, setAmount] = React.useState("")
  const [person, setPerson] = React.useState(PEOPLE[0])
  const sending = move === "send"
  const hasAmount = /[1-9]/.test(amount)
  const ready = hasAmount && !(sending && compareMoney(amount, balance) > 0)
  const shown = formatMoney(amount || "0", CURRENCY, { locale })

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!ready) return
    // Your request goes here. Add the transaction once it answers.
    if (sending)
      onMove({ title: person.name, description: "Sent by you", amount: `-${sumMoney([amount])}`, color: person.color })
    else onMove({ title: "Top-up", description: "From your savings", amount: sumMoney([amount]), color: "#0F9D8F" })
  }

  return (
    <form onSubmit={submit} className="space-y-3 pt-4">
      {sending && (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 px-1 text-sm text-muted-foreground">To</legend>
          {PEOPLE.map((option) => (
            <label
              key={option.name}
              className="relative flex min-h-10 cursor-pointer touch-manipulation items-center gap-2 rounded-full border py-1 ps-1.5 pe-3.5 text-sm font-medium transition-[scale,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none before:absolute before:inset-x-0 before:-inset-y-0.5 hover:bg-accent active:scale-[0.97] has-[:checked]:border-foreground/60 has-[:checked]:bg-accent has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
            >
              <input
                type="radio"
                name="person"
                checked={person.name === option.name}
                onChange={() => setPerson(option)}
                className="sr-only"
              />
              <span
                aria-hidden
                style={{ background: option.color }}
                className="grid size-[28px] shrink-0 place-items-center rounded-full text-[13px] font-semibold text-white"
              >
                {option.name[0]}
              </span>
              {option.name}
            </label>
          ))}
        </fieldset>
      )}
      <MoneyInput
        id={AMOUNT_ID}
        label="Amount"
        value={amount}
        onValueChange={setAmount}
        currency={CURRENCY}
        locale={locale}
        balance={sending ? balance : undefined}
        balanceLabel="Available"
        hint={sending ? undefined : "Arrives at once"}
        quickAmounts={sending ? ["10", "20", "50"] : ["50", "100", "200"]}
        onKeyDown={(event) => event.key === "Escape" && onCancel()}
      />
      <button
        type="submit"
        aria-disabled={!ready || undefined}
        className={cn(
          "min-h-14 w-full rounded-2xl px-4 py-2 [overflow-wrap:anywhere] aria-disabled:pointer-events-none",
          BUTTON,
          FOCUS,
          ready ? PRIMARY : "bg-muted text-muted-foreground"
        )}
      >
        {!hasAmount ? "Enter an amount" : sending ? `Send ${shown} to ${person.name}` : `Add ${shown}`}
      </button>
    </form>
  )
}

function Card({ frozen, onFrozenChange }: { frozen: boolean; onFrozenChange: (frozen: boolean) => void }) {
  const [revealed, setRevealed] = React.useState(false)
  const [number, setNumber] = React.useState(CARD_LAST_FOUR)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <section aria-label="Card" className="space-y-3">
      <PaymentCard
        number={number}
        brand="mastercard"
        holder="Mara Okafor"
        expiry="08/29"
        cvc="314"
        label="Debit"
        color="oklch(0.42 0.08 165)"
        frozen={frozen}
        revealed={revealed}
        onRevealedChange={(next) => {
          setRevealed(next)
          // Ask your card provider for the full number only now. Until it comes, the digits shimmer.
          window.clearTimeout(timer.current)
          if (next) timer.current = window.setTimeout(() => setNumber("5555555555554444"), 700)
        }}
        className="max-w-none"
      />
      <button
        type="button"
        aria-pressed={frozen}
        onClick={() => {
          onFrozenChange(!frozen)
          setRevealed(false)
        }}
        className={cn(
          "min-h-11 w-full rounded-2xl border bg-card px-4 text-sm font-medium hover:bg-accent",
          BUTTON,
          FOCUS
        )}
      >
        {frozen ? "Unfreeze card" : "Freeze card"}
      </button>
    </section>
  )
}

/*
 * Sample data. Swap everything below for your own: the balance, the months and the transactions
 * from your bank's API, and the card number from your card provider.
 */

const CURRENCY = "EUR"
const IBAN = "IE64IRCE92050112345678"
const CARD_LAST_FOUR = "4444"
const CARD_LIMIT = "1500.00"
/** What was on the account before the transactions below. */
const OPENING_BALANCE = "2183.46"

const PEOPLE = [
  { name: "Theo", color: "#9A5BD6" },
  { name: "Jo", color: "#2F6FDE" },
  { name: "Ana", color: "#C2571A" },
]

/** The months before this one, latest last. This month is counted from its transactions. */
const PAST_MONTHS = [
  { in: "3240.00", out: "2871.35" },
  { in: "3240.00", out: "3904.18" },
  { in: "3618.50", out: "2446.02" },
  { in: "3240.00", out: "2790.77" },
  { in: "4180.00", out: "3121.64" },
]

function monthsWith(thisMonth: BankTransaction[]): CashFlowMonth[] {
  const now = new Date()
  const total = (sign: "in" | "out") =>
    sumMoney(
      thisMonth
        .filter((transaction) => transaction.amount.startsWith("-") === (sign === "out"))
        .map((transaction) => unsigned(transaction.amount))
    )
  return [
    ...PAST_MONTHS.map((month, index) => ({
      ...month,
      month: monthOf(new Date(now.getFullYear(), now.getMonth() - PAST_MONTHS.length + index, 1)),
    })),
    { month: monthOf(now), in: total("in"), out: total("out") },
  ]
}

const unsigned = (amount: string) => amount.replace("-", "")

/** "2026-12", in the viewer's own zone. */
function monthOf(date: Date | string | number) {
  const day = new Date(date)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}`
}

function firstOfNextMonth() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() + 1, 1)
}

/** `days` ago at a set time, in the viewer's own zone. */
function at(days: number, hours: number, minutes: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(hours, minutes, 0, 0)
  return date
}

function sampleTransactions(): BankTransaction[] {
  const now = Date.now()
  const rows: Omit<BankTransaction, "id" | "currency">[] = [
    {
      title: "Pret A Manger",
      description: "Eating out",
      amount: "-8.45",
      date: now - 18 * 60_000,
      status: "pending",
      card: true,
      color: "#8A1538",
    },
    {
      title: "Tesco",
      description: "Groceries",
      amount: "-36.12",
      date: now - 95 * 60_000,
      card: true,
      color: "#00539F",
    },
    { title: "Northwind Ltd", description: "Salary", amount: "3240.00", date: at(1, 7, 30), color: "#2F6FDE" },
    { title: "Rent", description: "Standing order", amount: "-1150.00", date: at(1, 8, 0), color: "#64748B" },
    {
      title: "Steam",
      description: "Games",
      amount: "-59.99",
      date: at(1, 22, 3),
      status: "declined",
      card: true,
      color: "#1B2838",
    },
    {
      title: "Irish Rail",
      description: "Dublin to Cork",
      amount: "-62.00",
      date: at(2, 7, 16),
      card: true,
      color: "#00833E",
    },
    { title: "Theo", description: "Dinner on Friday", amount: "24.50", date: at(2, 19, 48), color: "#9A5BD6" },
    { title: "Ikea", description: "Home", amount: "-214.80", date: at(4, 15, 20), card: true, color: "#0058A3" },
    { title: "Electric Ireland", description: "Bills", amount: "-88.37", date: at(5, 6, 0), color: "#E4572E" },
    { title: "Lidl", description: "Groceries", amount: "-51.06", date: at(6, 18, 41), card: true, color: "#0050AA" },
  ]
  return rows.map((row, index) => ({ ...row, id: `sample-${index}`, currency: CURRENCY }))
}

/** The account's transactions. Null until they load, in the browser: their dates are the viewer's. */
function useTransactions() {
  const state = React.useState<BankTransaction[] | null>(null)
  const [, setTransactions] = state
  React.useEffect(() => {
    const load = window.setTimeout(() => setTransactions(sampleTransactions()), 600)
    // The pending lunch goes through a little later.
    const settle = window.setTimeout(() => {
      setTransactions(
        (current) => current?.map((row) => (row.status === "pending" ? { ...row, status: "completed" } : row)) ?? null
      )
    }, 9000)
    return () => {
      window.clearTimeout(load)
      window.clearTimeout(settle)
    }
  }, [setTransactions])
  return state
}
