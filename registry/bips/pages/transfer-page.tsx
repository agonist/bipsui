"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { compareMoney, convertMoney, formatIban, formatMoney, sumMoney } from "@/registry/bips/lib/payment-format"
import {
  CurrencyConverter,
  type Conversion,
  type ConversionQuote,
  type ConversionRequest,
} from "@/registry/bips/ui/currency-converter"
import type { CurrencyOption } from "@/registry/bips/ui/currency-select"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { HoldButton } from "@/registry/bips/ui/hold-button"
import { IbanInput } from "@/registry/bips/ui/iban-input"
import { PriceChart, type PricePoint } from "@/registry/bips/ui/price-chart"
import { TransferTracker, type TransferStep } from "@/registry/bips/ui/transfer-tracker"

export interface TransferPageProps extends Omit<React.ComponentProps<"main">, "children"> {
  /** What can be sent and received, with a balance where the person holds some. */
  currencies?: CurrencyOption[]
  /** BCP 47 locale for dates and amounts. Default "en-IE". */
  locale?: string
}

interface Recipient {
  name: string
  iban: string
  color: string
}

interface Transfer {
  id: number
  recipient: Recipient
  from: string
  to: string
  sent: string
  received: string
  rate: string
  fee: string
  arrival: string
  /** When each step was done, in order. The next one is in progress; one for every step means it has arrived. */
  times: number[]
}

type View = "who" | "new" | "review" | "sent" | "details"

interface DialogState {
  open: boolean
  /** The view it opens on. */
  view: View
  /** What to send. */
  conversion?: Conversion
  /** Who to send it to, when that is known from the start. */
  recipient?: Recipient
  /** Something was sent with it. */
  used: boolean
  run: number
}

/** From this width on there is a panel for the transfer someone looks at. Below, it opens in a dialog. */
const WIDE_QUERY = "(min-width: 80rem)"

/** A card that keeps its size on a wide screen: what doesn't fit scrolls inside it. */
const PANEL = "flex min-h-0 min-w-0 flex-col rounded-4xl border bg-card text-card-foreground shadow-sm"
const SCROLL = "min-h-0 flex-1 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]"
const BUTTON =
  "touch-manipulation font-semibold select-none outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97] aria-disabled:pointer-events-none"
const ROW = cn("flex min-h-15 w-full cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 text-start", BUTTON)
const PRIMARY = "bg-primary text-primary-foreground hover:bg-primary/90"
const QUIET = "bg-muted hover:bg-muted-foreground/20"
/** The button at the bottom of a dialog. */
const WIDE = cn(
  "mt-auto min-h-14 w-full shrink-0 cursor-pointer rounded-2xl px-4 py-2 text-base aria-disabled:cursor-default",
  BUTTON
)
/** One of two buttons side by side. */
const ACTION = cn("min-h-12 cursor-pointer rounded-2xl px-3 py-2 text-[0.9375rem] aria-disabled:cursor-default", BUTTON)

/**
 * Sending money abroad: the amount and its rate, how the rate has moved, and where every transfer is.
 * It fills a wide screen without scrolling. Who it is for and one last look open in a dialog, which keeps
 * what was filled in, so going back costs nothing.
 */
export function TransferPage({ currencies = CURRENCIES, locale = "en-IE", className, ...props }: TransferPageProps) {
  const [transfers, addTransfer] = useTransfers()
  const [spent, setSpent] = React.useState<Record<string, string>>({})
  const [selected, setSelected] = React.useState<number>()
  const [pair, setPair] = React.useState({ from: "EUR", to: "GBP" })
  // A new `run` starts the dialog afresh.
  const [dialog, setDialog] = React.useState<DialogState>({ open: false, view: "who", used: false, run: 0 })
  const loading = transfers === null
  const shown = transfers?.find(({ id }) => id === selected) ?? transfers?.[0]
  const held = React.useMemo(
    () =>
      currencies.map((currency) =>
        currency.balance === undefined || spent[currency.code] === undefined
          ? currency
          : { ...currency, balance: sumMoney([currency.balance, `-${spent[currency.code]}`]) }
      ),
    [currencies, spent]
  )
  const balance = held.find(({ code }) => code === shown?.from)?.balance

  /** Going on with an amount picks up where it was left, unless that one was sent. */
  const show = (view: View, order?: Pick<DialogState, "conversion" | "recipient">) =>
    setDialog((last) => {
      const resumed = view === "who" && last.view === "who" && !last.used
      return { open: true, view, ...order, used: false, run: resumed ? last.run : last.run + 1 }
    })

  return (
    <main
      {...props}
      className={cn("flex min-h-dvh flex-col bg-background text-foreground lg:h-dvh lg:min-h-[46rem]", className)}
    >
      <header className="mx-auto flex w-full max-w-[96rem] shrink-0 items-center justify-between gap-4 px-5 pt-4 pb-3 sm:px-7">
        <h1 className="text-xl font-semibold tracking-tight">Send money</h1>
        <div className="flex min-w-0 items-center gap-2.5 text-sm font-medium">
          <span className="truncate max-sm:sr-only">Mara Okafor</span>
          <Disc name="Mara Okafor" color="#0F766E" size={32} />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[96rem] flex-1 grid-cols-1 gap-3 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:min-h-0 lg:grid-cols-[26rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] xl:grid-cols-[26rem_minmax(0,1fr)_25rem]">
        <section aria-label="Amount" className={cn(PANEL, "p-2")}>
          <CurrencyConverter
            currencies={held}
            defaultFrom="EUR"
            defaultTo="GBP"
            defaultAmount="500"
            getQuote={getQuote}
            locale={locale}
            onChange={({ from, to }) =>
              setPair((current) => (current.from === from && current.to === to ? current : { from, to }))
            }
            onContinue={(conversion) => show("who", { conversion })}
          />
        </section>

        <section aria-label="Rate" className={cn(PANEL, "p-5 max-lg:order-1")}>
          <Rate key={`${pair.from}${pair.to}`} {...pair} locale={locale} />
        </section>

        <section
          aria-labelledby="transfer-list"
          className={cn(PANEL, "p-3 lg:col-start-2 lg:row-span-2 lg:row-start-1")}
        >
          <h2 id="transfer-list" className="shrink-0 px-2 pt-1.5 pb-2 text-base font-semibold">
            Your transfers
          </h2>
          {loading ? (
            <div aria-hidden className={cn("space-y-3 p-2", SCROLL)}>
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-12 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : (
            // By when they were sent, so none changes place on the day it arrives.
            <div className={cn(SCROLL, "relative")}>
              {byMonth(transfers, locale).map(([month, sent]) => (
                <section key={month} aria-label={month} className="pb-2">
                  <h3 className="bg-card px-2 py-1.5 text-[0.8125rem] font-medium text-muted-foreground lg:sticky lg:top-0 lg:z-10">
                    {month}
                  </h3>
                  <ul className="space-y-0.5">
                    {sent.map((transfer) => (
                      <li key={transfer.id}>
                        <TransferRow
                          transfer={transfer}
                          locale={locale}
                          current={shown === transfer}
                          onClick={() => {
                            setSelected(transfer.id)
                            if (!window.matchMedia(WIDE_QUERY).matches) show("details")
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>

        <section
          aria-label="Transfer"
          className={cn(PANEL, "p-5 max-xl:hidden xl:col-start-3 xl:row-span-2 xl:row-start-1")}
        >
          {shown && (
            <Details
              key={shown.id}
              transfer={shown}
              locale={locale}
              balance={balance}
              onAgain={async () => show("review", { conversion: await priceAgain(shown), recipient: shown.recipient })}
              panel
            />
          )}
        </section>
      </div>

      <TransferDialog
        key={dialog.run}
        open={dialog.open}
        onDismiss={() => setDialog((current) => ({ ...current, open: false }))}
        start={dialog.view}
        conversion={dialog.conversion}
        to={dialog.recipient}
        transfer={shown}
        balance={balance}
        locale={locale}
        onPrice={(conversion) => setDialog((current) => ({ ...current, conversion }))}
        onSend={(recipient, conversion) => {
          setSelected(addTransfer(recipient, conversion))
          setSpent((current) => ({
            ...current,
            [conversion.from]: sumMoney([current[conversion.from] ?? "0", conversion.sent]),
          }))
          setDialog((current) => ({ ...current, used: true }))
        }}
      />
    </main>
  )
}

interface TransferDialogProps {
  open: boolean
  onDismiss: () => void
  /** The view it opens on. */
  start: View
  /** What to send. */
  conversion?: Conversion
  /** Who gets it, when that is known from the start. */
  to?: Recipient
  /** The transfer to look at: the one just sent, or one from the list. */
  transfer?: Transfer
  /** What is left of the currency that transfer was paid in. */
  balance?: string
  locale: string
  /** Called with a new price for what is about to be sent. */
  onPrice: (conversion: Conversion) => void
  onSend: (recipient: Recipient, conversion: Conversion) => void
}

/** Sending, from who it is for to where it is. Its steps share a height, so none of them moves the next. */
function TransferDialog({
  open,
  onDismiss,
  start,
  conversion,
  to,
  transfer,
  balance,
  locale,
  onPrice,
  onSend,
}: TransferDialogProps) {
  const [view, setView] = React.useState(start)
  const [busy, setBusy] = React.useState(false)
  const [repriced, setRepriced] = React.useState(false)
  const [recipient, setRecipient] = React.useState(to)
  const [draft, setDraft] = React.useState({ name: "", iban: "", valid: false })
  const named = draft.name.trim() !== ""
  const ready = named && draft.valid

  async function send() {
    if (!recipient || !conversion) return
    // There is no going back meanwhile: what gets sent has to be what was on the screen.
    setBusy(true)
    setRepriced(false)
    try {
      const expiresAt = conversion.quote?.expiresAt
      if (expiresAt !== undefined && new Date(expiresAt).getTime() < Date.now()) {
        // The new amounts go on the screen first, and sending them takes another hold.
        onPrice(await priceAgain(conversion))
        setRepriced(true)
        throw new Error("The quote has expired")
      }
      // Your request goes here. Throw when it fails: the button says so and can be held again.
      await wait(1200)
      onSend(recipient, conversion)
      setView("sent")
    } finally {
      setBusy(false)
    }
  }

  const arrived = transfer !== undefined && hasArrived(transfer)
  const titles: Record<View, React.ReactNode> = {
    who: "Who is it for?",
    new: "Someone new",
    review: "Check and send",
    sent: arrived ? "It's there" : "On its way",
    details: transfer?.recipient.name,
  }
  const isNew = recipient !== undefined && !SAVED.includes(recipient)
  const back: Partial<Record<View, View>> = {
    new: "who",
    review: start === "who" ? (isNew ? "new" : "who") : start === "details" ? "details" : undefined,
  }

  return (
    <FlowDialog
      open={open}
      onOpenChange={onDismiss}
      title={titles[view]}
      step={view}
      onBack={back[view] && (() => setView(back[view]!))}
      busy={busy}
      className={start === "details" ? "min-h-[43rem]" : "min-h-[33rem]"}
    >
      {view === "who" && (
        <>
          <ul className="-mx-2">
            {SAVED.map((person) => (
              <li key={person.iban}>
                <button
                  type="button"
                  onClick={() => {
                    setRecipient(person)
                    setView("review")
                  }}
                  className={cn(ROW, "font-normal hover:bg-accent active:scale-[0.99]")}
                >
                  <Disc name={person.name} color={person.color} size={40} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium [overflow-wrap:anywhere]">{person.name}</span>
                    <span className="block text-[0.8125rem] text-muted-foreground tabular-nums">
                      <bdi>
                        {person.iban.slice(0, 4)} •••• {person.iban.slice(-4)}
                      </bdi>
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
            if (!ready) return
            setRecipient({ name: draft.name.trim(), iban: draft.iban, color: "#475569" })
            setView("review")
          }}
          className="flex flex-1 flex-col gap-3"
        >
          <label className="block rounded-2xl border border-transparent bg-muted/60 px-4 py-3 focus-within:border-ring/40 focus-within:bg-muted/40">
            <span className="block text-sm text-muted-foreground">Full name</span>
            <input
              data-autofocus
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              autoComplete="off"
              enterKeyHint="next"
              placeholder="As their bank knows it"
              className="mt-1 w-full bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
            />
          </label>
          <IbanInput
            value={draft.iban}
            locale={locale}
            onValueChange={(iban, { valid }) => setDraft({ ...draft, iban, valid })}
          />
          <button
            type="submit"
            aria-disabled={!ready || undefined}
            className={cn(WIDE, ready ? PRIMARY : "bg-muted text-muted-foreground")}
          >
            {!named ? "Enter a name" : draft.valid ? "Continue" : "Enter an IBAN"}
          </button>
        </form>
      )}

      {view === "review" && conversion && recipient && (
        <>
          <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-4">
            <Disc name={recipient.name} color={recipient.color} size={44} />
            <div className="min-w-0">
              <div className="text-sm [overflow-wrap:anywhere] text-muted-foreground">{recipient.name} gets</div>
              <div className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums">
                <bdi>{formatMoney(conversion.received, conversion.to, { locale })}</bdi>
              </div>
            </div>
          </div>
          <Facts
            className="mt-4 mb-5"
            rows={[
              ["IBAN", formatIban(recipient.iban)],
              ["Arrives", conversion.quote?.arrival ?? "–"],
              ["Rate", `1 ${conversion.from} = ${conversion.quote?.rate} ${conversion.to}`],
              [
                "We convert",
                formatMoney(sumMoney([conversion.sent, `-${conversion.quote?.fee ?? "0"}`]), conversion.from, {
                  locale,
                }),
              ],
              ["Our fee", formatMoney(conversion.quote?.fee ?? "0", conversion.from, { locale })],
            ]}
          />
          <HoldButton
            className="mt-auto"
            doneLabel="Sent"
            errorMessage={repriced ? "That rate ran out. Check the new amount." : undefined}
            errorSide="top"
            onConfirm={send}
          >
            Hold to send {formatMoney(conversion.sent, conversion.from, { locale })}
          </HoldButton>
        </>
      )}

      {view === "sent" && transfer && (
        <>
          <div className="mb-6 rounded-2xl bg-muted/60 p-4">
            <div className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums">
              <bdi>{formatMoney(transfer.received, transfer.to, { locale })}</bdi>
            </div>
            <div className="text-sm [overflow-wrap:anywhere] text-muted-foreground">to {transfer.recipient.name}</div>
          </div>
          <Tracker transfer={transfer} locale={locale} />
          <button type="button" onClick={onDismiss} className={cn(WIDE, QUIET)}>
            Done
          </button>
        </>
      )}

      {view === "details" && transfer && (
        <Details
          transfer={transfer}
          locale={locale}
          balance={balance}
          onAgain={async () => {
            onPrice(await priceAgain(transfer))
            setRecipient(transfer.recipient)
            setView("review")
          }}
        />
      )}
    </FlowDialog>
  )
}

function TransferRow({
  transfer,
  locale,
  current,
  onClick,
}: {
  transfer: Transfer
  locale: string
  /** It is the one shown next to the list, where there is room for that. */
  current: boolean
  onClick: () => void
}) {
  const { recipient, from, to, sent, received, times, arrival } = transfer
  const arrived = hasArrived(transfer)
  return (
    <button
      type="button"
      aria-current={current || undefined}
      onClick={onClick}
      className={cn(
        ROW,
        "flex-wrap font-normal hover:bg-accent/60 focus-visible:ring-inset active:scale-[0.99]",
        current && "xl:bg-muted xl:hover:bg-muted"
      )}
    >
      <Disc name={recipient.name} color={recipient.color} size={40} />
      <span className="min-w-0 flex-1 basis-24">
        <span className="block truncate text-sm font-medium">{recipient.name}</span>
        <span className={cn("block truncate text-[0.8125rem]", arrived ? "text-muted-foreground" : "font-medium")}>
          {arrived ? `Arrived ${dayOf(times.at(-1)!, locale)}` : `On its way, ${lowerFirst(arrival, locale)}`}
        </span>
      </span>
      <span className="ms-auto text-end text-sm tabular-nums">
        <span className="block font-medium">
          <bdi>{formatMoney(received, to, { locale })}</bdi>
        </span>
        <span className="block text-[0.8125rem] text-muted-foreground">
          <bdi>{formatMoney(sent, from, { locale })}</bdi>
        </span>
      </span>
    </button>
  )
}

interface DetailsProps {
  transfer: Transfer
  locale: string
  /** What is left of the currency it was paid in. */
  balance?: string
  /** Prices the same transfer again and opens it. */
  onAgain: () => Promise<void>
  /** Shown next to the list, with its own heading and scrolling, rather than in a dialog. */
  panel?: boolean
}

/** One transfer: what it came to, where it is, the small print, and sending it again. */
function Details({ transfer, locale, balance, onAgain, panel = false }: DetailsProps) {
  const { id, recipient, from, to, sent, received, rate, fee } = transfer
  const gets = formatMoney(received, to, { locale })
  const state = hasArrived(transfer) ? "Arrived" : "On its way"
  const facts: [label: string, value: string][] = [
    ["You paid", formatMoney(sent, from, { locale })],
    ["Our fee", formatMoney(fee, from, { locale })],
    ["Rate", `1 ${from} = ${rate} ${to}`],
    ["IBAN", formatIban(recipient.iban)],
    ["Transfer number", `T-${48210 + id}`],
  ]
  return (
    <>
      <div className={cn(panel && SCROLL)}>
        {panel && (
          <div className="mb-5 flex items-center gap-3">
            <Disc name={recipient.name} color={recipient.color} size={44} />
            <div className="min-w-0">
              <h2 className="text-base font-semibold [overflow-wrap:anywhere]">{recipient.name}</h2>
              <p className="text-[0.8125rem] text-muted-foreground">{state}</p>
            </div>
          </div>
        )}
        <p className="mb-6 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums">
          <bdi>{gets}</bdi>
        </p>
        <Tracker transfer={transfer} locale={locale} />
        <Facts className="mt-6 border-t pt-4" rows={facts} />
      </div>
      <div className="mt-auto grid shrink-0 grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-2 pt-5">
        <CopyDetails
          text={[["To", recipient.name], ["They get", gets], ...facts, ["Status", state]]
            .map((row) => row.join(": "))
            .join("\n")}
        />
        <SendAgain
          // A whole balance can be too little for it by now.
          obstacle={balance !== undefined && compareMoney(sent, balance) > 0 ? `Not enough ${from}` : undefined}
          onAgain={onAgain}
        />
      </div>
    </>
  )
}

function SendAgain({ obstacle, onAgain }: { obstacle?: string; onAgain: () => Promise<void> }) {
  const [state, setState] = React.useState<"idle" | "asking" | "failed">("idle")
  const off = obstacle !== undefined || state === "asking"
  return (
    <button
      type="button"
      aria-disabled={off || undefined}
      onClick={async () => {
        if (off) return
        setState("asking")
        try {
          await onAgain()
          setState("idle")
        } catch {
          setState("failed")
        }
      }}
      className={cn(ACTION, obstacle === undefined ? PRIMARY : "bg-muted text-muted-foreground")}
    >
      {obstacle ?? { idle: "Send again", asking: "Getting a rate", failed: "No rate. Try again" }[state]}
    </button>
  )
}

function CopyDetails({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <button
      type="button"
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
      className={cn(ACTION, QUIET)}
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy details"}</span>
    </button>
  )
}

function Tracker({ transfer, locale }: { transfer: Transfer; locale: string }) {
  const { recipient, from, to, sent, received, rate, times, arrival } = transfer
  const gets = formatMoney(received, to, { locale })
  const steps: TransferStep[] = [
    { id: "sent", title: `You sent ${formatMoney(sent, from, { locale })}` },
    { id: "received", title: "We received it" },
    { id: "converted", title: `Converted to ${gets}`, description: `At 1 ${from} = ${rate} ${to}` },
    { id: "paid", title: `Paid out to ${recipient.name}'s bank` },
    { id: "arrived", title: `${recipient.name} has ${gets}` },
  ]
  return (
    <TransferTracker
      locale={locale}
      done={times.length}
      steps={steps.map((step, index) => ({
        ...step,
        time: times[index] ?? (index === steps.length - 1 ? arrival : undefined),
      }))}
    />
  )
}

function Facts({ rows, className }: { rows: [label: string, value: string][]; className?: string }) {
  return (
    <dl className={cn("space-y-2.5 px-1 text-sm", className)}>
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="ms-auto text-end font-medium [overflow-wrap:anywhere] tabular-nums">
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** How the rate of a pair has moved. */
function Rate({ from, to, locale }: { from: string; to: string; locale: string }) {
  const [openedAt, setOpenedAt] = React.useState<number>()
  // Stands in for the request that loads the history. Times are the viewer's, so it runs in the browser.
  React.useEffect(() => {
    const timer = window.setTimeout(() => setOpenedAt(Date.now()), 400)
    return () => window.clearTimeout(timer)
  }, [])
  const data = React.useMemo(
    () => (openedAt === undefined ? [] : sampleRates(from, to, openedAt)),
    [from, to, openedAt]
  )
  const digits = rateOf(from, to) >= 10 ? 3 : 4
  return (
    <PriceChart
      label={`1 ${from} in ${to}, past month`}
      data={data}
      loading={openedAt === undefined}
      locale={locale}
      format={(value) => value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}
      className="flex min-h-0 flex-1 flex-col"
      plotClassName="h-36 lg:h-auto lg:min-h-0 lg:flex-1"
    />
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

const hasArrived = ({ times }: Transfer) => times.length === STEP_COUNT

/** "By tomorrow" in the middle of a line. */
const lowerFirst = (text: string, locale: string) => text.charAt(0).toLocaleLowerCase(locale) + text.slice(1)

/** Transfers under the month they were sent in, in the order they come. */
function byMonth(transfers: Transfer[], locale: string) {
  const months = new Map<string, Transfer[]>()
  const thisYear = new Date(transfers[0]?.times[0] ?? 0).getFullYear()
  for (const transfer of transfers) {
    const date = new Date(transfer.times[0])
    const year = date.getFullYear() === thisYear ? undefined : "numeric"
    const month = new Intl.DateTimeFormat(locale, { month: "long", year }).format(date)
    months.set(month, [...(months.get(month) ?? []), transfer])
  }
  return Array.from(months)
}

/** The same amount to send, at the rate of this moment. */
async function priceAgain({ from, to, sent }: Pick<Conversion, "from" | "to" | "sent">): Promise<Conversion> {
  const quote = await getQuote({ from, to, amount: sent, side: "send" })
  const converted = sumMoney([sent, `-${quote.fee ?? "0"}`])
  return { from, to, sent, received: convertMoney(converted, quote.rate, to), quote }
}

const dayOf = (time: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(time))

/*
 * Sample data. Swap everything below for your own: the currencies and balances, saved recipients, past
 * transfers, and a quote from your pricing API. The rate it gives is the one the person agrees to.
 */

/** Sent, received, converted, paid out, arrived. */
const STEP_COUNT = 5

const CURRENCIES: CurrencyOption[] = [
  { code: "EUR", balance: "3837.16" },
  { code: "GBP", balance: "1420.40" },
  { code: "USD" },
  { code: "CHF" },
  { code: "SEK" },
  { code: "PLN" },
]

const SAVED: Recipient[] = [
  { name: "Jo Lindqvist", iban: "GB29NWBK60161331926819", color: "#2F6FDE" },
  { name: "Ana Ribeiro", iban: "PT50000201231234567890154", color: "#C2571A" },
  { name: "Piotr Nowak", iban: "PL61109010140000071219812874", color: "#0F766E" },
  { name: "Elin Berg", iban: "SE4550000000058398257466", color: "#9A5BD6" },
]

/** What one euro buys. */
const RATES: Record<string, number> = { EUR: 1, GBP: 0.8391, USD: 1.0874, CHF: 0.9428, SEK: 11.342, PLN: 4.2715 }
const rateOf = (from: string, to: string) => (RATES[to] ?? 1) / (RATES[from] ?? 1)

async function getQuote({ from, to, amount, side }: ConversionRequest): Promise<ConversionQuote> {
  await wait(450)
  const rate = rateOf(from, to)
  // A sample price of 0.4%. Your backend works the fee out, and in whole cents.
  const cost = side === "send" ? Number(amount) : Number(amount) / rate
  const fee = (cost * 0.004).toFixed(2)
  return {
    rate: String(Number(rate.toPrecision(5))),
    fee: compareMoney(fee, "0.5") < 0 ? "0.50" : fee,
    expiresAt: Date.now() + 10 * 60_000,
    arrival: "By tomorrow",
  }
}

const DAY = 86_400_000

/** The same month every time for a pair, ending at its rate. */
function sampleRates(from: string, to: string, end: number): PricePoint[] {
  const rate = rateOf(from, to)
  const seed = Array.from(from + to).reduce((sum, letter) => sum + letter.charCodeAt(0), 0)
  const steps = 90
  const drift = [0]
  for (let index = 1; index <= steps; index++) {
    const noise = Math.sin(index * 12.9898 + seed) * 43758.5453
    drift.push(drift[index - 1] + (noise - Math.floor(noise) - 0.5) * 0.004)
  }
  return drift.map((value, index) => ({
    time: end - 30 * DAY * (1 - index / steps),
    value: rate * (1 + value - drift[steps] * (index / steps) - 0.008 * (1 - index / steps)),
  }))
}

/** How long ago each step of a transfer was done, in days. */
const PAST: (Omit<Transfer, "id" | "times" | "recipient"> & { to: string; person: number; daysAgo: number[] })[] = [
  {
    person: 1,
    from: "GBP",
    to: "EUR",
    sent: "900.00",
    received: "1068.32",
    rate: "1.1918",
    fee: "3.60",
    arrival: "By tomorrow",
    daysAgo: [0.12, 0.119, 0.05],
  },
  {
    person: 0,
    from: "EUR",
    to: "GBP",
    sent: "350.00",
    received: "292.19",
    rate: "0.8382",
    fee: "1.40",
    arrival: "",
    daysAgo: [6.2, 6.2, 6.1, 5.6, 5.3],
  },
  {
    person: 2,
    from: "EUR",
    to: "PLN",
    sent: "80.00",
    received: "339.23",
    rate: "4.2671",
    fee: "0.50",
    arrival: "",
    daysAgo: [12.4, 12.4, 12.3, 12.1, 11.8],
  },
  {
    person: 3,
    from: "EUR",
    to: "SEK",
    sent: "240.00",
    received: "2705.69",
    rate: "11.319",
    fee: "0.96",
    arrival: "",
    daysAgo: [19.1, 19.1, 19, 18.4, 18.2],
  },
  {
    person: 0,
    from: "EUR",
    to: "GBP",
    sent: "350.00",
    received: "291.77",
    rate: "0.8370",
    fee: "1.40",
    arrival: "",
    daysAgo: [36.2, 36.2, 36.1, 35.5, 35.3],
  },
  {
    person: 1,
    from: "GBP",
    to: "EUR",
    sent: "60.00",
    received: "70.98",
    rate: "1.1930",
    fee: "0.50",
    arrival: "",
    daysAgo: [44, 44, 43.9, 43.4, 43.1],
  },
  {
    person: 3,
    from: "EUR",
    to: "SEK",
    sent: "500.00",
    received: "5641.34",
    rate: "11.328",
    fee: "2.00",
    arrival: "",
    daysAgo: [58, 58, 57.9, 57.2, 57],
  },
  {
    person: 0,
    from: "EUR",
    to: "GBP",
    sent: "125.00",
    received: "104.31",
    rate: "0.8379",
    fee: "0.50",
    arrival: "",
    daysAgo: [67.3, 67.3, 67.2, 66.7, 66.4],
  },
  {
    person: 2,
    from: "EUR",
    to: "PLN",
    sent: "45.00",
    received: "189.51",
    rate: "4.2588",
    fee: "0.50",
    arrival: "",
    daysAgo: [73.2, 73.2, 73.1, 72.6, 72.3],
  },
  {
    person: 0,
    from: "EUR",
    to: "GBP",
    sent: "1200.00",
    received: "999.78",
    rate: "0.8365",
    fee: "4.80",
    arrival: "",
    daysAgo: [81.4, 81.4, 81.3, 80.8, 80.5],
  },
  {
    person: 0,
    from: "EUR",
    to: "GBP",
    sent: "350.00",
    received: "290.87",
    rate: "0.8344",
    fee: "1.40",
    arrival: "",
    daysAgo: [96.2, 96.2, 96.1, 95.6, 95.3],
  },
  {
    person: 2,
    from: "EUR",
    to: "PLN",
    sent: "150.00",
    received: "635.54",
    rate: "4.2540",
    fee: "0.60",
    arrival: "",
    daysAgo: [104.3, 104.3, 104.2, 103.7, 103.4],
  },
]

/** Every transfer, newest first. Null until they load, in the browser: their times are the viewer's. */
function useTransfers() {
  const [transfers, setTransfers] = React.useState<Transfer[] | null>(null)
  // The one just sent, which goes through its steps while someone watches. Stands in for your backend's updates.
  const [live, setLive] = React.useState<number>()
  const moving = transfers?.find(({ id }) => id === live)
  const done = moving?.times.length

  React.useEffect(() => {
    const load = window.setTimeout(() => {
      const now = Date.now()
      setTransfers(
        PAST.map(({ person, daysAgo, ...transfer }, index) => ({
          ...transfer,
          id: PAST.length - index,
          recipient: SAVED[person],
          times: daysAgo.map((days) => now - days * DAY),
        }))
      )
    }, 500)
    return () => window.clearTimeout(load)
  }, [])

  React.useEffect(() => {
    if (done === undefined || done === STEP_COUNT) return
    const timer = window.setTimeout(
      () =>
        setTransfers(
          (current) =>
            current?.map((transfer) =>
              transfer.id === live ? { ...transfer, times: [...transfer.times, Date.now()] } : transfer
            ) ?? null
        ),
      2200
    )
    return () => window.clearTimeout(timer)
  }, [done, live])

  /** Puts a new one at the top and gives back its id. */
  function add(recipient: Recipient, { from, to, sent, received, quote }: Conversion) {
    const id = (transfers?.length ?? 0) + 1
    setTransfers((current) => [
      {
        id,
        recipient,
        from,
        to,
        sent,
        received,
        rate: quote?.rate ?? "",
        fee: quote?.fee ?? "0",
        arrival: quote?.arrival ?? "",
        times: [Date.now()],
      },
      ...(current ?? []),
    ])
    setLive(id)
    return id
  }
  return [transfers, add] as const
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
