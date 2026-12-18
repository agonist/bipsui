"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import {
  cardBrandInfo,
  cardDigits,
  cardNumberMaxLength,
  cardNumberStatus,
  detectCardBrand,
  expiryStatus,
  formatCardNumber,
  formatExpiry,
  isExpiryPrefix,
  parseExpiry,
  reformatInput,
  type CardBrand,
  type CardExpiry,
} from "@/registry/bips/lib/payment-format"
import { CardBrandIcon } from "@/registry/bips/ui/card-brand-icon"

export interface CardDetails {
  /** The card number, digits only. */
  number: string
  /** The network, once the first digits settle it. */
  brand?: CardBrand
  /** Month and four-digit year, once both are typed. */
  expiry?: CardExpiry
  /** The security code, digits only. */
  cvc: string
  /** Every part is filled in and passes its checks. */
  complete: boolean
  /** The problem the field is showing, if any. */
  error?: string
}

export interface CardInputProps {
  /** Called on every edit, with the card as it stands. */
  onChange?: (card: CardDetails) => void
  /** Called when the last part is filled in and everything checks out. */
  onComplete?: (card: CardDetails) => void
  /** Networks you take. A card from another one is refused with a message. Default: all of them. */
  brands?: CardBrand[]
  /** Starting values, such as a number your app already knows. */
  defaultValue?: { number?: string; expiry?: string; cvc?: string }
  /** A problem your app found, such as "Your card was declined." Shown when the field has none of its own. */
  error?: string
  /** Text above the field. */
  label?: React.ReactNode
  /** Prefix for the inputs' `name` attributes in a form: `card-number`, `card-expiry`, `card-cvc`. */
  name?: string
  disabled?: boolean
  className?: string
}

type Field = "number" | "expiry" | "cvc"
type Values = Record<Field, string>

const ORDER: Field[] = ["number", "expiry", "cvc"]
const ALL_BRANDS: CardBrand[] = ["visa", "mastercard", "amex", "discover", "diners", "jcb", "unionpay", "maestro"]

/**
 * A card number, expiry date and security code, in one field. The number groups itself the
 * way the card prints it and the brand shows as soon as the first digits settle it. Each
 * part moves on to the next when it is complete, and Backspace at the start goes back.
 */
export function CardInput({
  onChange,
  onComplete,
  brands = ALL_BRANDS,
  defaultValue,
  error: appError,
  label,
  name,
  disabled,
  className,
}: CardInputProps) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const messageId = `card-${id}-message`
  const cvcHintId = `card-${id}-cvc-hint`
  const refs = {
    number: React.useRef<HTMLInputElement>(null),
    expiry: React.useRef<HTMLInputElement>(null),
    cvc: React.useRef<HTMLInputElement>(null),
  }

  const [values, setValues] = React.useState<Values>(() => {
    const number = formatCardNumber(defaultValue?.number ?? "")
    const parsed = defaultValue?.expiry ? parseExpiry(defaultValue.expiry) : undefined
    return {
      number,
      expiry: parsed ? formatExpiry(`${pad(parsed.month)}${String(parsed.year).slice(-2)}`) : "",
      cvc: cardDigits(defaultValue?.cvc ?? ""),
    }
  })
  // Fields left once with something in them. Until then an unfinished part isn't an error.
  const [left, setLeft] = React.useState<Record<Field, boolean>>({ number: false, expiry: false, cvc: false })
  const [focused, setFocused] = React.useState<Field | null>(null)
  const wasComplete = React.useRef(false)

  const today = useToday()
  const card = describe(values, { left, focused, brands, appError, today })

  function commit(next: Values, nextLeft = left) {
    setValues(next)
    const described = describe(next, { left: nextLeft, focused, brands, appError, today })
    onChange?.(described)
    if (described.complete && !wasComplete.current) onComplete?.(described)
    wasComplete.current = described.complete
  }

  function handleChange(field: Field, event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const { inputType, data } = event.nativeEvent as InputEvent
    const previous = values[field]

    // "1" then a slash means January, as written on paper: the month is padded and the year comes next.
    if (field === "expiry" && data && /^[/.\- ]$/.test(data) && cardDigits(previous) === "1") {
      const expiry = formatExpiry("01")
      flushSync(() => commit({ ...values, expiry }))
      input.setSelectionRange(expiry.length, expiry.length)
      return
    }
    const result = reformatInput(
      {
        previous,
        next: input.value,
        caret: input.selectionStart ?? input.value.length,
        deletion:
          inputType === "deleteContentBackward"
            ? "backward"
            : inputType === "deleteContentForward"
              ? "forward"
              : undefined,
      },
      cleaner(field, values),
      field === "number" ? (clean) => formatCardNumber(clean) : field === "expiry" ? formatExpiry : (clean) => clean
    )

    // A refused keystroke (a letter, a 13th month) puts the text back with the caret where it was.
    // Done by hand: React would restore the text too, but with the caret at the end.
    if (result.value === previous || (field === "expiry" && !isExpiryPrefix(result.clean))) {
      const caret = Math.max(0, (input.selectionStart ?? previous.length) - (input.value.length - previous.length))
      input.value = previous
      input.setSelectionRange(caret, caret)
      return
    }

    const next = { ...values, [field]: result.value }
    if (field === "number") {
      // A brand with a shorter code (Amex → Visa) trims what was typed.
      const brand = detectCardBrand(result.clean)
      next.cvc = next.cvc.slice(0, brand ? cardBrandInfo(brand).cvcLength : 4)
    }
    // Commit now, so the caret can go back where it belongs before the browser paints.
    flushSync(() => commit(next))
    input.setSelectionRange(result.caret, result.caret)

    const atEnd = result.caret === result.value.length
    if (atEnd && isFieldDone(field, next, today, brands)) focusField(ORDER[ORDER.indexOf(field) + 1], "end")
  }

  function focusField(field: Field | undefined, at: "start" | "end") {
    const input = field ? refs[field].current : null
    if (!input) return
    input.focus()
    const position = at === "start" ? 0 : input.value.length
    input.setSelectionRange(position, position)
  }

  function handleKeyDown(field: Field, event: React.KeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const collapsed = input.selectionStart === input.selectionEnd
    const index = ORDER.indexOf(field)
    // Moving between the parts feels like one field: Backspace or ← at the start goes back, → at the end goes on.
    if (
      collapsed &&
      input.selectionStart === 0 &&
      (event.key === "Backspace" || event.key === "ArrowLeft") &&
      index > 0
    ) {
      event.preventDefault()
      focusField(ORDER[index - 1], "end")
    } else if (collapsed && input.selectionStart === input.value.length && event.key === "ArrowRight" && index < 2) {
      event.preventDefault()
      focusField(ORDER[index + 1], "start")
    }
  }

  function handleExpiryPaste(event: React.ClipboardEvent<HTMLInputElement>) {
    // "1/27" or "01/2027": read the date as written instead of digit by digit.
    const parsed = parseExpiry(event.clipboardData.getData("text"))
    if (!parsed) return
    event.preventDefault()
    const input = event.currentTarget
    const expiry = formatExpiry(`${pad(parsed.month)}${String(parsed.year).slice(-2)}`)
    flushSync(() => commit({ ...values, expiry }))
    input.setSelectionRange(expiry.length, expiry.length)
    if (isFieldDone("expiry", { ...values, expiry }, today, brands)) focusField("cvc", "end")
  }

  function handleBlur(field: Field) {
    setFocused(null)
    if (values[field] !== "" && !left[field]) {
      const nextLeft = { ...left, [field]: true }
      setLeft(nextLeft)
      onChange?.(describe(values, { left: nextLeft, focused: null, brands, appError, today }))
    }
  }

  const brand = card.brand
  const cvcLength = brand ? cardBrandInfo(brand).cvcLength : 3
  const invalid = card.fieldErrors

  const inputClass = cn(
    "h-12 w-full min-w-0 bg-transparent px-4 text-base tabular-nums outline-none pointer-fine:text-sm",
    "placeholder:text-muted-foreground/70 disabled:cursor-not-allowed"
  )

  return (
    <div className={cn("w-full", className)}>
      {label && (
        <label htmlFor={`card-${id}-number`} className="mb-1.5 block text-sm text-muted-foreground">
          {label}
        </label>
      )}
      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-card shadow-xs transition-[border-color,box-shadow] duration-150",
          "focus-within:border-ring/60 focus-within:ring-[3px] focus-within:ring-ring/15",
          card.error && "border-negative/40 focus-within:border-negative/60 focus-within:ring-negative/15",
          disabled && "opacity-60"
        )}
      >
        <div className="@container flex items-center border-b pr-3.5">
          <input
            ref={refs.number}
            id={`card-${id}-number`}
            name={name ? `${name}-number` : undefined}
            aria-label={label ? undefined : "Card number"}
            aria-invalid={invalid.number || undefined}
            aria-describedby={messageId}
            inputMode="numeric"
            autoComplete="cc-number"
            autoCorrect="off"
            spellCheck={false}
            placeholder="1234 1234 1234 1234"
            disabled={disabled}
            value={values.number}
            onChange={(event) => handleChange("number", event)}
            onKeyDown={(event) => handleKeyDown("number", event)}
            onFocus={() => setFocused("number")}
            onBlur={() => handleBlur("number")}
            className={cn(inputClass, invalid.number && "text-negative")}
          />
          {/* Swaps at once: typing changes it, and nothing a keystroke changes animates. */}
          <span className="flex h-5 shrink-0 items-center">
            {brand ? (
              <CardBrandIcon brand={brand} size={32} />
            ) : (
              // Before the brand is known: the networks you take, so nobody types an Amex in vain.
              <span
                className="flex gap-1"
                aria-label={`Accepted: ${brands.map((option) => cardBrandInfo(option).name).join(", ")}`}
                role="img"
              >
                {/* As many as leave the placeholder room: three from 19rem, two from 16rem, else one. */}
                {brands.slice(0, 3).map((option, index) => (
                  <CardBrandIcon
                    key={option}
                    brand={option}
                    size={26}
                    aria-hidden
                    className={cn(index === 1 && "hidden @[16rem]:block", index === 2 && "hidden @[19rem]:block")}
                  />
                ))}
              </span>
            )}
          </span>
        </div>
        <div className="grid grid-cols-2">
          <input
            ref={refs.expiry}
            name={name ? `${name}-expiry` : undefined}
            aria-label="Expiry date"
            aria-invalid={invalid.expiry || undefined}
            aria-describedby={messageId}
            inputMode="numeric"
            autoComplete="cc-exp"
            autoCorrect="off"
            spellCheck={false}
            placeholder="MM / YY"
            disabled={disabled}
            value={values.expiry}
            onChange={(event) => handleChange("expiry", event)}
            onKeyDown={(event) => handleKeyDown("expiry", event)}
            onPaste={handleExpiryPaste}
            onFocus={() => setFocused("expiry")}
            onBlur={() => handleBlur("expiry")}
            className={cn(inputClass, "border-r", invalid.expiry && "text-negative")}
          />
          <div className="relative flex items-center">
            <input
              ref={refs.cvc}
              name={name ? `${name}-cvc` : undefined}
              aria-label="Security code"
              aria-invalid={invalid.cvc || undefined}
              aria-describedby={`${cvcHintId} ${messageId}`}
              inputMode="numeric"
              autoComplete="cc-csc"
              autoCorrect="off"
              spellCheck={false}
              placeholder="CVC"
              disabled={disabled}
              value={values.cvc}
              onChange={(event) => handleChange("cvc", event)}
              onKeyDown={(event) => handleKeyDown("cvc", event)}
              onFocus={() => setFocused("cvc")}
              onBlur={() => handleBlur("cvc")}
              className={cn(inputClass, "pr-12", invalid.cvc && "text-negative")}
            />
            <span id={cvcHintId} className="sr-only">
              {cvcLength} digits on the {brand === "amex" ? "front" : "back"} of your card
            </span>
            <CvcHint front={brand === "amex"} className="pointer-events-none absolute right-3.5" />
          </div>
        </div>
      </div>
      <p
        id={messageId}
        aria-live="polite"
        className={cn("mt-1.5 min-h-5 text-[13px] leading-5", card.error ? "text-negative" : "text-muted-foreground")}
      >
        {card.error ?? ""}
      </p>
    </div>
  )
}

/** What each part keeps of what was typed: digits, no more than the brand allows. */
function cleaner(field: Field, values: Values) {
  if (field === "number") {
    return (text: string) => {
      const digits = cardDigits(text)
      return digits.slice(0, cardNumberMaxLength(detectCardBrand(digits)))
    }
  }
  if (field === "expiry") return (text: string) => cardDigits(text).slice(0, 6)
  const brand = detectCardBrand(values.number)
  return (text: string) => cardDigits(text).slice(0, brand ? cardBrandInfo(brand).cvcLength : 4)
}

/** A part is done when it can't take more: the next keystroke belongs to the next part. */
function isFieldDone(field: Field, values: Values, today: Date | null, brands: CardBrand[]) {
  if (field === "number") {
    const digits = cardDigits(values.number)
    const brand = detectCardBrand(digits)
    // A card the shop doesn't take keeps the focus: the number is what has to change.
    if (cardNumberStatus(digits) !== "complete" || (brand && !brands.includes(brand))) return false
    // A Visa can run to 19 digits, but nearly all have 16: move on there, as people expect.
    return digits.length === cardNumberMaxLength(brand) || digits.length === 16
  }
  if (field === "expiry") return expiryStatus(values.expiry, today) === "complete"
  return false
}

interface Described extends CardDetails {
  fieldErrors: Record<Field, boolean>
}

function describe(
  values: Values,
  context: {
    left: Record<Field, boolean>
    focused: Field | null
    brands: CardBrand[]
    appError?: string
    today: Date | null
  }
): Described {
  const { left, focused, brands, appError, today } = context
  const number = cardDigits(values.number)
  const brand = detectCardBrand(number)
  const cvcLength = brand ? cardBrandInfo(brand).cvcLength : 3
  const numberStatus = cardNumberStatus(number)
  const dateStatus = expiryStatus(values.expiry, today)
  // "Incomplete" waits until the person leaves the part; a wrong number or a past date shows at once.
  const settled = (field: Field) => left[field] && focused !== field

  const problems: Record<Field, string | undefined> = {
    number:
      brand && !brands.includes(brand)
        ? `We don't take ${cardBrandInfo(brand).name} cards.`
        : // At 16 digits a number is as long as nearly every card gets, so a failed check shows there.
          numberStatus === "invalid" && (number.length >= Math.min(16, cardNumberMaxLength(brand)) || settled("number"))
          ? "Your card number is invalid."
          : numberStatus === "incomplete" && settled("number")
            ? "Your card number is incomplete."
            : undefined,
    expiry:
      dateStatus === "past"
        ? "Your card has expired."
        : dateStatus === "invalid"
          ? "Your card's expiry year is invalid."
          : dateStatus === "incomplete" && settled("expiry")
            ? "Your card's expiry date is incomplete."
            : undefined,
    cvc:
      values.cvc.length > 0 && values.cvc.length < cvcLength && settled("cvc")
        ? "Your card's security code is incomplete."
        : undefined,
  }

  const complete =
    numberStatus === "complete" &&
    (brand === undefined || brands.includes(brand)) &&
    dateStatus === "complete" &&
    values.cvc.length === cvcLength
  const fieldError = problems.number ?? problems.expiry ?? problems.cvc

  return {
    number,
    brand,
    expiry: dateStatus === "complete" ? parseExpiry(values.expiry) : undefined,
    cvc: values.cvc,
    complete,
    error: fieldError ?? appError,
    fieldErrors: { number: !!problems.number, expiry: !!problems.expiry, cvc: !!problems.cvc },
  }
}

// The month is the viewer's, so the server leaves the date check to the browser: reading the
// clock while rendering on a server is wrong for the viewer, and an error under Next.js prerendering.
const noSubscribe = () => () => {}
const thisMonth = () => {
  const now = new Date()
  return now.getFullYear() * 12 + now.getMonth()
}

function useToday() {
  const month = React.useSyncExternalStore(noSubscribe, thisMonth, () => null)
  return React.useMemo(() => (month === null ? null : new Date(Math.floor(month / 12), month % 12, 1)), [month])
}

function pad(month: number) {
  return String(month).padStart(2, "0")
}

/** Where the code is: the back of the card, or the front for American Express. */
function CvcHint({ front, className }: { front: boolean; className?: string }) {
  return (
    <svg
      aria-hidden
      width="26"
      height="18"
      viewBox="0 0 26 18"
      fill="none"
      className={cn("text-muted-foreground", className)}
    >
      <rect x="0.75" y="0.75" width="24.5" height="16.5" rx="2.75" stroke="currentColor" strokeWidth="1.5" />
      {front ? (
        <>
          <rect x="4" y="5" width="5" height="4" rx="1" fill="currentColor" opacity="0.5" />
          <path
            d="M14 6h.01M16.5 6h.01M19 6h.01M21.5 6h.01"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path d="M1 5h24" stroke="currentColor" strokeWidth="2.5" />
          <rect x="13" y="9.5" width="9" height="4" rx="1" fill="currentColor" opacity="0.5" />
        </>
      )}
    </svg>
  )
}
