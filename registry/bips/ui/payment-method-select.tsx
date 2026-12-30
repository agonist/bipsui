"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { cardBrandInfo, type CardBrand } from "@/registry/bips/lib/payment-format"
import { CardBrandIcon } from "@/registry/bips/ui/card-brand-icon"

/** A saved card, a bank account, a wallet: anything a person can pay with. */
export interface PaymentMethod {
  /** Stable id. Given to `onValueChange`, and submitted with a form. */
  id: string
  /** What people call it: "Everyday account", "Apple Pay". Default for a card: its network's name. */
  label?: string
  /** A card's network. Draws its mark. */
  brand?: CardBrand
  /** The last four digits of the card or the account. */
  last4?: string
  /** A card's expiry. Once it has passed, the card can't be picked and says so. */
  expiry?: { month: number; year: number }
  /** A second line, such as "Balance €320.50" or "Takes 2 to 3 days". Default for a card: its expiry. */
  description?: string
  /** What stands for it on the left, such as a wallet's or a bank's logo. Default: the card's mark, or a bank. */
  icon?: React.ReactNode
  /** Why it can't be used now, such as "Up to €50 only". It stays in the list, switched off, and says why. */
  unavailable?: string
}

export interface PaymentMethodSelectProps extends Omit<
  React.ComponentProps<"fieldset">,
  "children" | "defaultValue" | "onChange"
> {
  /** What the person can pay with, in the order to list it. */
  methods: PaymentMethod[]
  /** Id of the picked method, or null for none. Pass it with `onValueChange` to control the list. */
  value?: string | null
  /** The id picked at first when the list keeps its own state. */
  defaultValue?: string
  /** Called with the id of the method the person picks. */
  onValueChange?: (id: string) => void
  /**
   * Shown under the list for the picked method, such as a note or a security code to type again. The room
   * for the tallest one is always kept, so a pick moves nothing.
   */
  details?: (method: PaymentMethod) => React.ReactNode
  /** Adds a last row to add another method. */
  onAdd?: () => void
  /** Text of that row. Default "Add a payment method". */
  addLabel?: string
  /** Adds an Update button to an expired card. */
  onUpdate?: (method: PaymentMethod) => void
  /** Text above the list. Default "Pay with". Null hides it: name the list with `aria-label` then. */
  label?: React.ReactNode
  /** Submits the picked id with a form under this name. */
  name?: string
  /** Keeps a form from being submitted until one is picked. */
  required?: boolean
}

/**
 * Picks what to pay with: saved cards, bank accounts and wallets, as one list of radio buttons. An
 * expired card stays where people look for it, switched off, with a way to update it.
 */
export function PaymentMethodSelect({
  methods,
  value,
  defaultValue,
  onValueChange,
  details,
  onAdd,
  addLabel = "Add a payment method",
  onUpdate,
  label = "Pay with",
  name,
  required,
  className,
  ...props
}: PaymentMethodSelectProps) {
  const generatedName = `payment-method-${React.useId().replace(/[^\w-]/g, "")}`
  const [ownValue, setOwnValue] = React.useState(defaultValue ?? null)
  const picked = value === undefined ? ownValue : value
  // A pick from the arrow keys shows at once, like any keyboard action.
  const [instant, setInstant] = React.useState(false)
  const pointer = React.useRef(false)
  const month = useThisMonth()
  const isExpired = ({ expiry }: PaymentMethod) =>
    expiry !== undefined && month !== null && expiry.year * 12 + expiry.month - 1 < month
  const notes = methods
    .filter((method) => method.unavailable === undefined && !isExpired(method))
    .map((method) => ({ id: method.id, note: details?.(method) }))
    .filter(({ note }) => note !== undefined && note !== null && note !== false && note !== "")

  function pick(id: string) {
    setInstant(!pointer.current)
    pointer.current = false
    if (value === undefined) setOwnValue(id)
    onValueChange?.(id)
  }

  return (
    <fieldset {...props} className={cn("relative w-full min-w-0", className)}>
      {label && <legend className="mb-2 text-sm text-muted-foreground">{label}</legend>}
      <div className="divide-y overflow-hidden rounded-2xl border bg-card text-card-foreground">
        {methods.map((method) => {
          const { id, brand, last4, expiry } = method
          const expired = isExpired(method)
          const off = expired || method.unavailable !== undefined
          const checked = picked === id && !off
          const title = method.label ?? (brand ? cardBrandInfo(brand).name : "Bank account")
          const line =
            method.unavailable ??
            (expired && expiry
              ? `Expired ${formatExpiry(expiry)}`
              : (method.description ?? (expiry ? `Expires ${formatExpiry(expiry)}` : undefined)))
          return (
            <div
              key={id}
              data-checked={checked || undefined}
              className={cn(
                !off && "has-[label:hover]:bg-accent/60",
                // The ring sits inside the row and follows the list's corners, which cut off what hangs over them.
                "first:rounded-t-[inherit] last:rounded-b-[inherit]",
                "has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50 has-[input:focus-visible]:ring-inset"
              )}
            >
              <div className="flex flex-wrap items-center">
                {/* Icons and gaps are in pixels: with larger text, the room goes to the words. Under 6rem of
                    room for them, the button moves below. */}
                <label
                  onPointerDown={() => {
                    pointer.current = true
                  }}
                  className={cn(
                    "flex min-h-16 min-w-0 flex-1 basis-[calc(76px+6rem)] touch-manipulation items-center gap-[12px] py-2.5 ps-[14px] pe-[14px] select-none",
                    off ? "cursor-not-allowed" : "cursor-pointer",
                    expired && onUpdate && "pe-2"
                  )}
                >
                  <input
                    type="radio"
                    name={name ?? generatedName}
                    value={id}
                    checked={checked}
                    disabled={off}
                    required={required}
                    aria-describedby={checked && notes.length > 0 ? `${generatedName}-note` : undefined}
                    onChange={() => pick(id)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn("grid w-[36px] shrink-0 place-items-center", off && "opacity-50 grayscale")}
                  >
                    {method.icon ?? (brand ? <CardBrandIcon brand={brand} size={36} aria-hidden /> : <BankIcon />)}
                  </span>
                  <span className="min-w-0 flex-1 text-sm leading-5">
                    <span className={cn("flex flex-wrap gap-x-1.5 font-medium", off && "text-muted-foreground")}>
                      <span className="min-w-0 [overflow-wrap:break-word]">{title}</span>
                      {last4 && (
                        <bdi className="shrink-0 tabular-nums">
                          <span aria-hidden>•••• </span>
                          <span className="sr-only">ending in </span>
                          {last4}
                        </bdi>
                      )}
                    </span>
                    {line && (
                      <span
                        className={cn(
                          "block text-[0.8125rem] text-pretty text-muted-foreground",
                          expired && "text-negative"
                        )}
                      >
                        {line}
                      </span>
                    )}
                  </span>
                  {!off && (
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-[20px] shrink-0 place-items-center rounded-full border-[1.5px]",
                        !instant && "transition-[background-color,border-color] duration-150",
                        checked ? "border-primary bg-primary" : "border-muted-foreground/40"
                      )}
                    >
                      <span
                        className={cn(
                          "size-[8px] rounded-full bg-primary-foreground",
                          !instant && "transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
                          checked ? "scale-100 opacity-100" : "scale-75 opacity-0"
                        )}
                      />
                    </span>
                  )}
                </label>
                {expired && onUpdate && (
                  <button
                    type="button"
                    onClick={() => onUpdate(method)}
                    aria-label={`Update ${title}${last4 ? ` ending in ${last4}` : ""}`}
                    className={cn(
                      "relative my-2 ms-auto me-3 h-8 shrink-0 cursor-pointer touch-manipulation rounded-4xl bg-secondary px-3 text-[0.8125rem] font-medium text-secondary-foreground select-none hover:bg-accent",
                      "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                      "after:absolute after:-inset-1.5 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    )}
                  >
                    Update
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className={cn(
              "flex min-h-14 w-full cursor-pointer touch-manipulation items-center gap-[12px] px-[14px] py-2.5 text-start text-sm font-medium select-none first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-accent/60",
              "transition-[background-color] duration-150 active:bg-accent",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
            )}
          >
            <span aria-hidden className="grid w-[36px] shrink-0 place-items-center">
              <span className="grid h-[24px] w-[36px] place-items-center rounded-md border border-dashed border-muted-foreground/50 text-muted-foreground">
                <PlusIcon />
              </span>
            </span>
            {addLabel}
          </button>
        )}
      </div>
      {notes.length > 0 && (
        // All of them in one grid cell, which is then as tall as the tallest.
        <div
          id={`${generatedName}-note`}
          className="mt-2.5 grid px-[14px] text-[0.8125rem] leading-5 text-muted-foreground"
        >
          {notes.map(({ id, note }) => (
            // Disabled, a field in one that isn't shown stays out of the form.
            <fieldset
              key={id}
              disabled={picked !== id}
              className={cn(
                "col-start-1 row-start-1 min-w-0",
                !instant && "transition-opacity duration-150",
                picked !== id && "invisible opacity-0"
              )}
            >
              {note}
            </fieldset>
          ))}
        </div>
      )}
    </fieldset>
  )
}

/** "04/28", as on the card. */
function formatExpiry({ month, year }: { month: number; year: number }) {
  return `${String(month).padStart(2, "0")}/${String(year).slice(-2)}`
}

// The month is the viewer's, so the server leaves the check to the browser: a page rendered in
// December would call January's cards good.
const noSubscribe = () => () => {}

function useThisMonth() {
  return React.useSyncExternalStore(
    noSubscribe,
    () => {
      const now = new Date()
      return now.getFullYear() * 12 + now.getMonth()
    },
    () => null
  )
}

function BankIcon() {
  return (
    <span className="grid h-[24px] w-[36px] place-items-center rounded-md bg-muted text-foreground">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
      >
        <path d="M4 20h16M4 10h16M12 4 4 10h16L12 4ZM6.5 10v7M10.2 10v7M13.8 10v7M17.5 10v7" />
      </svg>
    </span>
  )
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      className="size-3.5"
    >
      <path d="M3 8h10M8 3v10" />
    </svg>
  )
}
