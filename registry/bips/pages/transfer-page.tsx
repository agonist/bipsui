"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import { fromKeyboard } from "@/registry/bips/lib/motion-presets"
import { compareMoney, formatIban, formatMoney, sumMoney } from "@/registry/bips/lib/payment-format"
import {
  CurrencyConverter,
  type Conversion,
  type ConversionQuote,
  type ConversionRequest,
} from "@/registry/bips/ui/currency-converter"
import type { CurrencyOption } from "@/registry/bips/ui/currency-select"
import { HoldButton } from "@/registry/bips/ui/hold-button"
import { IbanInput } from "@/registry/bips/ui/iban-input"
import { PaymentSummary } from "@/registry/bips/ui/payment-summary"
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
}

const STEPS = ["amount", "recipient", "review", "sent"] as const
type Step = (typeof STEPS)[number]

const TITLES: Record<Step, string> = {
  amount: "Send money",
  recipient: "Who is it for?",
  review: "Check and send",
  sent: "On its way",
}

const CARD = "rounded-[1.75rem] border bg-card text-card-foreground shadow-sm"
const BUTTON =
  "touch-manipulation select-none outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97]"

/**
 * Sending money abroad, start to finish: the amount and its rate, who it is for, one last look,
 * then where it is. Each step keeps what was filled in, so going back costs nothing.
 */
export function TransferPage({ currencies = CURRENCIES, locale = "en-IE", className, ...props }: TransferPageProps) {
  const [step, setStep] = React.useState<Step>("amount")
  // Where the new step comes in from. Moves made with the keyboard skip the slide.
  const [from, setFrom] = React.useState<"start" | "end" | null>(null)
  const [conversion, setConversion] = React.useState<Conversion | null>(null)
  const [recipient, setRecipient] = React.useState<Recipient>({ name: "", iban: "" })
  const [sending, setSending] = React.useState(false)
  const title = React.useRef<HTMLHeadingElement>(null)

  function go(next: Step) {
    const keyboard = fromKeyboard()
    flushSync(() => {
      setFrom(keyboard ? null : STEPS.indexOf(next) > STEPS.indexOf(step) ? "end" : "start")
      setStep(next)
    })
    // The step is a new page to someone who can't see it change: start them at its title.
    title.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: "instant" })
  }

  async function send() {
    const expiresAt = conversion?.quote?.expiresAt
    if (expiresAt !== undefined && new Date(expiresAt).getTime() < Date.now()) throw new Error("The quote has expired")
    // There is no going back meanwhile: what gets sent has to be what was on the screen.
    setSending(true)
    try {
      // Your request goes here. Throw when it fails: the button says so and can be held again.
      await wait(1200)
    } finally {
      setSending(false)
    }
    go("sent")
  }

  return (
    <main {...props} className={cn("min-h-dvh overflow-x-clip bg-background text-foreground", className)}>
      <div className="mx-auto w-full max-w-md px-4 pt-3 pb-[max(3rem,env(safe-area-inset-bottom))] sm:pt-14">
        <div className="flex h-11 items-center justify-between gap-4">
          <button
            type="button"
            aria-disabled={sending || undefined}
            onClick={() => {
              if (!sending) go(STEPS[STEPS.indexOf(step) - 1])
            }}
            className={cn(
              "-ms-2 inline-flex h-11 items-center gap-1 rounded-full ps-2 pe-4 text-sm font-medium hover:bg-accent aria-disabled:pointer-events-none aria-disabled:opacity-50",
              BUTTON,
              // There is nothing before the first step, and no way back once the money has left.
              (step === "amount" || step === "sent") && "invisible"
            )}
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5 rtl:-scale-x-100"
            >
              <path d="M14.5 6.5L9 12l5.5 5.5" />
            </svg>
            Back
          </button>
          {step !== "sent" && <Progress current={STEPS.indexOf(step)} of={STEPS.length - 1} />}
        </div>

        <div
          key={step}
          className={cn(
            "transition-[opacity,translate] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]",
            from && "starting:opacity-0",
            from === "end" && "motion-safe:starting:translate-x-6 motion-safe:rtl:starting:-translate-x-6",
            from === "start" && "motion-safe:starting:-translate-x-6 motion-safe:rtl:starting:translate-x-6"
          )}
        >
          <h1
            ref={title}
            tabIndex={-1}
            className="mt-2 mb-4 px-1 text-2xl font-semibold tracking-tight text-balance outline-none"
          >
            {TITLES[step]}
          </h1>

          {step === "amount" && (
            <section aria-label="Amount" className={cn(CARD, "p-2")}>
              <CurrencyConverter
                currencies={currencies}
                defaultFrom={conversion?.from ?? "EUR"}
                defaultTo={conversion?.to ?? "GBP"}
                defaultAmount={conversion?.sent ?? "500"}
                getQuote={getQuote}
                locale={locale}
                onContinue={(next) => {
                  setConversion(next)
                  go("recipient")
                }}
              />
            </section>
          )}
          {step === "recipient" && (
            <RecipientStep
              recipient={recipient}
              locale={locale}
              onContinue={(next) => {
                setRecipient(next)
                go("review")
              }}
            />
          )}
          {step === "review" && conversion && (
            <Review conversion={conversion} recipient={recipient} locale={locale} onSend={send} />
          )}
          {step === "sent" && conversion && (
            <Sent
              conversion={conversion}
              recipient={recipient}
              locale={locale}
              onAgain={() => {
                setRecipient({ name: "", iban: "" })
                go("amount")
              }}
            />
          )}
        </div>
      </div>
    </main>
  )
}

function Progress({ current, of }: { current: number; of: number }) {
  return (
    <div role="img" aria-label={`Step ${current + 1} of ${of}`} className="flex shrink-0 gap-[6px]">
      {Array.from({ length: of }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-[6px] rounded-full transition-colors duration-250",
            index === current ? "w-[24px] bg-foreground" : "w-[6px]",
            index < current && "bg-foreground",
            index > current && "bg-foreground/15"
          )}
        />
      ))}
    </div>
  )
}

interface RecipientStepProps {
  recipient: Recipient
  locale: string
  onContinue: (recipient: Recipient) => void
}

function RecipientStep({ recipient, locale, onContinue }: RecipientStepProps) {
  const [name, setName] = React.useState(recipient.name)
  const [iban, setIban] = React.useState(recipient.iban)
  const [valid, setValid] = React.useState(recipient.iban !== "")
  const ready = name.trim() !== "" && valid

  return (
    <div className="space-y-4">
      <section aria-labelledby="transfer-saved" className={cn(CARD, "p-2")}>
        <h2 id="transfer-saved" className="px-3 pt-2 pb-1 text-sm text-muted-foreground">
          People you&apos;ve paid
        </h2>
        <ul>
          {SAVED.map((person) => (
            <li key={person.iban}>
              <button
                type="button"
                onClick={() => onContinue(person)}
                className={cn("flex w-full items-center gap-3 rounded-2xl p-3 text-start hover:bg-accent", BUTTON)}
              >
                <span
                  aria-hidden
                  className="grid size-[40px] shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold"
                >
                  {person.name[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium [overflow-wrap:anywhere]">{person.name}</span>
                  <span className="block text-[0.8125rem] text-muted-foreground tabular-nums">
                    <bdi>
                      {person.iban.slice(0, 4)} ·· {person.iban.slice(-4)}
                    </bdi>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (ready) onContinue({ name: name.trim(), iban })
        }}
        aria-labelledby="transfer-new"
        className={cn(CARD, "space-y-2 p-2")}
      >
        <h2 id="transfer-new" className="px-3 pt-2 pb-1 text-sm text-muted-foreground">
          Someone new
        </h2>
        <div className="rounded-2xl border border-transparent bg-muted/60 px-4 py-3.5 focus-within:border-ring/40 focus-within:bg-muted/40">
          <label htmlFor="transfer-name" className="mb-1.5 block text-sm text-muted-foreground">
            Full name
          </label>
          <input
            id="transfer-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            enterKeyHint="next"
            placeholder="As their bank knows it"
            className="h-7 w-full bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
          />
        </div>
        <IbanInput
          value={iban}
          locale={locale}
          onValueChange={(next, details) => {
            setIban(next)
            setValid(details.valid)
          }}
        />
        <button
          type="submit"
          aria-disabled={!ready || undefined}
          className={cn(
            "min-h-14 w-full rounded-2xl px-4 py-2 text-base font-semibold aria-disabled:pointer-events-none",
            BUTTON,
            ready ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-muted text-muted-foreground"
          )}
        >
          {name.trim() === "" ? "Enter a name" : valid ? "Continue" : "Enter an IBAN"}
        </button>
      </form>
    </div>
  )
}

interface ReviewProps {
  conversion: Conversion
  recipient: Recipient
  locale: string
  onSend: () => Promise<void>
}

function Review({ conversion, recipient, locale, onSend }: ReviewProps) {
  const { from, to, sent, received, quote } = conversion
  const fee = quote?.fee ?? "0"
  const facts = [
    [`${recipient.name} gets`, formatMoney(received, to, { locale })],
    ["Rate", `1 ${from} = ${quote?.rate} ${to}`],
    ["Arrives", quote?.arrival ?? "–"],
    ["IBAN", formatIban(recipient.iban)],
  ]

  return (
    <section aria-label="Transfer" className={cn(CARD, "p-5")}>
      <dl className="mb-4 space-y-2.5 border-b pb-4 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4">
            <dt className="[overflow-wrap:anywhere] text-muted-foreground">{label}</dt>
            <dd className="ms-auto text-end font-medium [overflow-wrap:anywhere] tabular-nums">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      <PaymentSummary
        currency={from}
        locale={locale}
        totalLabel="You pay"
        lines={[
          { id: "converted", label: "We convert", amount: sumMoney([sent, `-${fee}`]) },
          { id: "fee", label: "Our fee", amount: fee },
        ]}
      />
      <HoldButton
        className="mt-5"
        doneLabel="Sent"
        errorMessage="The rate has run out. Go back for a new one."
        onConfirm={onSend}
      >
        Hold to send {formatMoney(sent, from, { locale })}
      </HoldButton>
    </section>
  )
}

function Sent({ conversion, recipient, locale, onAgain }: Omit<ReviewProps, "onSend"> & { onAgain: () => void }) {
  const { from, to, sent, received, quote } = conversion
  // When each step was done, in order. Stands in for updates from your backend.
  const [times, setTimes] = React.useState(() => [Date.now()])
  const gets = formatMoney(received, to, { locale })
  const steps: TransferStep[] = [
    { id: "sent", title: `You sent ${formatMoney(sent, from, { locale })}`, description: "From your account" },
    { id: "received", title: "We received it" },
    { id: "converted", title: `Converted to ${gets}`, description: `At 1 ${from} = ${quote?.rate} ${to}` },
    { id: "paid", title: `Paid out to ${recipient.name}'s bank` },
    { id: "arrived", title: `${recipient.name} has ${gets}` },
  ]
  const arrived = times.length === steps.length

  React.useEffect(() => {
    if (arrived) return
    const timer = window.setTimeout(() => setTimes((current) => [...current, Date.now()]), 2200)
    return () => window.clearTimeout(timer)
  }, [times, arrived])

  return (
    <>
      <section aria-label="Progress" className={cn(CARD, "p-5")}>
        <TransferTracker
          locale={locale}
          done={times.length}
          steps={steps.map((step, index) => ({
            ...step,
            time: times[index] ?? (index === steps.length - 1 ? quote?.arrival : undefined),
          }))}
        />
      </section>
      <button
        type="button"
        onClick={onAgain}
        className={cn("mt-4 min-h-14 w-full rounded-2xl bg-muted px-4 text-base font-semibold hover:bg-accent", BUTTON)}
      >
        Send another
      </button>
    </>
  )
}

/*
 * Sample data. Swap everything below for your own: the currencies and balances, saved recipients,
 * and a quote from your pricing API. The rate it gives is the one the person agrees to.
 */

const CURRENCIES: CurrencyOption[] = [
  { code: "EUR", balance: "3837.16" },
  { code: "GBP", balance: "120.40" },
  { code: "USD" },
  { code: "CHF" },
  { code: "SEK" },
  { code: "PLN" },
]

const SAVED: Recipient[] = [
  { name: "Jo Lindqvist", iban: "GB29NWBK60161331926819" },
  { name: "Ana Ribeiro", iban: "PT50000201231234567890154" },
]

/** What one euro buys. */
const RATES: Record<string, number> = { EUR: 1, GBP: 0.8391, USD: 1.0874, CHF: 0.9428, SEK: 11.342, PLN: 4.2715 }

async function getQuote({ from, to, amount, side }: ConversionRequest): Promise<ConversionQuote> {
  await wait(450)
  const rate = (RATES[to] ?? 1) / (RATES[from] ?? 1)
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

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
