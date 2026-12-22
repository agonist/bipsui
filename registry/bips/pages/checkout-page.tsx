"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import { EASE_OUT_CSS, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { formatMoney } from "@/registry/bips/lib/payment-format"
import { CardInput, type CardDetails } from "@/registry/bips/ui/card-input"
import { CodeInput } from "@/registry/bips/ui/code-input"
import { PaymentMethodSelect, type PaymentMethod } from "@/registry/bips/ui/payment-method-select"
import { PaymentSummary, totalOf, type PaymentLine } from "@/registry/bips/ui/payment-summary"

export interface CheckoutPageProps extends Omit<React.ComponentProps<"main">, "children"> {
  /** What is being bought, one line each. */
  items?: PaymentLine[]
  /** BCP 47 locale for the amounts. Default "en-IE". */
  locale?: string
}

/** "code" waits for the bank's one-time code, "paying" for the payment itself. */
type Stage = "form" | "code" | "paying" | "paid"

const CARD = "rounded-[1.75rem] border bg-card text-card-foreground shadow-sm"
const BUTTON =
  "touch-manipulation select-none outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97]"
/** Makes a 36px button 44px tall for a finger. */
const TOUCH = "relative before:absolute before:inset-x-0 before:-inset-y-1"

/**
 * A shop's checkout: how it gets there, how it is paid, and what it comes to. A card may ask
 * for a code from the bank. The button always says the exact amount that will be charged.
 */
export function CheckoutPage({ items = ITEMS, locale = "en-IE", className, ...props }: CheckoutPageProps) {
  const [delivery, setDelivery] = React.useState(DELIVERY[0])
  const [promo, setPromo] = React.useState(false)
  const [methods, setMethods] = React.useState(METHODS)
  const [methodId, setMethodId] = React.useState<string | null>(METHODS[0].id)
  const [stage, setStage] = React.useState<Stage>("form")
  const [error, setError] = React.useState("")
  const title = React.useRef<HTMLHeadingElement>(null)

  const lines = [...items, delivery, ...(promo ? [PROMO] : [])]
  const total = formatMoney(totalOf(lines, CURRENCY), CURRENCY, { locale })
  const method = methods.find((option) => option.id === methodId)
  // What gets charged is what was on the button: nothing that adds to it can change meanwhile.
  const paying = stage === "paying"

  /** Shows the form or the receipt from its top, with the focus on its title. */
  function show(next: "form" | "paid") {
    flushSync(() => setStage(next))
    title.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: "instant" })
  }

  async function pay() {
    setStage("paying")
    // Your payment request goes here.
    await wait(1200)
    show("paid")
  }

  function submit() {
    // The button keeps its focus while it pays, so Enter still reaches it: never pay twice.
    if (stage !== "form") return
    setError("")
    if (!method) setError("Choose how to pay first.")
    // Cards are checked with a code. A bank or a wallet has already asked in its own app.
    else if (method.brand) setStage("code")
    else void pay()
  }

  return (
    <main {...props} className={cn("min-h-dvh bg-background text-foreground", className)}>
      <div className="mx-auto w-full max-w-4xl px-4 pt-6 pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-12">
        {stage === "paid" ? (
          <section
            aria-label="Receipt"
            className="mx-auto max-w-md transition-[opacity,scale] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.98]"
          >
            <div className={cn(CARD, "p-5 pt-8")}>
              <div className="mb-6 text-center">
                <span className="mx-auto grid size-[56px] place-items-center rounded-full bg-positive/15 text-positive">
                  <svg {...ICON} className="size-[28px]">
                    {/* Drawn once, as the receipt arrives. */}
                    <path
                      d="M5.5 12.5l4 4 9-9.5"
                      pathLength={1}
                      strokeDasharray={1}
                      className="transition-[stroke-dashoffset] delay-150 duration-300 ease-[cubic-bezier(0.77,0,0.175,1)] [stroke-dashoffset:0] motion-safe:starting:[stroke-dashoffset:1]"
                    />
                  </svg>
                </span>
                <h1 ref={title} tabIndex={-1} className="mt-4 text-xl font-semibold tracking-tight outline-none">
                  You paid {total}
                </h1>
                <p className="mt-1 text-sm text-pretty text-muted-foreground">
                  Order {ORDER} is confirmed. A receipt is in your inbox.
                </p>
              </div>
              <PaymentSummary currency={CURRENCY} locale={locale} lines={lines} />
            </div>
            <button
              type="button"
              onClick={() => {
                setPromo(false)
                show("form")
              }}
              className={cn(
                "mt-4 min-h-14 w-full rounded-2xl bg-muted px-4 text-base font-semibold hover:bg-accent",
                BUTTON
              )}
            >
              Back to the shop
            </button>
          </section>
        ) : (
          <>
            <h1
              ref={title}
              tabIndex={-1}
              className="mb-5 px-1 text-2xl font-semibold tracking-tight outline-none sm:mb-6"
            >
              Checkout
            </h1>
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-5">
              <div
                inert={paying}
                className={cn(
                  "grid grid-cols-1 gap-4 transition-opacity duration-200 md:gap-5",
                  paying && "opacity-60"
                )}
              >
                <Delivery value={delivery} onValueChange={setDelivery} locale={locale} />
                <PayWith
                  methods={methods}
                  value={methodId}
                  onValueChange={(id) => {
                    setMethodId(id)
                    setError("")
                  }}
                  onAdd={(added) => {
                    setMethods((current) => [added, ...current])
                    setMethodId(added.id)
                  }}
                />
              </div>

              <section aria-labelledby="checkout-order" className={cn(CARD, "p-5 md:sticky md:top-5")}>
                <h2 id="checkout-order" className="mb-3 text-base font-semibold">
                  Your order
                </h2>
                <PaymentSummary currency={CURRENCY} locale={locale} lines={lines}>
                  <div inert={paying} className={cn("transition-opacity duration-200", paying && "opacity-60")}>
                    <PromoCode applied={promo} onApply={() => setPromo(true)} onRemove={() => setPromo(false)} />
                  </div>
                </PaymentSummary>
                <button
                  type="button"
                  onClick={submit}
                  aria-disabled={paying || undefined}
                  className={cn(
                    "mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2 text-base font-semibold text-primary-foreground tabular-nums hover:bg-primary/90 aria-disabled:pointer-events-none",
                    BUTTON
                  )}
                >
                  {paying && (
                    <svg {...ICON} className="size-5 animate-spin [animation-duration:0.7s]">
                      <path d="M12 3a9 9 0 1 0 9 9" />
                    </svg>
                  )}
                  {paying ? "Paying" : `Pay ${total}`}
                </button>
                <p role="alert" className="text-sm text-negative empty:hidden [&:not(:empty)]:mt-3">
                  {error}
                </p>
              </section>
            </div>
            {stage === "code" && (
              <BankCode
                total={total}
                method={method}
                onConfirmed={pay}
                onCancel={() => {
                  setStage("form")
                  setError("You cancelled at your bank. Nothing was charged.")
                }}
              />
            )}
          </>
        )}
      </div>
    </main>
  )
}

type DeliveryOption = PaymentLine & { description: string }

interface DeliveryProps {
  value: DeliveryOption
  onValueChange: (option: DeliveryOption) => void
  locale: string
}

function Delivery({ value, onValueChange, locale }: DeliveryProps) {
  return (
    <fieldset className={cn(CARD, "min-w-0 p-2")}>
      <legend className="float-start w-full px-3.5 pt-2 pb-2 text-base font-semibold">Delivery</legend>
      <p className="clear-both px-3.5 pb-3 text-sm text-muted-foreground">{SHIP_TO}</p>
      {DELIVERY.map((option) => (
        <label
          key={option.description}
          className="flex min-h-14 cursor-pointer touch-manipulation items-center gap-3 rounded-2xl px-3.5 py-2.5 transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-accent/60 active:scale-[0.98] has-[:checked]:bg-muted/60 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
        >
          <input
            type="radio"
            name="delivery"
            checked={value === option}
            onChange={() => onValueChange(option)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className="grid size-[20px] shrink-0 place-items-center rounded-full border-2 border-foreground/25 transition-colors duration-150 peer-checked:border-foreground after:size-[10px] after:scale-50 after:rounded-full after:bg-foreground after:opacity-0 after:transition-[scale,opacity] after:duration-150 peer-checked:after:scale-100 peer-checked:after:opacity-100 motion-reduce:after:transition-none"
          />
          <span className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-3 text-sm font-medium">
            {option.description}
            <span className="ms-auto font-normal text-muted-foreground tabular-nums">
              {Number(option.amount) === 0 ? "Free" : formatMoney(option.amount, CURRENCY, { locale })}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}

interface PayWithProps {
  methods: PaymentMethod[]
  value: string | null
  onValueChange: (id: string) => void
  onAdd: (method: PaymentMethod) => void
}

function PayWith({ methods, value, onValueChange, onAdd }: PayWithProps) {
  const [adding, setAdding] = React.useState(false)
  const [card, setCard] = React.useState<CardDetails>()
  const number = React.useRef<HTMLInputElement>(null)
  const title = React.useRef<HTMLHeadingElement>(null)

  /** Back to the list, with focus on the section's title: the form it was in is gone. */
  function close(added?: PaymentMethod) {
    flushSync(() => {
      if (added) onAdd(added)
      setAdding(false)
      setCard(undefined)
    })
    title.current?.focus({ preventScroll: true })
  }

  return (
    <section aria-labelledby="checkout-pay" className={cn(CARD, "p-2")}>
      <h2 ref={title} id="checkout-pay" tabIndex={-1} className="px-3.5 pt-2 pb-3 text-base font-semibold outline-none">
        {adding ? "Add a card" : "Pay with"}
      </h2>
      {adding ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!card?.complete) return
            // Hand the card to your payment provider here and keep what it gives back, never the number.
            close({
              id: `card-${card.number.slice(-4)}`,
              brand: card.brand,
              last4: card.number.slice(-4),
              expiry: card.expiry,
            })
          }}
          className="space-y-2 px-1.5 pb-1.5"
        >
          <CardInput label="Card" onChange={setCard} inputRef={number} />
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => close()}
              className={cn(
                "min-h-12 flex-1 basis-24 rounded-2xl bg-muted px-4 text-sm font-semibold hover:bg-accent",
                BUTTON
              )}
            >
              Cancel
            </button>
            <button
              type="submit"
              aria-disabled={!card?.complete || undefined}
              className={cn(
                "min-h-12 flex-1 basis-24 rounded-2xl px-4 text-sm font-semibold aria-disabled:pointer-events-none",
                BUTTON,
                card?.complete
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-muted text-muted-foreground"
              )}
            >
              Use this card
            </button>
          </div>
        </form>
      ) : (
        <PaymentMethodSelect
          aria-label="Pay with"
          label={null}
          methods={methods}
          value={value}
          onValueChange={onValueChange}
          details={(method) => (method.brand ? "Your bank may text you a code to confirm." : undefined)}
          addLabel="Add a card"
          onAdd={() => {
            flushSync(() => setAdding(true))
            number.current?.focus()
          }}
        />
      )}
    </section>
  )
}

function PromoCode({ applied, onApply, onRemove }: { applied: boolean; onApply: () => void; onRemove: () => void }) {
  const [code, setCode] = React.useState("")
  const [wrong, setWrong] = React.useState(false)
  const input = React.useRef<HTMLInputElement>(null)
  const remove = React.useRef<HTMLButtonElement>(null)

  if (applied) {
    return (
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-sm">
        <span className="text-positive">{PROMO_CODE} applied</span>
        <button
          ref={remove}
          type="button"
          onClick={() => {
            flushSync(onRemove)
            input.current?.focus()
          }}
          className={cn(
            "-me-2 min-h-9 rounded-full px-2 font-medium text-muted-foreground hover:text-foreground",
            TOUCH,
            BUTTON
          )}
        >
          Remove
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        // Your backend decides. One sample code works here.
        const right = code.trim().toUpperCase() === PROMO_CODE
        setWrong(!right)
        if (!right) return input.current?.focus()
        flushSync(onApply)
        remove.current?.focus()
      }}
    >
      <div className="flex flex-wrap items-center justify-end gap-x-2 rounded-2xl bg-muted/60 p-1 ps-3.5 focus-within:ring-[3px] focus-within:ring-ring/30">
        <input
          ref={input}
          value={code}
          onChange={(event) => {
            setCode(event.target.value)
            setWrong(false)
          }}
          aria-label="Promo code"
          aria-invalid={wrong || undefined}
          aria-describedby="checkout-promo"
          placeholder={`Promo code, try ${PROMO_CODE}`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="done"
          className="h-9 min-w-[min(100%,7rem)] flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        />
        <button
          type="submit"
          className={cn(
            "h-9 shrink-0 rounded-xl border bg-card px-3 text-sm font-medium hover:bg-accent",
            TOUCH,
            BUTTON
          )}
        >
          Apply
        </button>
      </div>
      <p id="checkout-promo" aria-live="polite" className="px-1 text-sm text-negative [&:not(:empty)]:mt-2">
        {wrong && (code.trim() === "" ? "Type a code first." : "That code doesn't work.")}
      </p>
    </form>
  )
}

interface BankCodeProps {
  total: string
  method: PaymentMethod | undefined
  onConfirmed: () => void
  onCancel: () => void
}

/** The bank's own question before a card payment. Escape cancels it, as the button does. */
function BankCode({ total, method, onConfirmed, onCancel }: BankCodeProps) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const reduceMotion = usePrefersReducedMotion()
  // Set by the first way out: a code that turns out right after a cancel must not pay.
  const leaving = React.useRef(false)
  // Closed before it leaves the page, which is what hands the focus back to the Pay button.
  React.useLayoutEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])

  /**
   * Fades the dialog out in 120ms, then keeps it in the way for a moment: the second half of a
   * double-click would land on the page behind. From the keyboard it goes at once.
   */
  function leave(then: () => void, keyboard = false) {
    const node = dialog.current
    if (!node || leaving.current) return
    leaving.current = true
    if (keyboard || typeof node.animate !== "function") return then()
    const timing = { duration: 300, fill: "forwards" } as const
    const gone = { opacity: 0, scale: reduceMotion ? 1 : 0.97 }
    node.animate([{ opacity: 1, scale: 1, easing: EASE_OUT_CSS }, { ...gone, offset: 0.4 }, gone], timing).onfinish =
      then
    node.animate([{ opacity: 1, easing: EASE_OUT_CSS }, { opacity: 0, offset: 0.4 }, { opacity: 0 }], {
      ...timing,
      pseudoElement: "::backdrop",
    })
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="checkout-code"
      onCancel={(event) => {
        event.preventDefault()
        leave(onCancel, true)
      }}
      className={cn(
        CARD,
        "m-auto w-[calc(100%-2rem)] max-w-sm p-5 text-center shadow-2xl backdrop:bg-black/40",
        "transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.97]",
        "backdrop:transition-opacity backdrop:duration-200 starting:backdrop:opacity-0"
      )}
    >
      <h2 id="checkout-code" className="text-base font-semibold">
        Confirm {total}
      </h2>
      <p className="mx-auto mt-1 mb-5 max-w-64 text-sm text-pretty text-muted-foreground">
        Enter the code your bank texted for the card ending in {method?.last4}. In this sample it is {CODE}.
      </p>
      <CodeInput
        autoFocus
        onComplete={async (code) => {
          await wait(600)
          if (code !== CODE) return false
          // Long enough to see that it was right.
          window.setTimeout(() => leave(onConfirmed), 500)
        }}
        onResend={() => wait(800)}
      />
      <button
        type="button"
        onClick={(event) => leave(onCancel, event.detail === 0)}
        className={cn(
          "mt-4 min-h-11 rounded-full px-4 text-sm font-medium text-muted-foreground hover:text-foreground",
          BUTTON
        )}
      >
        Cancel payment
      </button>
    </dialog>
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

/*
 * Sample data. Swap everything below for your own: the basket and delivery prices from your shop,
 * saved methods from your payment provider, and the code check from the card's bank.
 */

const CURRENCY = "EUR"
const ORDER = "FG-20417"
const CODE = "424242"
const SHIP_TO = "Mara Okafor, 14 Fade Street, Dublin 2"

const ITEMS: PaymentLine[] = [
  { id: "oil", label: "2 × Olive oil, 500 ml", amount: "23.80" },
  { id: "salt", label: "Smoked sea salt", amount: "6.45" },
  { id: "tin", label: "Bread tin, 2 lb", amount: "18.00" },
]

const DELIVERY: DeliveryOption[] = [
  { id: "delivery", label: "Delivery", description: "In 3 to 5 days", amount: "0" },
  { id: "delivery", label: "Delivery", description: "Tomorrow before noon", amount: "7.90" },
]

const PROMO_CODE = "WELCOME5"
const PROMO: PaymentLine = { id: "promo", label: PROMO_CODE, amount: "-5.00" }

const METHODS: PaymentMethod[] = [
  { id: "visa", brand: "visa", last4: "4242", expiry: { month: 8, year: 2029 } },
  { id: "bank", label: "Joint account", last4: "3000", description: "Pay from your bank's app" },
]

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
