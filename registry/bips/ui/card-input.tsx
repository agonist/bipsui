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
import { useFormReset } from "@/registry/bips/lib/use-form-reset"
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

export interface CardInputProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "defaultValue" | "onChange" | "role"
> {
  /** Called on every edit, and when leaving a part brings up a problem with it. Gets the card as it stands. */
  onChange?: (card: CardDetails) => void
  /** Called when the last part is filled in and everything checks out. */
  onComplete?: (card: CardDetails) => void
  /** Networks you take. A card from any other is refused with a message. Default: every card. */
  brands?: CardBrand[]
  /** Starting values, such as a number your app already knows. */
  defaultValue?: { number?: string; expiry?: string; cvc?: string }
  /** A problem your app found, such as "Your card was declined." Shown when the field has none of its own. */
  error?: string
  /** Text above the field. */
  label?: React.ReactNode
  /** Submits the card with a form, as `<name>-number` (digits only), `<name>-expiry` ("04/28") and `<name>-cvc`. */
  name?: string
  /** Keeps a form from being submitted while a part is empty. */
  required?: boolean
  disabled?: boolean
  /** Puts focus in the card number on mount. */
  autoFocus?: boolean
  /** The card number's input, to focus it. `ref` is the element around the whole field. */
  inputRef?: React.Ref<HTMLInputElement>
}

type Field = "number" | "expiry" | "cvc"
type Values = Record<Field, string>

const ORDER: Field[] = ["number", "expiry", "cvc"]
const NONE_LEFT: Record<Field, boolean> = { number: false, expiry: false, cvc: false }
const ALL_BRANDS: CardBrand[] = ["visa", "mastercard", "amex", "discover", "diners", "jcb", "unionpay", "maestro"]

/**
 * A card number, expiry date and security code, in one field. The number groups itself the
 * way the card prints it and the brand shows as soon as the first digits settle it. Each
 * part moves on to the next when it is complete, and Backspace at the start goes back.
 */
export function CardInput({
  onChange,
  onComplete,
  brands,
  defaultValue,
  error: appError,
  label,
  name,
  required,
  disabled,
  autoFocus,
  inputRef,
  className,
  ...props
}: CardInputProps) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const labelId = `card-${id}-label`
  const messageId = `card-${id}-message`
  const cvcHintId = `card-${id}-cvc-hint`
  const numberRef = React.useRef<HTMLInputElement>(null)
  const expiryRef = React.useRef<HTMLInputElement>(null)
  const cvcRef = React.useRef<HTMLInputElement>(null)

  React.useImperativeHandle(inputRef, () => numberRef.current as HTMLInputElement)

  const [values, setValues] = React.useState<Values>(() => startingValues(defaultValue))
  // Fields left once with something in them. Until then an unfinished part isn't an error.
  const [left, setLeft] = React.useState(NONE_LEFT)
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

  useFormReset(numberRef, () => {
    setLeft(NONE_LEFT)
    commit(startingValues(defaultValue), NONE_LEFT)
  })

  React.useEffect(() => {
    if (autoFocus) numberRef.current?.focus()
    // Only on mount, like the autofocus attribute.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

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
    const inputs = { number: numberRef, expiry: expiryRef, cvc: cvcRef }
    const input = field ? inputs[field].current : null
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
  const accepted = brands ?? ALL_BRANDS
  const cvcLength = brand ? cardBrandInfo(brand).cvcLength : 3
  const invalid = card.fieldErrors

  const inputClass = cn(
    "h-12 w-full min-w-0 bg-transparent px-4 text-base tabular-nums outline-none pointer-fine:text-sm",
    "placeholder:text-muted-foreground/70 disabled:cursor-not-allowed"
  )

  return (
    <div
      {...props}
      role="group"
      aria-labelledby={label ? labelId : props["aria-labelledby"]}
      aria-label={label ? undefined : (props["aria-label"] ?? "Card")}
      className={cn("relative w-full", className)}
    >
      {label && (
        <label id={labelId} htmlFor={`card-${id}-number`} className="mb-1.5 block text-sm text-muted-foreground">
          {label}
        </label>
      )}
      {name && (
        // What a form sends: digits, without the spaces the field shows.
        <>
          <input type="hidden" name={`${name}-number`} value={card.number} disabled={disabled} />
          <input type="hidden" name={`${name}-expiry`} value={values.expiry.replace(/\s/g, "")} disabled={disabled} />
          <input type="hidden" name={`${name}-cvc`} value={values.cvc} disabled={disabled} />
        </>
      )}
      {/* Numbers read left to right in every language, and so does a card. */}
      <div
        dir="ltr"
        className={cn(
          "overflow-hidden rounded-2xl border bg-card shadow-xs transition-[border-color,box-shadow] duration-150",
          "focus-within:border-ring/60 focus-within:ring-[3px] focus-within:ring-ring/15",
          card.error && "border-negative/40 focus-within:border-negative/60 focus-within:ring-negative/15",
          disabled && "opacity-60"
        )}
      >
        <div className="@container flex items-center border-b pe-3.5">
          <input
            ref={numberRef}
            id={`card-${id}-number`}
            aria-label="Card number"
            aria-invalid={invalid.number || undefined}
            aria-describedby={messageId}
            inputMode="numeric"
            autoComplete="cc-number"
            autoCorrect="off"
            spellCheck={false}
            placeholder="1234 1234 1234 1234"
            required={required}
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
                aria-label={`Accepted: ${accepted.map((option) => cardBrandInfo(option).name).join(", ")}`}
                role="img"
              >
                {/* As many as leave the placeholder room: three from 19rem, two from 16rem, else one. */}
                {accepted.slice(0, 3).map((option, index) => (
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
        {/* Side by side, or one under the other where large text leaves no room. The line between
            them is the grid's background showing through the gap, so it turns with them. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-px bg-border">
          <input
            ref={expiryRef}
            aria-label="Expiry date"
            aria-invalid={invalid.expiry || undefined}
            aria-describedby={messageId}
            inputMode="numeric"
            autoComplete="cc-exp"
            autoCorrect="off"
            spellCheck={false}
            placeholder="MM / YY"
            required={required}
            disabled={disabled}
            value={values.expiry}
            onChange={(event) => handleChange("expiry", event)}
            onKeyDown={(event) => handleKeyDown("expiry", event)}
            onPaste={handleExpiryPaste}
            onFocus={() => setFocused("expiry")}
            onBlur={() => handleBlur("expiry")}
            className={cn(inputClass, "bg-card", invalid.expiry && "text-negative")}
          />
          <div className="relative flex items-center bg-card">
            <input
              ref={cvcRef}
              aria-label="Security code"
              aria-invalid={invalid.cvc || undefined}
              aria-describedby={`${cvcHintId} ${messageId}`}
              inputMode="numeric"
              autoComplete="cc-csc"
              autoCorrect="off"
              spellCheck={false}
              placeholder="CVC"
              required={required}
              disabled={disabled}
              value={values.cvc}
              onChange={(event) => handleChange("cvc", event)}
              onKeyDown={(event) => handleKeyDown("cvc", event)}
              onFocus={() => setFocused("cvc")}
              onBlur={() => handleBlur("cvc")}
              className={cn(inputClass, "pe-11", invalid.cvc && "text-negative")}
            />
            <span id={cvcHintId} className="sr-only">
              {cvcLength} digits on the {brand === "amex" ? "front" : "back"} of your card
            </span>
            <CvcHint front={brand === "amex"} className="pointer-events-none absolute end-3.5" />
          </div>
        </div>
      </div>
      <p
        id={messageId}
        aria-live="polite"
        className={cn(
          "mt-1.5 min-h-5 text-[0.8125rem] leading-5",
          card.error ? "text-negative" : "text-muted-foreground"
        )}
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

function startingValues(defaultValue: CardInputProps["defaultValue"]): Values {
  const parsed = defaultValue?.expiry ? parseExpiry(defaultValue.expiry) : undefined
  return {
    number: formatCardNumber(defaultValue?.number ?? ""),
    expiry: parsed ? formatExpiry(`${pad(parsed.month)}${String(parsed.year).slice(-2)}`) : "",
    cvc: cardDigits(defaultValue?.cvc ?? ""),
  }
}

/**
 * How many digits a number is expected to stop at. A Visa can run to 19, but nearly all have 16.
 * UnionPay and Maestro really do vary, and so may a brand this field doesn't know: those wait for
 * the longest they can be.
 */
function usualLength(brand: CardBrand | undefined) {
  const longest = cardNumberMaxLength(brand)
  return brand === undefined || brand === "unionpay" || brand === "maestro" ? longest : Math.min(16, longest)
}

/** Whether a card can be paid with: without a list, any is. With one, a card of no known network isn't on it. */
function isTaken(brand: CardBrand | undefined, brands: CardBrand[] | undefined) {
  return brands === undefined || (brand !== undefined && brands.includes(brand))
}

/** A part is done when it can't take more: the next keystroke belongs to the next part. */
function isFieldDone(field: Field, values: Values, today: Date | null, brands: CardBrand[] | undefined) {
  if (field === "number") {
    const digits = cardDigits(values.number)
    const brand = detectCardBrand(digits)
    // A card the shop doesn't take keeps the focus: the number is what has to change.
    if (cardNumberStatus(digits) !== "complete" || !isTaken(brand, brands)) return false
    return digits.length === cardNumberMaxLength(brand) || digits.length === usualLength(brand)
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
    brands: CardBrand[] | undefined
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
      brand && !isTaken(brand, brands)
        ? `We don't take ${cardBrandInfo(brand).name} cards.`
        : // A failed check shows once the number is as long as it is expected to get. Before that, a
          // longer one may still be on its way.
          numberStatus === "invalid" && (number.length >= usualLength(brand) || settled("number"))
          ? "Your card number is invalid."
          : numberStatus === "complete" && !isTaken(brand, brands) && (number.length >= 16 || settled("number"))
            ? "We don't take this card."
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
    isTaken(brand, brands) &&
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
