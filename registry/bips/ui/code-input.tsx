"use client"

import * as React from "react"
import { motion, useAnimate } from "motion/react"

import { cn } from "@/lib/utils"
import { EASE_OUT, SPIN_DURATION, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { toLatinDigits } from "@/registry/bips/lib/payment-format"
import { useFormReset } from "@/registry/bips/lib/use-form-reset"

type Status = "idle" | "checking" | "wrong" | "right"

export interface CodeInputProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "size" | "pattern" | "readOnly"
> {
  /** How many characters the code has. Default 6. */
  length?: number
  /** "numeric" (the default) takes digits; "alphanumeric" takes letters too, uppercased. */
  characters?: "numeric" | "alphanumeric"
  /** The code typed so far. Pass it with `onValueChange` to control the field. */
  value?: string
  /** The starting code when the field keeps its own state. */
  defaultValue?: string
  /** Called on every edit. */
  onValueChange?: (code: string) => void
  /**
   * Checks a full code. Return or resolve `false`, or throw, when it is wrong: the field
   * shakes and the next character typed starts it over.
   */
  onComplete?: (code: string) => boolean | void | Promise<boolean | void>
  /** Cells per group, such as [3, 3]. Default: two halves for an even length, one group otherwise. */
  groups?: number[]
  /** Names the field for screen readers. Default "Verification code". */
  label?: string
  /** Shown after a wrong code. */
  errorMessage?: string
  /** Sends a new code. Adds "Resend code", available after `resendAfter` seconds. Throw to say it didn't go through. */
  onResend?: () => void | Promise<void>
  /** Seconds before a new code can be asked for. Default 30. */
  resendAfter?: number
  /** Focuses the field on mount: right for a screen that exists only to take the code. */
  autoFocus?: boolean
}

/**
 * A one-time code field: separate cells over one real input, so a code from a text message
 * fills it in one tap and a pasted "Your code is 482 913" lands whole. A full code is checked
 * at once; a wrong one shakes, and the next character typed starts it over.
 */
export function CodeInput({
  length = 6,
  characters = "numeric",
  value,
  defaultValue = "",
  onValueChange,
  onComplete,
  groups,
  label = "Verification code",
  errorMessage = "That code didn't work. Try again.",
  onResend,
  resendAfter = 30,
  disabled = false,
  autoFocus,
  className,
  ref,
  onFocus,
  onBlur,
  onPaste,
  onSelect,
  "aria-describedby": describedBy,
  ...props
}: CodeInputProps) {
  const messageId = `code-${React.useId().replace(/[^\w-]/g, "")}-message`
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)
  const [ownValue, setOwnValue] = React.useState(() => clean(defaultValue, characters).slice(0, length))
  const code = clean(value ?? ownValue, characters).slice(0, length)
  const [verdict, setVerdict] = React.useState<{ status: Status; code: string }>({ status: "idle", code: "" })
  // "Code accepted" is about the code that was checked: an app that clears the field takes it away.
  // A wrong one still says so over an empty field, as many apps clear the code themselves.
  const status = verdict.status === "right" && verdict.code !== code ? "idle" : verdict.status
  const [focused, setFocused] = React.useState(false)
  const [notice, setNotice] = React.useState<{ text: string; failed: boolean } | null>(null)
  const reduceMotion = usePrefersReducedMotion()
  const [scope, animate] = useAnimate<HTMLDivElement>()
  // Which attempt is current, so a slow check of an old code can't overwrite a newer one.
  const attempt = React.useRef(0)

  React.useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
    // Only on mount, like the autofocus attribute.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  useFormReset(inputRef, () => {
    attempt.current++
    setVerdict({ status: "idle", code: "" })
    setNotice(null)
    update(clean(defaultValue, characters).slice(0, length))
  })

  function update(next: string) {
    if (value === undefined) setOwnValue(next)
    onValueChange?.(next)
  }

  async function check(full: string) {
    if (!onComplete) return
    const current = ++attempt.current
    setVerdict({ status: "checking", code: full })
    let right = true
    try {
      right = (await onComplete(full)) !== false
    } catch {
      right = false
    }
    if (current !== attempt.current) return
    setVerdict({ status: right ? "right" : "wrong", code: full })
    if (!right && !reduceMotion && scope.current) {
      // From wherever it is: a second wrong code mid-shake carries on instead of snapping back.
      void animate(scope.current, { x: [null, -8, 7, -5, 3, 0] }, { duration: 0.35, ease: EASE_OUT })
    }
  }

  function enter(next: string, { pasted = false } = {}) {
    // A letter in a numeric code, or a character past the end, leaves the code as it was: it must
    // not send the same code to be checked again. Pasting it again after it was refused does.
    if (next === code && !(pasted && status === "wrong")) return
    attempt.current++
    setNotice(null)
    update(next)
    if (next.length === length) void check(next)
    else setVerdict({ status: "idle", code: next })
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const typed = clean(event.target.value, characters)
    // After a wrong code, typing starts over rather than adding to the end.
    const next = status === "wrong" && typed.length > code.length ? typed.slice(code.length) : typed
    enter(next.slice(0, length))
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    onPaste?.(event)
    if (event.defaultPrevented) return
    const found = findCode(event.clipboardData.getData("text"), length, characters)
    if (!found) return
    event.preventDefault()
    enter(found, { pasted: true })
  }

  /** Sends a new code. Says whether it went through. */
  async function resend() {
    const before = attempt.current
    setNotice(null)
    try {
      await onResend?.()
    } catch {
      setNotice({ text: "Couldn't send a new code. Try again.", failed: true })
      return false
    }
    setNotice({ text: "We sent a new code.", failed: false })
    // A code typed while it was sending may be the new one: it stays.
    if (attempt.current === before) {
      attempt.current++
      update("")
      setVerdict({ status: "idle", code: "" })
    }
    inputRef.current?.focus()
    return true
  }

  const sizes = groups ?? (length % 2 === 0 && length >= 6 ? [length / 2, length / 2] : [length])
  const active = focused && status !== "checking" ? Math.min(code.length, length - 1) : -1
  const message =
    status === "wrong"
      ? errorMessage
      : status === "checking"
        ? "Checking…"
        : status === "right"
          ? "Code accepted"
          : (notice?.text ?? "")
  const failed = status === "wrong" || (status === "idle" && notice?.failed)

  const offsets = sizes.map((_, group) => sizes.slice(0, group).reduce((total, size) => total + size, 0))
  return (
    <div className={cn("relative w-full", className)}>
      {/* A code reads left to right in every language. */}
      <div ref={scope} dir="ltr" className="relative">
        <div aria-hidden className={cn("flex items-center justify-center gap-1.5 sm:gap-2", disabled && "opacity-50")}>
          {sizes.map((size, group) => {
            const cells = Array.from({ length: size }, (_, offset) => offsets[group] + offset)
            return (
              <React.Fragment key={group}>
                {group > 0 && <span className="mx-0.5 h-0.5 w-2.5 shrink-0 rounded-4xl bg-border" />}
                {cells.map((index) => (
                  <Cell
                    key={index}
                    character={code[index]}
                    selected={index === active}
                    status={status}
                    reduceMotion={reduceMotion}
                  />
                ))}
              </React.Fragment>
            )
          })}
        </div>
        <input
          aria-label={label}
          {...props}
          ref={inputRef}
          aria-describedby={describedBy ? `${messageId} ${describedBy}` : messageId}
          aria-invalid={status === "wrong" || undefined}
          aria-busy={status === "checking" || undefined}
          inputMode={characters === "numeric" ? "numeric" : "text"}
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          // A form with half a code in it isn't sent.
          pattern={`${characters === "numeric" ? "[0-9]" : "[A-Za-z0-9]"}{${length}}`}
          disabled={disabled}
          readOnly={status === "checking"}
          value={code}
          onChange={handleChange}
          onPaste={handlePaste}
          onFocus={(event) => {
            setFocused(true)
            keepCaretAtEnd(event.currentTarget)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setFocused(false)
            onBlur?.(event)
          }}
          onSelect={(event) => {
            keepCaretAtEnd(event.currentTarget)
            onSelect?.(event)
          }}
          // Covers the cells so a tap on any of them focuses it; 16px stops iOS zooming in.
          className="absolute inset-0 size-full cursor-text bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none selection:bg-transparent disabled:cursor-not-allowed"
        />
      </div>

      {/* Each has a line of its own, always there: a message moves neither the resend button nor what follows. */}
      <div className="mt-3 flex flex-col items-center gap-1 text-center text-[0.8125rem] leading-5">
        <p
          id={messageId}
          className={cn(
            "flex min-h-5 items-center gap-1.5",
            failed ? "text-negative" : status === "right" ? "text-positive" : "text-muted-foreground"
          )}
        >
          {status === "checking" && <Spinner reduceMotion={reduceMotion} />}
          {message}
        </p>
        {onResend && (
          <div className="grid min-h-6 place-items-center">
            <Resend
              after={resendAfter}
              disabled={disabled}
              reduceMotion={reduceMotion}
              // Hidden, not removed, while a code is checked: the countdown keeps its place.
              hidden={status === "checking" || status === "right"}
              onResend={resend}
            />
          </div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </div>
  )
}

function Cell({
  character,
  selected,
  status,
  reduceMotion,
}: {
  character: string | undefined
  selected: boolean
  status: Status
  reduceMotion: boolean
}) {
  return (
    <span
      className={cn(
        "relative grid h-14 max-w-12 min-w-0 flex-1 place-items-center rounded-xl border bg-card text-2xl font-medium tabular-nums shadow-xs",
        // The highlight follows each keystroke at once; only the check's verdict fades in.
        status !== "idle" && "transition-[border-color,box-shadow,opacity] duration-150",
        selected && status === "idle" && "border-ring/70 ring-[3px] ring-ring/15",
        status === "wrong" && "border-negative/60 text-negative",
        status === "right" && "border-positive/60",
        status === "checking" && "opacity-60"
      )}
    >
      {character}
      {selected && !character && (
        // A blinking caret where the next character goes. Steady under reduced motion.
        <motion.span
          className="absolute h-6 w-0.5 rounded-4xl bg-foreground"
          animate={reduceMotion ? undefined : { opacity: [1, 1, 0, 0] }}
          transition={{ duration: 1.1, times: [0, 0.5, 0.5, 1], repeat: Infinity, ease: "linear" }}
        />
      )}
    </span>
  )
}

/** "Resend in 0:24", then a button. Counts down again after each resend. */
function Resend({
  after,
  disabled,
  reduceMotion,
  hidden,
  onResend,
}: {
  after: number
  disabled: boolean
  reduceMotion: boolean
  hidden: boolean
  onResend: () => Promise<boolean>
}) {
  const [remaining, setRemaining] = React.useState(after)
  const [sending, setSending] = React.useState(false)
  const [sends, setSends] = React.useState(0)

  // Counted from the clock: timers fall behind while a phone is locked or the tab is in the
  // background, which is where people are while they wait for the message.
  React.useEffect(() => {
    const endsAt = Date.now() + after * 1000
    const count = () => {
      const left = Math.max(0, Math.round((endsAt - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) window.clearInterval(timer)
    }
    const timer = window.setInterval(count, 1000)
    document.addEventListener("visibilitychange", count)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", count)
    }
  }, [after, sends])

  if (hidden) return null
  if (remaining > 0) {
    return (
      <span className="text-muted-foreground tabular-nums">
        Resend in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
      </span>
    )
  }
  return (
    <button
      type="button"
      aria-disabled={sending || disabled || undefined}
      onClick={async () => {
        if (sending || disabled) return
        setSending(true)
        const sent = await onResend()
        setSending(false)
        if (!sent) return
        setRemaining(after)
        setSends((count) => count + 1)
      }}
      className={cn(
        "relative inline-grid cursor-pointer touch-manipulation rounded-md px-1.5 py-0.5 font-medium text-foreground select-none hover:bg-accent aria-disabled:cursor-default",
        "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:opacity-60",
        // A finger gets more to hit than the words.
        "after:absolute after:-inset-x-1 after:-inset-y-2.5"
      )}
    >
      {/* Both labels hold the width, so the button doesn't change size under the finger. */}
      <span className={cn("col-start-1 row-start-1", sending && "invisible")}>Resend code</span>
      <span
        className={cn(
          "col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5",
          !sending && "invisible"
        )}
      >
        {sending ? <Spinner reduceMotion={reduceMotion} /> : <span className="size-3.5" />}
        Sending
      </span>
    </button>
  )
}

function Spinner({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={cn("size-3.5", reduceMotion ? "animate-pulse" : "animate-spin")}
      style={reduceMotion ? undefined : { animationDuration: SPIN_DURATION }}
      fill="none"
    >
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

// The caret lives at the end: cells fill in order, so there is nowhere else for it to be.
function keepCaretAtEnd(input: HTMLInputElement) {
  const end = input.value.length
  if (input.selectionStart !== end || input.selectionEnd !== end) input.setSelectionRange(end, end)
}

function clean(text: string, characters: "numeric" | "alphanumeric") {
  // An Arabic or Hindi keyboard types its own digits.
  const latin = toLatinDigits(text)
  return characters === "numeric" ? latin.replace(/\D/g, "") : latin.toUpperCase().replace(/[^A-Z0-9]/g, "")
}

/**
 * Picks the code out of pasted text: "Your code is 482 913. It expires in 10 minutes."
 * gives 482913, not 4829131. Prefers a run of exactly the right length.
 */
function findCode(pasted: string, length: number, characters: "numeric" | "alphanumeric") {
  const text = toLatinDigits(pasted)
  // Digits may be spaced or dashed ("482 913"); letter codes may only be dashed, or every word would join up.
  const runs =
    (characters === "numeric" ? text.match(/\d(?:[\s-]?\d)*/g) : text.match(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/g)) ?? []
  const candidates = runs.map((run) => clean(run, characters)).filter((run) => run.length === length)
  const exact = candidates.find((run) => /\d/.test(run)) ?? candidates[0]
  const fallback = clean(text, characters).slice(0, length)
  return exact ?? (fallback.length > 0 ? fallback : undefined)
}
