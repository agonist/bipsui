"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { compareMoney, formatIban, formatMoney, numberMarks, sumMoney } from "@/registry/bips/lib/payment-format"
import { CashFlowChart, type CashFlowMonth } from "@/registry/bips/ui/cash-flow-chart"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { IbanInput } from "@/registry/bips/ui/iban-input"
import { MoneyInput } from "@/registry/bips/ui/money-input"
import { PaymentCard } from "@/registry/bips/ui/payment-card"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { SegmentedControl } from "@/registry/bips/ui/segmented-control"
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

type Move = Pick<BankTransaction, "title" | "description" | "amount" | "color">

interface Person {
  name: string
  iban: string
  color: string
}

type View = "add" | "who" | "new" | "amount" | "done" | "limit" | "details"

const FILTERS = [
  { value: "all", label: "All" },
  { value: "in", label: "In" },
  { value: "out", label: "Out" },
] as const

/** A card that keeps its size on a wide screen: what doesn't fit scrolls inside it. */
const PANEL = "flex min-h-0 min-w-0 flex-col rounded-4xl border bg-card text-card-foreground shadow-sm"
const SCROLL = "min-h-0 flex-1 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]"
const BUTTON =
  "touch-manipulation font-semibold select-none outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97] aria-disabled:pointer-events-none"
const PRIMARY = "bg-primary text-primary-foreground hover:bg-primary/90"
const QUIET = "bg-muted hover:bg-muted-foreground/20"
const OFF = "bg-muted text-muted-foreground"
/** The button at the bottom of a dialog. */
const WIDE = cn(
  "mt-auto min-h-14 w-full shrink-0 cursor-pointer rounded-2xl px-4 py-2 text-base [overflow-wrap:anywhere] aria-disabled:cursor-default",
  BUTTON
)

/**
 * A current account: the balance, money in and out, the statement, the card with its limit, and what is due.
 * It fills a wide screen without scrolling, and sending, adding or looking closer opens in a dialog.
 * Everything on it is counted from one list of transactions, so the numbers always agree.
 */
export function BankPage({ locale = "en-IE", className, ...props }: BankPageProps) {
  const [transactions, setTransactions] = useTransactions()
  const [frozen, setFrozen] = React.useState(false)
  const [limit, setLimit] = React.useState(CARD_LIMIT)
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["value"]>("all")
  // A new `run` starts the dialog afresh.
  const [dialog, setDialog] = React.useState<DialogState>({ open: false, view: "add", used: false, run: 0 })
  const loading = transactions === null
  const list = transactions ?? []
  const money = (value: string) => formatMoney(value, CURRENCY, { locale })

  // Declined money never moved. Everything else has left the account, or is on its way out.
  const moved = list.filter((transaction) => transaction.status !== "declined")
  const balance = sumMoney([OPENING_BALANCE, ...moved.map((transaction) => transaction.amount)])
  const pending = sumMoney(moved.filter(({ status }) => status === "pending").map(({ amount }) => unsigned(amount)))
  const thisMonth = moved.filter((transaction) => monthOf(transaction.date) === monthOf(new Date()))
  const spentOnCard = (waiting: boolean) =>
    sumMoney(
      thisMonth
        .filter((transaction) => transaction.card && (transaction.status === "pending") === waiting)
        .map((transaction) => unsigned(transaction.amount))
    )
  /** The same task again goes on where it was left, unless it was finished. */
  const show = (view: View, about?: string) =>
    setDialog((last) => {
      const resumed = last.view === view && last.about === about && !last.used
      return { open: true, view, about, used: false, run: resumed ? last.run : last.run + 1 }
    })
  const finish = () => setDialog((current) => ({ ...current, used: true }))

  return (
    <main
      {...props}
      className={cn("flex min-h-dvh flex-col bg-background text-foreground lg:h-dvh lg:min-h-[44rem]", className)}
    >
      <header className="mx-auto flex w-full max-w-[96rem] shrink-0 items-center justify-between gap-4 px-5 pt-4 pb-3 sm:px-7">
        <h1 className="text-xl font-semibold tracking-tight">Current account</h1>
        <div className="flex min-w-0 items-center gap-2.5 text-sm font-medium">
          <span className="truncate max-sm:sr-only">{HOLDER}</span>
          <Disc name={HOLDER} color="#0F766E" size={32} />
        </div>
      </header>

      {/* On a phone the card and its limit come right after the balance. On a wide screen they get a column. */}
      <div className="mx-auto grid w-full max-w-[96rem] flex-1 grid-cols-1 gap-3 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:min-h-0 lg:grid-cols-[19rem_minmax(0,1fr)_21rem] lg:grid-rows-[17.5rem_minmax(0,1fr)]">
        <section aria-label="Balance" className={cn(PANEL, "@container p-5")}>
          <div className="text-sm text-muted-foreground">Available</div>
          {loading ? (
            <div className="flex h-11 items-center">
              <div className="h-9 w-44 animate-pulse rounded-lg bg-muted" />
            </div>
          ) : (
            <RollingNumber
              value={balance}
              format={(value) => money(String(value))}
              decimalSeparator={numberMarks(locale).decimal}
              // A long balance shrinks until it fits.
              style={{ fontSize: `min(2.25rem, ${(165 / money(balance).length).toFixed(1)}cqi)` }}
              className="flex h-11 items-center font-semibold tracking-tight"
            />
          )}
          <p className="min-h-5 text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">
            {!loading && compareMoney(pending, "0") > 0 && (
              <>
                <bdi>{money(pending)}</bdi> still pending
              </>
            )}
          </p>
          <div className="my-4 flex items-end justify-between gap-3">
            <div className="min-w-0 text-[0.8125rem] leading-5">
              <div className="text-muted-foreground">IBAN</div>
              <bdi className="font-medium tabular-nums">{formatIban(IBAN)}</bdi>
            </div>
            <CopyButton text={IBAN} label="Copy the IBAN" />
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            {(["add", "who"] as const).map((view) => (
              <button
                key={view}
                type="button"
                aria-haspopup="dialog"
                aria-disabled={loading || undefined}
                onClick={() => !loading && show(view)}
                className={cn(
                  "min-h-12 flex-1 basis-24 cursor-pointer rounded-2xl px-3 py-2 text-[0.9375rem] aria-disabled:cursor-default aria-disabled:opacity-50",
                  BUTTON,
                  view === "who" ? PRIMARY : QUIET
                )}
              >
                {view === "add" ? "Add money" : "Send"}
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="bank-flow" className={cn(PANEL, "p-5 max-lg:order-1")}>
          <h2 id="bank-flow" className="sr-only">
            In and out
          </h2>
          <CashFlowChart
            months={monthsWith(thisMonth)}
            loading={loading}
            currency={CURRENCY}
            locale={locale}
            className="flex min-h-0 flex-1 flex-col"
            plotClassName="h-40 lg:h-auto lg:min-h-0 lg:flex-1"
          />
        </section>

        <div className="grid grid-cols-1 gap-3 sm:max-lg:grid-cols-2 lg:row-span-2 lg:min-h-0 lg:grid-rows-[auto_auto_minmax(0,1fr)]">
          <Card frozen={frozen} onFrozenChange={setFrozen} />
          <section aria-label="Card limit" className={cn(PANEL, "justify-center p-5")}>
            {loading ? (
              <div aria-hidden className="h-[8.875rem] animate-pulse rounded-2xl bg-muted" />
            ) : (
              <SpendingLimit
                label="Card limit"
                spent={spentOnCard(false)}
                pending={spentOnCard(true)}
                limit={limit}
                currency={CURRENCY}
                locale={locale}
                resetsAt={firstOfNextMonth()}
                onEdit={() => show("limit")}
              />
            )}
          </section>
          <section aria-labelledby="bank-due" className={cn(PANEL, "p-3 sm:max-lg:col-span-2")}>
            <h2 id="bank-due" className="px-2 pt-1.5 pb-1 text-base font-semibold">
              Coming up
            </h2>
            <ComingUp loading={loading} locale={locale} className={SCROLL} />
          </section>
        </div>

        <section
          aria-labelledby="bank-transactions"
          className={cn(PANEL, "p-3 max-lg:order-2 lg:col-span-2 lg:col-start-1 lg:row-start-2")}
        >
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 ps-2">
            <h2 id="bank-transactions" className="text-base font-semibold">
              Transactions
            </h2>
            <SegmentedControl
              options={FILTERS}
              value={filter}
              onValueChange={setFilter}
              size="sm"
              aria-label="Show"
              className="w-52"
            />
          </div>
          <TransactionList
            key={filter}
            transactions={list.filter(
              ({ amount }) => filter === "all" || amount.startsWith("-") === (filter === "out")
            )}
            loading={loading}
            locale={locale}
            onTransactionClick={({ id }) => show("details", id)}
            className={SCROLL}
          />
        </section>
      </div>

      <BankDialog
        key={dialog.run}
        open={dialog.open}
        onDismiss={() => setDialog((current) => ({ ...current, open: false }))}
        start={dialog.view}
        about={list.find(({ id }) => id === dialog.about)}
        balance={balance}
        limit={limit}
        locale={locale}
        onLimitChange={(next) => {
          setLimit(next)
          finish()
        }}
        onMove={(transaction) => {
          setTransactions((current) => [
            { ...transaction, id: `new-${current?.length}`, currency: CURRENCY, date: new Date() },
            ...(current ?? []),
          ])
          finish()
        }}
      />
    </main>
  )
}

interface DialogState {
  open: boolean
  view: View
  /** Id of the transaction to show, for "details". */
  about?: string
  /** Something was sent, added or saved with it. */
  used: boolean
  run: number
}

interface BankDialogProps {
  open: boolean
  onDismiss: () => void
  /** The view it opens on. */
  start: View
  /** The transaction to show, for "details". */
  about?: BankTransaction
  balance: string
  limit: string
  locale: string
  onLimitChange: (limit: string) => void
  onMove: (move: Move) => void
}

/** Everything there is to do with the account. The steps of one task share a height, so none of them moves the next. */
function BankDialog({ open, onDismiss, start, about, balance, limit, locale, onLimitChange, onMove }: BankDialogProps) {
  const [view, setView] = React.useState(start)
  const [busy, setBusy] = React.useState(false)
  const [person, setPerson] = React.useState<Person>()
  const [draft, setDraft] = React.useState({ name: "", iban: "", valid: false })
  const [amount, setAmount] = React.useState(start === "limit" ? limit : "")
  const [note, setNote] = React.useState("")

  const money = (value: string) => formatMoney(value, CURRENCY, { locale })
  const sending = start === "who"
  const hasAmount = /[1-9]/.test(amount)
  const ready = hasAmount && !busy && !(sending && compareMoney(amount, balance) > 0)
  const isNew = person !== undefined && !PEOPLE.includes(person)
  const canSave = hasAmount && compareMoney(amount, HIGHEST_LIMIT) <= 0

  async function move(event: React.FormEvent) {
    event.preventDefault()
    if (!ready) return
    setBusy(true)
    // Your request goes here. Add the transaction once it answers.
    await wait(700)
    if (sending && person)
      onMove({
        title: person.name,
        description: note.trim() || "Sent by you",
        amount: `-${sumMoney([amount])}`,
        color: person.color,
      })
    else onMove({ title: "Top-up", description: "From your savings", amount: sumMoney([amount]), color: "#0F9D8F" })
    setBusy(false)
    setView("done")
  }

  const titles: Record<View, React.ReactNode> = {
    add: "Add money",
    who: "Who is it for?",
    new: "Someone new",
    amount: `Send to ${person?.name}`,
    done: sending ? "Sent" : "Added",
    limit: "Card limit",
    details: about?.title,
  }
  const back: Partial<Record<View, View>> = { new: "who", amount: isNew ? "new" : "who" }

  return (
    <FlowDialog
      open={open}
      onOpenChange={onDismiss}
      title={titles[view]}
      step={view}
      onBack={back[view] && (() => setView(back[view]!))}
      busy={busy}
      className={view === "limit" || view === "details" ? undefined : "min-h-[28rem]"}
    >
      {view === "who" && (
        <>
          <ul className="-mx-2">
            {PEOPLE.map((option) => (
              <li key={option.name}>
                <button
                  type="button"
                  onClick={() => {
                    setPerson(option)
                    setView("amount")
                  }}
                  className={cn(
                    "flex min-h-15 w-full cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 text-start hover:bg-accent",
                    BUTTON,
                    "font-normal active:scale-[0.99]"
                  )}
                >
                  <Disc name={option.name} color={option.color} size={40} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{option.name}</span>
                    <span className="block truncate text-[0.8125rem] text-muted-foreground tabular-nums">
                      <bdi>{maskIban(option.iban)}</bdi>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setView("new")} className={cn(WIDE, QUIET)}>
            Someone new
          </button>
        </>
      )}

      {view === "new" && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.valid || draft.name.trim() === "") return
            setPerson({ name: draft.name.trim(), iban: draft.iban, color: "#475569" })
            setView("amount")
          }}
          className="flex flex-1 flex-col gap-3"
        >
          <Field
            data-autofocus
            label="Full name"
            value={draft.name}
            autoComplete="off"
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          <IbanInput
            value={draft.iban}
            locale={locale}
            onValueChange={(iban, { valid }) => setDraft({ ...draft, iban, valid })}
          />
          <button
            type="submit"
            aria-disabled={!draft.valid || draft.name.trim() === "" || undefined}
            className={cn(WIDE, draft.valid && draft.name.trim() ? PRIMARY : OFF)}
          >
            Continue
          </button>
        </form>
      )}

      {(view === "add" || view === "amount") && (
        <form onSubmit={move} className="flex flex-1 flex-col gap-3">
          {/* What is sent is what the button said: nothing changes on the way. */}
          <div inert={busy} className="space-y-3">
            <MoneyInput
              data-autofocus
              label="Amount"
              value={amount}
              onValueChange={setAmount}
              currency={CURRENCY}
              locale={locale}
              balance={sending ? balance : undefined}
              balanceLabel="Available"
              hint={sending ? undefined : "From your savings. Arrives at once."}
              quickAmounts={sending ? ["10", "20", "50"] : ["50", "100", "200"]}
            />
            {sending && (
              <Field
                label="Note"
                placeholder="Optional"
                value={note}
                maxLength={60}
                autoComplete="off"
                onChange={(event) => setNote(event.target.value)}
              />
            )}
          </div>
          <button type="submit" aria-disabled={!ready || undefined} className={cn(WIDE, ready || busy ? PRIMARY : OFF)}>
            {busy
              ? sending
                ? "Sending"
                : "Adding"
              : !hasAmount
                ? "Enter an amount"
                : !ready
                  ? "Not enough money"
                  : sending
                    ? `Send ${money(amount)}`
                    : `Add ${money(amount)}`}
          </button>
        </form>
      )}

      {view === "done" && (
        <>
          <div className="m-auto flex flex-col items-center py-6 text-center">
            <Check />
            <p className="mt-5 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums">
              <bdi>{money(amount)}</bdi>
            </p>
            <p className="mt-1.5 text-sm text-pretty text-muted-foreground">
              {sending ? `is on its way to ${person?.name}` : "is in your account"}
            </p>
          </div>
          <button type="button" onClick={onDismiss} className={cn(WIDE, QUIET)}>
            Done
          </button>
        </>
      )}

      {view === "limit" && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!canSave) return
            onLimitChange(sumMoney([amount]))
            onDismiss()
          }}
          className="flex flex-1 flex-col gap-5"
        >
          <MoneyInput
            data-autofocus
            label="Each month"
            value={amount}
            onValueChange={setAmount}
            currency={CURRENCY}
            locale={locale}
            max={HIGHEST_LIMIT}
            hint="Payments over it are declined"
            quickAmounts={["500", "1500", "3000"]}
          />
          <button type="submit" aria-disabled={!canSave || undefined} className={cn(WIDE, canSave ? PRIMARY : OFF)}>
            Save
          </button>
        </form>
      )}

      {view === "details" && about && <Details transaction={about} locale={locale} />}
    </FlowDialog>
  )
}

function Details({ transaction, locale }: { transaction: BankTransaction; locale: string }) {
  const { title, description, amount, color, date, status = "completed", card } = transaction
  const incoming = !amount.startsWith("-")
  const rows = [
    ["Status", { pending: "Pending", completed: "Completed", declined: "Declined, nothing was taken" }[status]],
    ["When", new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short" }).format(new Date(date))],
    [incoming ? "Paid to" : "Paid with", card ? `Debit card ending in ${CARD_LAST_FOUR}` : "Current account"],
    ["What for", description],
  ]
  return (
    <>
      <div className="flex flex-col items-center pt-2 pb-6 text-center">
        <Disc name={title} color={color ?? "#64748B"} size={56} />
        <p
          className={cn(
            "mt-4 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums",
            incoming && "text-positive",
            status === "declined" && "text-muted-foreground line-through decoration-1"
          )}
        >
          <bdi>{formatMoney(amount, CURRENCY, { locale, sign: incoming ? "always" : "auto" })}</bdi>
        </p>
      </div>
      <dl className="divide-y rounded-2xl bg-muted/60 px-4 text-sm">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label} className="flex flex-wrap justify-between gap-x-6 py-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            )
        )}
      </dl>
    </>
  )
}

function ComingUp({ loading, locale, className }: { loading: boolean; locale: string; className?: string }) {
  if (loading)
    return (
      <div aria-hidden className={cn("space-y-3 p-2", className)}>
        {[0, 1, 2].map((row) => (
          <div key={row} className="h-10 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    )
  const day = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" })
  return (
    <ul className={className}>
      {DUE.map(({ title, inDays, amount, color }) => (
        <li key={title} className="flex flex-wrap items-center gap-x-3 px-2 py-2">
          <Disc name={title} color={color} size={36} />
          <div className="min-w-0 flex-1 basis-20">
            <div className="truncate text-sm font-medium">{title}</div>
            <div className="text-[0.8125rem] text-muted-foreground">{day.format(at(-inDays, 8, 0))}</div>
          </div>
          <div className="ms-auto text-sm font-medium tabular-nums">
            <bdi>{formatMoney(amount, CURRENCY, { locale })}</bdi>
          </div>
        </li>
      ))}
    </ul>
  )
}

function Card({ frozen, onFrozenChange }: { frozen: boolean; onFrozenChange: (frozen: boolean) => void }) {
  const [revealed, setRevealed] = React.useState(false)
  const [number, setNumber] = React.useState(CARD_LAST_FOUR)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <section aria-label="Card" className="space-y-2">
      <PaymentCard
        number={number}
        brand="mastercard"
        holder={HOLDER}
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
          "min-h-11 w-full cursor-pointer rounded-2xl border bg-card px-4 text-sm hover:bg-accent",
          BUTTON,
          "font-medium"
        )}
      >
        {frozen ? "Unfreeze card" : "Freeze card"}
      </button>
    </section>
  )
}

/** A text field that looks like the money and IBAN ones. */
function Field({ label, ...props }: Omit<React.ComponentProps<"input">, "className"> & { label: string }) {
  return (
    <label className="block rounded-2xl border border-transparent bg-muted/60 px-4 py-3 focus-within:border-ring/40 focus-within:bg-muted/40">
      <span className="block text-sm text-muted-foreground">{label}</span>
      <input
        type="text"
        {...props}
        className="mt-1 w-full bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
      />
    </label>
  )
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = React.useState(false)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          // No clipboard on plain http or in a frame without permission.
          return
        }
        setCopied(true)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setCopied(false), 1600)
      }}
      className={cn(
        "relative -my-1.5 -me-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-4xl text-muted-foreground before:absolute before:-inset-1.5 hover:bg-accent hover:text-foreground",
        BUTTON
      )}
    >
      <svg {...ICON} className={cn("col-start-1 row-start-1 size-4", copied && "opacity-0")}>
        <path d="M9 9h10v10H9zM5 15V5h10" />
      </svg>
      <svg {...ICON} className={cn("col-start-1 row-start-1 size-4 text-positive", !copied && "opacity-0")}>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      <span role="status" className="sr-only">
        {copied && "Copied"}
      </span>
    </button>
  )
}

function Disc({ name, color, size }: { name: string; color: string; size: number }) {
  return (
    <span
      aria-hidden
      style={{ background: color, width: size, height: size, fontSize: size * 0.4 }}
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white select-none"
    >
      {Array.from(name)[0]}
    </span>
  )
}

const ICON = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.25,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const

function Check() {
  return (
    <span className="grid size-[64px] place-items-center rounded-full bg-positive/15 text-positive">
      <svg {...ICON} className="size-[32px]">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

/*
 * Sample data. Swap everything below for your own: the balance, the months and the transactions
 * from your bank's API, and the card number from your card provider.
 */

const CURRENCY = "EUR"
const HOLDER = "Mara Okafor"
const IBAN = "IE64IRCE92050112345678"
const CARD_LAST_FOUR = "4444"
const CARD_LIMIT = "1500.00"
const HIGHEST_LIMIT = "10000.00"
/** What was on the account before the transactions below. */
const OPENING_BALANCE = "2183.46"

const PEOPLE: Person[] = [
  { name: "Theo Lind", iban: "SE4550000000058398257466", color: "#9A5BD6" },
  { name: "Jo Lindqvist", iban: "DE89370400440532013000", color: "#2F6FDE" },
  { name: "Ana Prado", iban: "ES9121000418450200051332", color: "#C2571A" },
  { name: "Sam Byrne", iban: "IE29AIBK93115212345678", color: "#0F766E" },
]

/** What leaves by itself. `inDays`: how far away it is. */
const DUE = [
  { title: "Spotify", inDays: 3, amount: "10.99", color: "#1DB954" },
  { title: "Gym", inDays: 6, amount: "39.00", color: "#B45309" },
  { title: "Vodafone", inDays: 9, amount: "25.00", color: "#E60000" },
  { title: "Savings", inDays: 12, amount: "300.00", color: "#0F9D8F" },
  { title: "Rent", inDays: 28, amount: "1150.00", color: "#64748B" },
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

/** "DE89 •••• 3000": enough to tell two accounts apart. */
const maskIban = (iban: string) => `${iban.slice(0, 4)} •••• ${iban.slice(-4)}`

/** "2026-12", in the viewer's own zone. */
function monthOf(date: Date | string | number) {
  const day = new Date(date)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}`
}

function firstOfNextMonth() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() + 1, 1)
}

/** `days` ago, or ahead when negative, at a set time in the viewer's own zone. */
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
    { title: "Theo Lind", description: "Dinner on Friday", amount: "24.50", date: at(2, 19, 48), color: "#9A5BD6" },
    { title: "Ikea", description: "Home", amount: "-214.80", date: at(4, 15, 20), card: true, color: "#0058A3" },
    { title: "Electric Ireland", description: "Bills", amount: "-88.37", date: at(5, 6, 0), color: "#E4572E" },
    { title: "Lidl", description: "Groceries", amount: "-51.06", date: at(6, 18, 41), card: true, color: "#0050AA" },
    { title: "Dunnes", description: "Clothes", amount: "-74.00", date: at(8, 13, 5), card: true, color: "#111827" },
    { title: "Ana Prado", description: "Concert tickets", amount: "58.00", date: at(8, 20, 12), color: "#C2571A" },
    { title: "Dublin Bus", description: "Travel", amount: "-30.00", date: at(9, 8, 22), card: true, color: "#CA8A04" },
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

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
