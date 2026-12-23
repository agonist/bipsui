"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import {
  checkIban,
  findIban,
  formatIban,
  IBAN_LENGTHS,
  isIbanPrefix,
  normalizeIban,
  reformatInput,
  type IbanStatus,
} from "@/registry/bips/lib/payment-format"
import { useFormReset } from "@/registry/bips/lib/use-form-reset"

export interface IbanDetails {
  /** The IBAN without spaces, uppercased: "DE89370400440532013000". */
  iban: string
  /** Two-letter country code, once typed. */
  country?: string
  /** The country's name in the field's locale. */
  countryName?: string
  /** Where the IBAN stands: "incomplete" while it is typed, "complete" once it checks out. */
  status: IbanStatus
  /** Right length for its country, check digits match, and a country you accept. */
  valid: boolean
}

export interface IbanInputProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "size"
> {
  /** The IBAN, with or without spaces. Pass it with `onValueChange` to control the field. */
  value?: string
  /** The starting IBAN when the field keeps its own state. */
  defaultValue?: string
  /** Called with the IBAN without spaces, and what the field found out about it. */
  onValueChange?: (iban: string, details: IbanDetails) => void
  /** Text above the field. Default "IBAN". */
  label?: React.ReactNode
  /** Countries you can pay, as two-letter codes. Default: every country that uses IBANs. */
  countries?: string[]
  /** BCP 47 locale for country names. Default "en-US". */
  locale?: string
  /** A problem your app found, such as "This account can't receive payments." */
  error?: string
  /** Submits the IBAN with a form under this name, without the spaces the field shows. */
  name?: string
}

// The longest IBAN anywhere. Typing stops at the country's own length; a paste may run longer, and is told so.
const MAX_LENGTH = 34

/**
 * An IBAN field. Groups the characters in fours as they are typed, uppercases them, names
 * the country, and checks the length and the check digits, which catch a mistyped character.
 */
export function IbanInput({
  value,
  defaultValue = "",
  onValueChange,
  label = "IBAN",
  countries,
  locale = "en-US",
  error,
  name,
  form,
  className,
  id,
  ref,
  disabled,
  onBlur,
  onFocus,
  "aria-describedby": describedBy,
  ...props
}: IbanInputProps) {
  const generatedId = React.useId()
  const inputId = id ?? `iban-${generatedId.replace(/[^\w-]/g, "")}`
  const messageId = `${inputId}-message`
  const [ownValue, setOwnValue] = React.useState(() => normalizeIban(defaultValue))
  const iban = normalizeIban(value ?? ownValue).slice(0, MAX_LENGTH)
  const shown = formatIban(iban)
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)
  const [focused, setFocused] = React.useState(false)
  const [left, setLeft] = React.useState(false)

  const details = describe(iban, countries, locale)
  const message = explain(details, { settled: left && !focused, locale, countries })
  const problem = error ?? message.problem

  function update(next: string) {
    if (value === undefined) setOwnValue(next)
    onValueChange?.(next, describe(next, countries, locale))
  }

  useFormReset(inputRef, () => {
    setLeft(false)
    update(normalizeIban(defaultValue))
  })

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const inputType = (event.nativeEvent as InputEvent).inputType
    const result = reformatInput(
      {
        previous: shown,
        next: input.value,
        caret: input.selectionStart ?? input.value.length,
        deletion:
          inputType === "deleteContentBackward"
            ? "backward"
            : inputType === "deleteContentForward"
              ? "forward"
              : undefined,
      },
      (text) => normalizeIban(text).slice(0, MAX_LENGTH),
      formatIban
    )
    const length = IBAN_LENGTHS[result.clean.slice(0, 2)]
    const typedPastEnd = length !== undefined && result.clean.length > length && result.clean.length > iban.length
    // A refused keystroke (a digit where the country goes, one past the country's length)
    // puts the text back with the caret where it was. React would restore it with the caret at the end.
    // Deleting is never refused, even when it leaves a start that can't be an IBAN ("DR76" → "R76"):
    // the message then says what is wrong, and the next edits are free until it is fixed.
    const breaksStart = !isIbanPrefix(result.clean) && isIbanPrefix(iban) && !inputType?.startsWith("delete")
    if (result.value === shown || breaksStart || typedPastEnd) {
      const caret = Math.max(0, (input.selectionStart ?? shown.length) - (input.value.length - shown.length))
      input.value = shown
      input.setSelectionRange(caret, caret)
      return
    }
    flushSync(() => update(result.clean))
    input.setSelectionRange(result.caret, result.caret)
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    props.onPaste?.(event)
    if (event.defaultPrevented) return
    const input = event.currentTarget
    const text = event.clipboardData.getData("text")
    // A whole IBAN takes the field over, even from inside a line of an invoice.
    const found = findIban(text)
    if (found) {
      event.preventDefault()
      flushSync(() => update(found))
      input.setSelectionRange(input.value.length, input.value.length)
      return
    }
    // Part of one, or one with a mistake in it: "IBAN: FR76 3000 6000…", in any case and spacing.
    const pasted = normalizeIban(text.replace(/^\s*iban\s*:?/i, ""))
    if (pasted === "") return
    event.preventDefault()
    const start = cleanIndex(shown, input.selectionStart ?? shown.length)
    const end = cleanIndex(shown, input.selectionEnd ?? shown.length)
    // Taken even when it can't be an IBAN: the message then says what is wrong with it, where a
    // paste that does nothing would leave people guessing.
    const next = (iban.slice(0, start) + pasted + iban.slice(end)).slice(0, MAX_LENGTH)
    flushSync(() => update(next))
    const caret = formatIban(next.slice(0, start + pasted.length)).length
    input.setSelectionRange(caret, caret)
  }

  return (
    <div
      className={cn(
        "relative w-full rounded-2xl border border-transparent bg-muted/60 px-4 pt-3 pb-2.5 transition-[border-color,background-color] duration-150",
        "has-[[data-iban-input]:focus]:border-ring/40 has-[[data-iban-input]:focus]:bg-muted/40",
        problem && "border-negative/30 has-[[data-iban-input]:focus]:border-negative/50",
        disabled && "opacity-60",
        className
      )}
    >
      <label htmlFor={inputId} className="block text-sm text-muted-foreground">
        {label}
      </label>
      {/* An IBAN is compared character by character, so it is never cut off: the type shrinks until a
          full IBAN from the country typed fits, down to 13px. */}
      {name && <input type="hidden" name={name} form={form} value={iban} disabled={disabled} />}
      <div dir="ltr" className="@container mt-1" style={{ "--chars": fullLength(iban) } as React.CSSProperties}>
        <input
          id={inputId}
          data-iban-input=""
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="DE89 3704 0044 0532 0130 00"
          aria-invalid={problem ? true : undefined}
          aria-describedby={describedBy ? `${messageId} ${describedBy}` : messageId}
          disabled={disabled}
          {...props}
          ref={inputRef}
          form={form}
          value={shown}
          onChange={handleChange}
          onPaste={handlePaste}
          onFocus={(event) => {
            setFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setFocused(false)
            if (iban !== "") setLeft(true)
            onBlur?.(event)
          }}
          className={cn(
            "h-9 w-full min-w-0 bg-transparent font-mono tracking-tight outline-none",
            "text-[length:clamp(13px,calc(100cqi/var(--chars)*1.7),1rem)] pointer-fine:text-[length:clamp(13px,calc(100cqi/var(--chars)*1.7),0.9375rem)]",
            "placeholder:text-muted-foreground/50 disabled:cursor-not-allowed"
          )}
        />
      </div>
      <p
        id={messageId}
        className={cn(
          "mt-0.5 min-h-5 text-[0.8125rem] leading-5 tabular-nums",
          problem ? "text-negative" : "text-muted-foreground"
        )}
      >
        {problem ?? (
          <span className={cn("inline-flex items-center gap-1.5", details.valid && "text-foreground")}>
            {/* At once: the last keystroke brings it, and nothing a keystroke changes animates. */}
            {details.valid && (
              <span className="grid size-4 place-items-center rounded-full bg-positive text-background">
                <CheckIcon />
              </span>
            )}
            {message.hint}
          </span>
        )}
      </p>
      {/* Screen readers hear problems and the final verdict, not the count on every keystroke. */}
      <span className="sr-only" aria-live="polite">
        {problem ?? (details.valid ? `${details.countryName ?? ""} IBAN checks out` : "")}
      </span>
    </div>
  )
}

function describe(iban: string, countries: string[] | undefined, locale: string): IbanDetails {
  const check = checkIban(iban)
  const countryName = check.country && IBAN_LENGTHS[check.country] ? regionName(check.country, locale) : undefined
  const accepted = !countries || (check.country !== undefined && countries.includes(check.country))
  return {
    iban,
    country: check.country,
    countryName,
    status: check.status,
    valid: check.status === "complete" && accepted,
  }
}

function explain(
  details: IbanDetails,
  { settled, locale, countries }: { settled: boolean; locale: string; countries?: string[] }
): { problem?: string; hint?: string } {
  const { status, country, countryName, iban } = details
  const length = country ? IBAN_LENGTHS[country] : undefined
  if (status === "unknown-country" && country) return { problem: `${country} isn't a country that uses IBANs.` }
  // Said as soon as the country is typed, not after the other 20 characters.
  if (country && length && countries && !countries.includes(country)) {
    return { problem: `Payments to ${countryName ?? country} aren't available.` }
  }
  if (status === "invalid") return { problem: "This IBAN doesn't check out. Look for a mistyped character." }
  if (status === "too-long" || (status === "incomplete" && settled && length)) {
    return {
      problem: `IBANs from ${countryName ?? country} have ${length} characters. This one has ${iban.length}.`,
    }
  }
  if (status === "complete") return { hint: countryName }
  if (status === "incomplete" && length) {
    const count = new Intl.NumberFormat(locale).format(iban.length)
    return { hint: `${countryName} · ${count} of ${length} characters` }
  }
  return {}
}

const regionNames = new Map<string, Intl.DisplayNames>()

function regionName(code: string, locale: string) {
  let names = regionNames.get(locale)
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "region" })
    regionNames.set(locale, names)
  }
  return names.of(code) ?? code
}

/** Characters, spaces included, in a full IBAN from the country typed so far: the width the field sizes its type for. */
function fullLength(iban: string) {
  const length = IBAN_LENGTHS[iban.slice(0, 2)] ?? 22
  return Math.max(length, iban.length) + Math.ceil(Math.max(length, iban.length) / 4) - 1
}

/** How many IBAN characters come before a position in the grouped text. */
function cleanIndex(formatted: string, position: number) {
  return normalizeIban(formatted.slice(0, position)).length
}

function CheckIcon() {
  return (
    <svg
      aria-hidden
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}
