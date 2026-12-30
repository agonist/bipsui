"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import { cardBrandInfo, formatMoney } from "@/registry/bips/lib/payment-format"
import { CardBrandIcon } from "@/registry/bips/ui/card-brand-icon"
import { CardInput, type CardDetails } from "@/registry/bips/ui/card-input"
import { CodeInput } from "@/registry/bips/ui/code-input"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { PaymentMethodSelect, type PaymentMethod } from "@/registry/bips/ui/payment-method-select"
import { PaymentSummary, totalOf, type PaymentLine } from "@/registry/bips/ui/payment-summary"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"

export interface CheckoutPageProps extends Omit<React.ComponentProps<"main">, "children"> {
  /** What is being bought, one line each. */
  items?: PaymentLine[]
  /** BCP 47 locale for the amounts. Default "en-IE". */
  locale?: string
}

/** "code" waits for the bank's one-time code, "paying" for the payment itself. */
type Stage = "form" | "code" | "paying" | "paid"

/** What is open over the page. */
type Open = "order" | "address" | "methods" | null

interface Address {
  name: string
  street: string
  city: string
}

const BUTTON =
  "touch-manipulation select-none outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97] aria-disabled:pointer-events-none"
/** Makes a 36px button 44px tall for a finger. */
const TOUCH = "relative before:absolute before:inset-x-0 before:-inset-y-1"
const PRIMARY = "bg-primary text-primary-foreground hover:bg-primary/90"
const OFF = "bg-muted text-muted-foreground"
/** The button at the bottom of a dialog. */
const WIDE = cn(
  "mt-auto min-h-14 w-full shrink-0 cursor-pointer rounded-2xl px-4 py-2 text-base font-semibold aria-disabled:cursor-default",
  BUTTON
)
/** One half of a wide screen. Each scrolls by itself when the window is low. */
const HALF = "lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:px-14 lg:pt-[max(2.5rem,11dvh)] lg:pb-10"

/**
 * A shop's checkout: what is bought on one side, how it gets there and how it is paid on the other. Changing
 * the address or the card opens a dialog, and so does the code a bank may ask for, so nothing on the page
 * ever moves. The button always says the exact amount that will be charged.
 */
export function CheckoutPage({ items = ITEMS, locale = "en-IE", className, ...props }: CheckoutPageProps) {
  const [delivery, setDelivery] = React.useState(DELIVERY[0])
  const [address, setAddress] = React.useState(SHIP_TO)
  const [promo, setPromo] = React.useState(false)
  const [methods, setMethods] = React.useState(METHODS)
  const [methodId, setMethodId] = React.useState<string | null>(METHODS[0].id)
  const [stage, setStage] = React.useState<Stage>("form")
  const [open, setOpen] = React.useState<Open>(null)
  const [error, setError] = React.useState("")
  const title = React.useRef<HTMLHeadingElement>(null)

  const lines: PaymentLine[] = [
    ...items,
    { ...delivery, description: undefined },
    // Always there, so a code that works doesn't push the total down.
    { id: "discount", label: "Discount", amount: promo ? PROMO : "0", freeLabel: "–" },
  ]
  const due = totalOf(lines, CURRENCY)
  const total = formatMoney(due, CURRENCY, { locale })
  const method = methods.find((option) => option.id === methodId)
  // What gets charged is what was on the button: nothing that adds to it can change meanwhile.
  const paying = stage === "paying"
  const close = () => setOpen(null)

  /** Shows the form or the receipt, with the focus on its title. */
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

  const order = (
    <Order
      lines={lines}
      locale={locale}
      promo={promo}
      onPromoChange={setPromo}
      locked={paying}
      paid={stage === "paid"}
    />
  )

  return (
    <main
      {...props}
      className={cn(
        "flex min-h-dvh flex-col bg-background text-foreground lg:grid lg:h-dvh lg:min-h-[40rem] lg:grid-cols-2",
        className
      )}
    >
      {/* On a phone the order is one line at the top, and opens in a sheet. */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b bg-muted/40 px-4 py-2.5 lg:hidden">
        <Shop />
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen("order")}
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-4xl border bg-card ps-4 pe-3 text-sm font-medium tabular-nums hover:bg-accent",
            BUTTON
          )}
        >
          <span className="sr-only">Your order, </span>
          {total}
          <svg {...ICON} className="size-4 text-muted-foreground">
            <path d="M7 10l5 5 5-5" />
          </svg>
        </button>
      </div>

      <section aria-label="Your order" className={cn(HALF, "border-e bg-muted/40 max-lg:hidden")}>
        <div className="ms-auto w-full max-w-[27rem]">
          <Shop />
          <p className="mt-8 text-sm text-muted-foreground">{stage === "paid" ? "Paid" : "To pay"}</p>
          <RollingNumber
            value={due}
            format={(value) => formatMoney(String(value), CURRENCY, { locale })}
            className="mt-0.5 mb-7 flex text-[2.5rem] leading-12 font-semibold tracking-tight"
          />
          {order}
        </div>
      </section>

      <div className={cn(HALF, "flex flex-1 flex-col lg:block")}>
        <div className="flex w-full flex-1 flex-col lg:me-auto lg:max-w-[27rem]">
          {stage === "paid" ? (
            <Receipt
              title={title}
              total={total}
              facts={[
                ["Arrives", delivery.description],
                ["To", `${address.name}, ${address.street}, ${address.city}`],
                ["Paid with", method ? nameOf(method) : ""],
              ]}
              onDone={() => {
                setPromo(false)
                show("form")
              }}
            />
          ) : (
            <>
              <div
                inert={paying}
                className={cn(
                  "space-y-6 px-4 pt-6 pb-8 transition-opacity duration-200 lg:p-0",
                  paying && "opacity-60"
                )}
              >
                <h1 ref={title} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
                  Checkout
                </h1>
                <Choice label="Deliver to" onChange={() => setOpen("address")}>
                  <PinIcon />
                  <span className="min-w-0">
                    <span className="block font-medium [overflow-wrap:anywhere]">{address.name}</span>
                    <span className="block [overflow-wrap:anywhere] text-muted-foreground">
                      {address.street}, {address.city}
                    </span>
                  </span>
                </Choice>
                <Delivery value={delivery} onValueChange={setDelivery} locale={locale} />
                <Choice label="Pay with" onChange={() => setOpen("methods")}>
                  {method?.brand ? <CardBrandIcon brand={method.brand} size={36} aria-hidden /> : <BankIcon />}
                  <span className="min-w-0">
                    <span className="block font-medium [overflow-wrap:anywhere] tabular-nums">
                      {method ? nameOf(method) : "Nothing chosen"}
                    </span>
                    <span className="block text-muted-foreground">
                      {method?.brand ? "May ask for a code" : method?.description}
                    </span>
                  </span>
                </Choice>
              </div>

              {/* On a phone it stays at the bottom, in reach of a thumb. */}
              <div className="max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:mt-auto max-lg:border-t max-lg:bg-background max-lg:px-4 max-lg:pt-1 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:mt-4">
                {/* One line for both, so the button stays put when something goes wrong. */}
                <div className="grid py-2 text-[0.8125rem] leading-5 *:col-start-1 *:row-start-1">
                  <p className={cn("text-muted-foreground", error && "invisible")}>
                    VAT included. Free returns for 30 days.
                  </p>
                  <p role="alert" className="text-negative">
                    {error}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={submit}
                  aria-disabled={paying || undefined}
                  className={cn(WIDE, PRIMARY, "flex items-center justify-center gap-2 tabular-nums")}
                >
                  {paying && (
                    <svg {...ICON} className="size-5 animate-spin [animation-duration:0.7s]">
                      <path d="M12 3a9 9 0 1 0 9 9" />
                    </svg>
                  )}
                  {paying ? "Paying" : `Pay ${total}`}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <FlowDialog open={open === "order"} onOpenChange={close} title="Your order">
        {order}
      </FlowDialog>
      <AddressDialog open={open === "address"} onDismiss={close} address={address} onSave={setAddress} />
      <MethodDialog
        open={open === "methods"}
        onDismiss={close}
        methods={methods}
        value={methodId}
        onValueChange={(id) => {
          setMethodId(id)
          setError("")
        }}
        onAdd={(added) => setMethods((current) => [added, ...current.filter(({ id }) => id !== added.id)])}
      />
      <BankCode
        open={stage === "code"}
        total={total}
        method={method}
        onConfirmed={pay}
        onCancel={() => {
          setStage("form")
          setError("You cancelled at your bank. Nothing was charged.")
        }}
      />
    </main>
  )
}

function Shop() {
  return (
    <div className="flex items-center gap-2.5 text-sm font-semibold">
      <span
        aria-hidden
        className="grid size-[32px] shrink-0 place-items-center rounded-xl bg-foreground text-[13px] text-background"
      >
        {SHOP[0]}
      </span>
      {SHOP}
    </div>
  )
}

interface OrderProps {
  lines: PaymentLine[]
  locale: string
  promo: boolean
  onPromoChange: (promo: boolean) => void
  /** It is being paid: nothing that changes the total can be touched. */
  locked: boolean
  paid: boolean
}

function Order({ lines, locale, promo, onPromoChange, locked, paid }: OrderProps) {
  return (
    <>
      <PaymentSummary currency={CURRENCY} locale={locale} lines={lines} />
      <div
        inert={locked || paid}
        className={cn("mt-5 transition-opacity duration-200", locked && "opacity-60", paid && !promo && "invisible")}
      >
        <PromoCode
          applied={promo}
          onApply={() => onPromoChange(true)}
          onRemove={paid ? undefined : () => onPromoChange(false)}
        />
      </div>
    </>
  )
}

/** Something already chosen, with a button to choose something else in a dialog. */
function Choice({ label, onChange, children }: { label: string; onChange: () => void; children: React.ReactNode }) {
  return (
    <section aria-label={label}>
      <h2 className="mb-2 text-sm font-medium">{label}</h2>
      <div className="flex min-h-[4.75rem] flex-wrap items-center gap-x-3.5 gap-y-2 rounded-2xl border bg-card py-3 ps-4 pe-3 text-sm text-card-foreground">
        <div className="flex min-w-0 flex-1 basis-40 items-center gap-3.5">{children}</div>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`Change ${label.toLowerCase()}`}
          onClick={onChange}
          className={cn(
            "ms-auto min-h-9 shrink-0 cursor-pointer rounded-4xl bg-muted px-3.5 text-[0.8125rem] font-medium hover:bg-muted-foreground/20",
            TOUCH,
            BUTTON
          )}
        >
          Change
        </button>
      </div>
    </section>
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
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">Delivery</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2.5">
        {DELIVERY.map((option) => (
          <label
            key={option.description}
            className="flex min-h-[4.75rem] cursor-pointer touch-manipulation flex-col justify-center rounded-2xl border bg-card px-4 py-3 text-sm transition-[scale,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-accent/60 active:scale-[0.98] has-[:checked]:border-foreground has-[:checked]:shadow-[inset_0_0_0_1px_var(--foreground)] has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
          >
            <input
              type="radio"
              name="delivery"
              checked={value === option}
              onChange={() => onValueChange(option)}
              className="sr-only"
            />
            <span className="font-medium">{option.description}</span>
            <span className="text-muted-foreground tabular-nums">
              {Number(option.amount) === 0 ? "Free" : formatMoney(option.amount, CURRENCY, { locale })}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface AddressDialogProps {
  open: boolean
  onDismiss: () => void
  address: Address
  onSave: (address: Address) => void
}

function AddressDialog({ open, onDismiss, address, onSave }: AddressDialogProps) {
  return (
    <FlowDialog open={open} onOpenChange={onDismiss} title="Deliver to">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const read = (name: string) => String(data.get(name)).trim()
          onSave({ name: read("name"), street: read("street"), city: read("city") })
          onDismiss()
        }}
        className="space-y-3"
      >
        <Field label="Full name" name="name" autoComplete="name" defaultValue={address.name} data-autofocus />
        <Field label="Street" name="street" autoComplete="street-address" defaultValue={address.street} />
        <Field label="Town and postcode" name="city" autoComplete="address-level2" defaultValue={address.city} />
        <button type="submit" className={cn(WIDE, PRIMARY, "mt-2")}>
          Save
        </button>
      </form>
    </FlowDialog>
  )
}

function Field({ label, ...props }: Omit<React.ComponentProps<"input">, "className"> & { label: string }) {
  return (
    <label className="block rounded-2xl border border-transparent bg-muted/60 px-4 py-3 focus-within:border-ring/40 focus-within:bg-muted/40">
      <span className="block text-sm text-muted-foreground">{label}</span>
      <input
        type="text"
        required
        // Spaces alone are no name and no street.
        pattern=".*\S.*"
        title={label}
        {...props}
        className="mt-1 w-full bg-transparent text-base font-medium outline-none"
      />
    </label>
  )
}

interface MethodDialogProps {
  open: boolean
  onDismiss: () => void
  methods: PaymentMethod[]
  value: string | null
  onValueChange: (id: string) => void
  onAdd: (method: PaymentMethod) => void
}

/** The saved ways to pay, and a card to add. Both steps have one height. */
function MethodDialog({ open, onDismiss, methods, value, onValueChange, onAdd }: MethodDialogProps) {
  const [adding, setAdding] = React.useState(false)
  const [card, setCard] = React.useState<CardDetails>()

  function back() {
    setAdding(false)
    setCard(undefined)
  }

  return (
    <FlowDialog
      open={open}
      onOpenChange={() => {
        onDismiss()
        back()
      }}
      title={adding ? "Add a card" : "Pay with"}
      step={adding ? "card" : "methods"}
      onBack={adding ? back : undefined}
      className="min-h-[25rem]"
    >
      {adding ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!card?.complete) return
            // Hand the card to your payment provider here and keep what it gives back, never the number.
            const last4 = card.number.slice(-4)
            onAdd({ id: `card-${last4}`, brand: card.brand, last4, expiry: card.expiry })
            onValueChange(`card-${last4}`)
            back()
          }}
          className="flex flex-1 flex-col gap-3"
        >
          <CardInput label="Card" onChange={setCard} data-autofocus />
          <button
            type="submit"
            aria-disabled={!card?.complete || undefined}
            className={cn(WIDE, card?.complete ? PRIMARY : OFF)}
          >
            Use this card
          </button>
        </form>
      ) : (
        <>
          <PaymentMethodSelect
            aria-label="Pay with"
            label={null}
            methods={methods}
            value={value}
            onValueChange={onValueChange}
            addLabel="Add a card"
            onAdd={() => setAdding(true)}
            className="mb-5"
          />
          <button type="button" onClick={onDismiss} className={cn(WIDE, PRIMARY)}>
            Done
          </button>
        </>
      )}
    </FlowDialog>
  )
}

/** The field and what takes its place once a code works have one height, and a wrong code has its line kept. */
function PromoCode({ applied, onApply, onRemove }: { applied: boolean; onApply: () => void; onRemove?: () => void }) {
  const [code, setCode] = React.useState("")
  const [wrong, setWrong] = React.useState(false)
  const id = React.useId()
  const input = React.useRef<HTMLInputElement>(null)
  const remove = React.useRef<HTMLButtonElement>(null)

  return (
    <>
      {applied ? (
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 rounded-2xl border border-dashed ps-3.5 pe-1 text-sm">
          <span className="font-medium text-positive">{PROMO_CODE} applied</span>
          {onRemove && (
            <button
              ref={remove}
              type="button"
              onClick={() => {
                flushSync(onRemove)
                input.current?.focus()
              }}
              className={cn(
                "min-h-9 cursor-pointer rounded-xl px-3 font-medium text-muted-foreground hover:text-foreground",
                TOUCH,
                BUTTON
              )}
            >
              Remove
            </button>
          )}
        </div>
      ) : (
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
          className="flex min-h-12 flex-wrap items-center justify-end gap-x-2 rounded-2xl border bg-card p-1 ps-3.5 focus-within:ring-[3px] focus-within:ring-ring/30"
        >
          <input
            ref={input}
            value={code}
            onChange={(event) => {
              setCode(event.target.value)
              setWrong(false)
            }}
            aria-label="Promo code"
            aria-invalid={wrong || undefined}
            aria-describedby={id}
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
              "h-9 shrink-0 cursor-pointer rounded-xl bg-muted px-3.5 text-sm font-medium hover:bg-muted-foreground/20",
              TOUCH,
              BUTTON
            )}
          >
            Apply
          </button>
        </form>
      )}
      <p id={id} aria-live="polite" className="mt-1 min-h-5 px-1 text-[0.8125rem] leading-5 text-negative">
        {wrong && (code.trim() === "" ? "Type a code first." : "That code doesn't work.")}
      </p>
    </>
  )
}

interface BankCodeProps {
  open: boolean
  total: string
  method: PaymentMethod | undefined
  onConfirmed: () => void
  onCancel: () => void
}

/** The bank's own question before a card payment. */
function BankCode({ open, total, method, onConfirmed, onCancel }: BankCodeProps) {
  // Which time it is being asked. A code that turns out right after a cancel must not pay, nor must it
  // answer the question of the next try.
  const attempt = React.useRef(0)
  React.useEffect(() => {
    attempt.current++
  }, [open])

  return (
    <FlowDialog
      open={open}
      onOpenChange={onCancel}
      title={`Confirm ${total}`}
      description={`Enter the code your bank texted for the card ending in ${method?.last4}. In this sample it is ${CODE}.`}
    >
      <div className="flex flex-col items-center">
        <CodeInput
          data-autofocus
          onComplete={async (code) => {
            const asked = attempt.current
            await wait(600)
            if (code !== CODE) return false
            // Long enough to see that it was right.
            window.setTimeout(() => {
              if (asked === attempt.current) onConfirmed()
            }, 500)
          }}
          onResend={() => wait(800)}
        />
        <button
          type="button"
          onClick={onCancel}
          className={cn(
            "mt-3 min-h-11 cursor-pointer rounded-4xl px-4 text-sm font-medium text-muted-foreground hover:text-foreground",
            BUTTON
          )}
        >
          Cancel payment
        </button>
      </div>
    </FlowDialog>
  )
}

interface ReceiptProps {
  title: React.Ref<HTMLHeadingElement>
  total: string
  facts: [label: string, value: string][]
  onDone: () => void
}

function Receipt({ title, total, facts, onDone }: ReceiptProps) {
  return (
    <section
      aria-label="Receipt"
      className="flex flex-1 flex-col px-4 pt-10 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-opacity duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] lg:p-0 starting:opacity-0"
    >
      <span className="grid size-[56px] place-items-center rounded-full bg-positive/15 text-positive">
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
      <h1 ref={title} tabIndex={-1} className="mt-5 text-2xl font-semibold tracking-tight outline-none">
        You paid {total}
      </h1>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">
        Order {ORDER} is confirmed. A receipt is in your inbox.
      </p>
      <dl className="mt-7 mb-8 divide-y rounded-2xl border bg-card px-4 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 py-3.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={onDone} className={cn(WIDE, "bg-muted hover:bg-muted-foreground/20 lg:mt-0")}>
        Back to the shop
      </button>
    </section>
  )
}

/** "Visa •••• 4242". */
const nameOf = ({ label, brand, last4 }: PaymentMethod) =>
  [label ?? (brand ? cardBrandInfo(brand).name : "Bank account"), last4 && `•••• ${last4}`].filter(Boolean).join(" ")

const ICON = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.25,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const

/** The size of a card's brand mark, so the rows line up. */
const SMALL_TILE = "grid h-[24px] w-[36px] shrink-0 place-items-center rounded-md bg-muted"

function PinIcon() {
  return (
    <span className={SMALL_TILE}>
      <svg {...ICON} strokeWidth={2} className="size-4">
        <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />
      </svg>
    </span>
  )
}

function BankIcon() {
  return (
    <span className={SMALL_TILE}>
      <svg {...ICON} strokeWidth={2} className="size-4">
        <path d="M4 20h16M4 10h16M12 4 4 10h16L12 4ZM6.5 10v7M10.2 10v7M13.8 10v7M17.5 10v7" />
      </svg>
    </span>
  )
}

/*
 * Sample data. Swap everything below for your own: the basket and delivery prices from your shop,
 * saved methods from your payment provider, and the code check from the card's bank.
 */

const SHOP = "Finch & Grain"
const CURRENCY = "EUR"
const ORDER = "FG-20417"
const CODE = "424242"
const SHIP_TO: Address = { name: "Mara Okafor", street: "14 Fade Street", city: "Dublin 2" }

/** They stand in for product photos. */
const OIL = (
  <svg viewBox="0 0 56 56" style={{ background: "#E6EBD6" }}>
    <path
      fill="#4B5D2A"
      d="M25 15h6v6.5c0 1.6 4.5 3 4.5 6.5v17a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V28c0-3.5 4.5-4.9 4.5-6.5z"
    />
    <path fill="#C49A3F" d="M24.5 9.5A1.5 1.5 0 0 1 26 8h4a1.5 1.5 0 0 1 1.5 1.5V15h-7z" />
    <path fill="#F6EED9" d="M20.5 30h15v11h-15z" />
    <circle fill="#7B8F3D" cx="28" cy="35.5" r="2.8" />
    <path fill="#fff" opacity=".28" d="M22.3 27.5h1.7V46h-1.7z" />
  </svg>
)
const SALT = (
  <svg viewBox="0 0 56 56" style={{ background: "#EADFD6" }}>
    <path fill="#FDFBF8" d="M18 21h20v23a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" />
    <path fill="#B8ABA0" d="M18 26.5c3-1.6 6 1 10 .3s7-1.8 10-.3V44a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" />
    <path fill="#4A3F38" d="M18 31.5h20v9H18z" />
    <path fill="#EADFD6" d="M22.5 34.5h11v1.2h-11zM24.5 37h7v1.2h-7z" />
    <path fill="#A9713F" d="M19.5 12h17l1.5 9H18z" />
    <path fill="#C48C57" d="M19.5 12h17l.4 2.5H19.1z" />
  </svg>
)
const TIN = (
  <svg viewBox="0 0 56 56" style={{ background: "#DCE4EC" }}>
    <path fill="#C9823A" d="M12.5 28c-2.5-8.5 5-13.5 15.5-13.5S46 19.5 43.5 28z" />
    <path
      stroke="#F0C48A"
      strokeWidth="2.2"
      strokeLinecap="round"
      fill="none"
      d="m20 23 3-4.5M27 22.5l3-4.5M34 23l3-4.5"
    />
    <path fill="#66758A" d="M11 29h34l-2.6 14.5a3 3 0 0 1-3 2.5H16.6a3 3 0 0 1-3-2.5z" />
    <path fill="#93A2B5" d="M10.5 26h35a1.8 1.8 0 0 1 0 3.6h-35a1.8 1.8 0 0 1 0-3.6z" />
    <path fill="#fff" opacity=".18" d="M15 31.5h4.5l1.5 12.5h-3.7z" />
  </svg>
)

const ITEMS: PaymentLine[] = [
  {
    id: "oil",
    label: "Olive oil, 500 ml",
    description: "2 × €11.90",
    amount: "23.80",
    picture: OIL,
  },
  {
    id: "salt",
    label: "Smoked sea salt",
    description: "120 g",
    amount: "6.45",
    picture: SALT,
  },
  {
    id: "tin",
    label: "Bread tin",
    description: "2 lb",
    amount: "18.00",
    picture: TIN,
  },
]

const DELIVERY: DeliveryOption[] = [
  { id: "delivery", label: "Delivery", description: "In 3 to 5 days", amount: "0" },
  { id: "delivery", label: "Delivery", description: "Tomorrow by noon", amount: "7.90" },
]

const PROMO_CODE = "WELCOME5"
/** What it takes off. */
const PROMO = "-5.00"

const METHODS: PaymentMethod[] = [
  { id: "visa", brand: "visa", last4: "4242", expiry: { month: 8, year: 2029 } },
  { id: "bank", label: "Joint account", last4: "3000", description: "Pay from your bank's app" },
]

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
