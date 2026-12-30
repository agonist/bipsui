"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
import {
  checkAddress,
  groupAddress,
  isLookalike,
  isSameAddress,
  toChecksumAddress,
} from "@/registry/bips/lib/evm-address"
import { useFormReset } from "@/registry/bips/lib/use-form-reset"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { AddressAvatar } from "@/registry/bips/ui/wallet-address"

/** An address the person already trusts: a contact, a past recipient, another of their wallets. */
export interface KnownAddress {
  /** The full address. */
  address: string
  /** What the person calls it: "Mara Okafor", "Ledger". */
  name: string
}

export type AddressInputStatus =
  | "empty"
  | "incomplete"
  | "invalid"
  | "bad-checksum"
  | "resolving"
  | "not-found"
  | "valid"

export interface AddressDetails {
  /** Where the field stands. There is an address to send to only when it is "valid". */
  status: AddressInputStatus
  /** The address to send to, in its checksummed form. Only when the status is "valid". */
  address?: string
  /** The name that was typed and looked up, such as "mara.eth". */
  name?: string
  /** The known address this one is, when it is one. */
  known?: KnownAddress
  /** The known address this one imitates: same start and end, different middle. */
  lookalike?: KnownAddress
}

export interface AddressInputProps extends Omit<
  React.ComponentProps<"textarea">,
  "value" | "defaultValue" | "onChange" | "children" | "rows" | "cols"
> {
  /** What the field holds: an address or a name. Pass it with `onValueChange` to control the field. */
  value?: string
  /** The starting text when the field keeps its own state. */
  defaultValue?: string
  /** Called with the text on every edit. */
  onValueChange?: (value: string) => void
  /**
   * Called when the address to send to changes: undefined until there is one. Names resolve
   * after the last keystroke, so read the recipient here, not from `onValueChange`.
   */
  onAddressChange?: (address: string | undefined, details: AddressDetails) => void
  /** Looks up a name such as "mara.eth". Resolve to null when nobody has it. Without this, only addresses are accepted. */
  resolveName?: (name: string) => Promise<string | null | undefined>
  /** Addresses the person knows. The field names them, offers them while it is empty, and warns about lookalikes. */
  known?: KnownAddress[]
  /** The sender's own address, to say so when it is the one entered. */
  self?: string
  /** Text above the field. Default "To". */
  label?: React.ReactNode
  /** A problem your app found, such as "This address can't receive USDC." */
  error?: string
  /** Submits the address with a form under this name: the one a name leads to, not the name. Empty until there is one. */
  name?: string
}

const RESOLVE_DELAY = 300
const MAX_SUGGESTIONS = 4

/**
 * Who to send to: an address or a name. Checks the checksum in the capitals, looks names up and
 * shows the full address behind them, and warns when an address only looks like one you know: the two
 * open side by side in a dialog.
 */
export function AddressInput({
  value,
  defaultValue = "",
  onValueChange,
  onAddressChange,
  resolveName,
  known = [],
  self,
  label = "To",
  error,
  name: fieldName,
  form,
  className,
  id,
  ref,
  disabled,
  placeholder = resolveName ? "0x… or name.eth" : "0x…",
  onBlur,
  onFocus,
  onKeyDown,
  onPaste,
  "aria-describedby": describedBy,
  ...props
}: AddressInputProps) {
  const generatedId = React.useId()
  const inputId = id ?? `address-${generatedId.replace(/[^\w-]/g, "")}`
  const messageId = `${inputId}-message`
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  React.useImperativeHandle(ref, () => fieldRef.current as HTMLTextAreaElement)
  const [ownValue, setOwnValue] = React.useState(defaultValue)
  const [focused, setFocused] = React.useState(false)
  const [left, setLeft] = React.useState(false)
  // What the last lookup found, kept with the name it was for so an old answer never lands on a new name.
  const [lookup, setLookup] = React.useState<{ name: string; address: string | null; failed: boolean } | null>(null)

  const [comparing, setComparing] = React.useState(false)
  const action = React.useRef<HTMLButtonElement>(null)

  // Bumped by Try again after a failed lookup.
  const [attempt, setAttempt] = React.useState(0)

  const text = value ?? ownValue
  const entry = cleanEntry(text)
  const name = resolveName && isName(entry) ? entry.toLowerCase() : undefined

  const answer = lookup && lookup.name === name ? lookup : null
  const details = describe(entry, name, answer?.address, known)
  const { status, address } = details

  // The effects below read the newest props and details without running again on every render.
  const latest = React.useRef({ resolveName, onAddressChange, details })
  React.useEffect(() => {
    latest.current = { resolveName, onAddressChange, details }
  })

  React.useEffect(() => {
    if (!name) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      let found: string | null | undefined = null
      let failed = false
      try {
        found = await latest.current.resolveName?.(name)
      } catch {
        failed = true
      }
      if (cancelled) return
      setLookup({ name, address: found && checkAddress(found) === "valid" ? toChecksumAddress(found) : null, failed })
    }, RESOLVE_DELAY)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [name, attempt])

  // Once per change of recipient, names included: they settle after the last edit.
  const outcome = `${status}:${address ?? ""}`
  const reported = React.useRef("empty:")
  React.useEffect(() => {
    if (reported.current === outcome) return
    reported.current = outcome
    latest.current.onAddressChange?.(latest.current.details.address, latest.current.details)
  }, [outcome])

  function update(next: string) {
    if (value === undefined) setOwnValue(next)
    onValueChange?.(next)
  }

  useFormReset(fieldRef, () => {
    setLeft(false)
    update(defaultValue)
  })

  function clear() {
    update("")
    setLeft(false)
    fieldRef.current?.focus()
  }

  async function paste() {
    try {
      update(cleanEntry(await navigator.clipboard.readText()))
    } catch {
      // No permission, or a browser that keeps the clipboard to itself: the field is ready for the keys.
    }
    fieldRef.current?.focus()
  }

  const settled = left && !focused
  const problem = error ?? explain(details, entry, { settled, names: Boolean(resolveName), failed: answer?.failed })
  const isSelf = Boolean(address && self && isSameAddress(address, self))
  const mixedScripts = Boolean(name && mixesScripts(name))
  const suggestions = entry === "" && !disabled ? known.slice(0, MAX_SUGGESTIONS) : []
  const spoken =
    problem ??
    (details.lookalike
      ? `Careful: this is not ${details.lookalike.name}'s address, only one that looks like it`
      : address
        ? [details.known?.name ?? details.name, isSelf ? "your own address" : "valid address"]
            .filter(Boolean)
            .join(", ")
        : "")

  return (
    <div className={cn("relative w-full", className)}>
      <div
        className={cn(
          "rounded-2xl border border-transparent bg-muted/60 px-4 pt-3 pb-2.5 transition-[border-color,background-color] duration-150",
          "has-[textarea:focus]:border-ring/40 has-[textarea:focus]:bg-muted/40",
          problem && "border-negative/30 has-[textarea:focus]:border-negative/50",
          disabled && "opacity-60"
        )}
      >
        <div className="flex min-h-5 items-start justify-between gap-3">
          <label htmlFor={inputId} className="min-w-0 text-sm text-muted-foreground">
            {label}
          </label>
          <button
            ref={action}
            type="button"
            disabled={disabled}
            onClick={entry === "" ? () => void paste() : clear}
            className={cn(
              "relative -me-1.5 cursor-pointer touch-manipulation rounded-md px-1.5 py-0.5 text-xs font-semibold text-foreground select-none disabled:cursor-default",
              "after:absolute after:-inset-x-2 after:-top-2.5 after:-bottom-1",
              "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none"
            )}
          >
            {entry === "" ? "Paste" : "Clear"}
          </button>
        </div>

        {fieldName && <input type="hidden" name={fieldName} form={form} value={address ?? ""} disabled={disabled} />}
        {/* Addresses and names read left to right in every language. */}
        <div dir="ltr" className="mt-1.5 flex items-start gap-2.5">
          {/* The disc is the address at a glance: the same one always looks the same. */}
          <span className="grid size-7 shrink-0 place-items-center">
            {status === "resolving" ? (
              <Spinner />
            ) : address ? (
              <AddressAvatar address={address} size={28} />
            ) : (
              <span className="size-7 rounded-full border border-dashed border-muted-foreground/40" />
            )}
          </span>
          {/* An address is never cut or shrunk: it wraps, and the field grows with it. A hidden copy of
              the text in the same grid cell gives the field its height. */}
          <div className="grid min-w-0 flex-1 text-base leading-7 pointer-fine:text-[0.9375rem]">
            <span
              aria-hidden
              className={cn(
                "invisible col-start-1 row-start-1 break-all whitespace-pre-wrap",
                !name && entry !== "" && "font-mono tracking-tight"
              )}
            >
              {text || placeholder}{" "}
            </span>
            <textarea
              ref={fieldRef}
              id={inputId}
              rows={1}
              inputMode="text"
              enterKeyHint="next"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={placeholder}
              aria-invalid={problem ? true : undefined}
              aria-describedby={describedBy ? `${messageId} ${describedBy}` : messageId}
              disabled={disabled}
              {...props}
              form={form}
              value={text}
              onChange={(event) => update(event.target.value.replace(/[\r\n]+/g, ""))}
              onPaste={(event) => {
                onPaste?.(event)
                if (event.defaultPrevented) return
                // A copied address brings spaces, line breaks or an "ethereum:" link along. It replaces the field:
                // two addresses are never joined.
                const pasted = cleanEntry(event.clipboardData.getData("text"))
                if (checkAddress(pasted) !== "valid" && checkAddress(pasted) !== "bad-checksum") return
                event.preventDefault()
                update(pasted)
              }}
              onKeyDown={(event) => {
                onKeyDown?.(event)
                // One line of meaning over two of text: Enter submits the form, as in any single-line field.
                if (event.key !== "Enter" || event.defaultPrevented || event.nativeEvent.isComposing) return
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }}
              onFocus={(event) => {
                setFocused(true)
                onFocus?.(event)
              }}
              onBlur={(event) => {
                setFocused(false)
                if (entry !== "") setLeft(true)
                onBlur?.(event)
              }}
              className={cn(
                "col-start-1 row-start-1 size-full min-w-0 resize-none overflow-hidden bg-transparent break-all outline-none",
                "placeholder:text-muted-foreground/60 disabled:cursor-not-allowed",
                !name && entry !== "" && "font-mono tracking-tight"
              )}
            />
          </div>
        </div>

        <div
          id={messageId}
          className={cn(
            "mt-1 min-h-5 text-[0.8125rem] leading-5",
            problem ? "text-negative" : "text-muted-foreground",
            // An answer from the lookup arrives on its own, so it fades in; what typing changes shows at once.
            name && address && "transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0"
          )}
        >
          {problem && !error && answer?.failed ? (
            <>
              {problem}{" "}
              <button
                type="button"
                onClick={() => {
                  setLookup(null)
                  setAttempt((count) => count + 1)
                }}
                className={LINK}
              >
                Try again
              </button>
            </>
          ) : (
            problem
          )}
          {!problem &&
            (status === "resolving" ? (
              `Looking up ${name}…`
            ) : address ? (
              <>
                {(details.known || isSelf) && (
                  <span className="flex items-center gap-1.5 text-foreground">
                    <CheckBadge />
                    {isSelf ? "Your own address" : details.known?.name}
                  </span>
                )}
                {details.lookalike && (
                  <span className="flex flex-wrap items-center gap-x-1.5 text-foreground">
                    <WarningIcon />
                    This isn&apos;t {details.lookalike.name}&apos;s address.
                    <button type="button" aria-haspopup="dialog" onClick={() => setComparing(true)} className={LINK}>
                      Compare
                    </button>
                  </span>
                )}
                {mixedScripts && !details.lookalike && (
                  <span className="flex items-center gap-1.5 text-foreground">
                    <WarningIcon />
                    This name mixes alphabets. Check all of it.
                  </span>
                )}
                {name && <GroupedAddress address={address} />}
                {!details.known && !isSelf && !name && !details.lookalike && "New address. Check it before you send."}
              </>
            ) : (
              ""
            ))}
        </div>
      </div>

      {suggestions.length > 0 && (
        <ul aria-label="Known addresses" className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((contact) => (
            <li key={contact.address} className="min-w-0">
              <button
                type="button"
                title={contact.address}
                onClick={() => {
                  // The names go once one is picked. The focus moves to what undoes it, not to the page.
                  flushSync(() => update(contact.address))
                  action.current?.focus()
                }}
                className={cn(
                  "inline-flex h-8 max-w-full cursor-pointer touch-manipulation items-center gap-1.5 rounded-4xl border bg-card ps-1 pe-3 text-[0.8125rem] font-medium select-none",
                  "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]",
                  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                )}
              >
                <AddressAvatar address={contact.address} size={22} />
                <span className="truncate">{contact.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <span className="sr-only" aria-live="polite">
        {spoken}
      </span>

      <FlowDialog
        open={comparing && details.lookalike !== undefined}
        onOpenChange={setComparing}
        title="Look at the middle"
        returnFocus={fieldRef}
      >
        {address && details.lookalike && (
          <>
            <dl className="space-y-2">
              <Compared label={details.lookalike.name} address={details.lookalike.address} against={address} />
              <Compared label="The one you entered" address={address} against={details.lookalike.address} />
            </dl>
            <p className="mt-4 mb-5 px-1 text-sm text-pretty text-muted-foreground">
              Scammers make addresses that start and end like one you know. What is sent to the wrong one is gone.
            </p>
            <button
              type="button"
              onClick={() => {
                setComparing(false)
                clear()
              }}
              className="min-h-14 w-full cursor-pointer touch-manipulation rounded-2xl bg-primary px-4 py-2 text-base font-semibold text-primary-foreground transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
            >
              Clear it
            </button>
          </>
        )}
      </FlowDialog>
    </div>
  )
}

const LINK =
  "cursor-pointer relative font-medium underline underline-offset-2 before:absolute before:-inset-2 focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"

// Two lines of five groups, so the same group sits in the same place in every address.
const GROUPED = "me-auto flex max-w-[29ch] flex-wrap gap-x-[0.7ch] font-mono"

/** The address behind a name, in full: the name is what was typed, this is where the money goes. */
function GroupedAddress({ address }: { address: string }) {
  return (
    <span dir="ltr" className={cn(GROUPED, "text-xs leading-5")}>
      <span className="sr-only">{address}</span>
      {groupAddress(address).map((group, index) => (
        <span key={index} aria-hidden>
          {group}
        </span>
      ))}
    </span>
  )
}

/** One of two addresses, with the groups that differ standing out. */
function Compared({ label, address, against }: { label: string; address: string; against: string }) {
  const other = groupAddress(against.toLowerCase())
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-muted/60 p-4">
      <AddressAvatar address={address} size={28} />
      <div className="min-w-0">
        <dt className="truncate text-sm font-medium">{label}</dt>
        <dd dir="ltr" className={cn(GROUPED, "mt-1 text-[0.8125rem] leading-6")}>
          <span className="sr-only">{address}</span>
          {groupAddress(address).map((group, index) => (
            <span
              key={index}
              aria-hidden
              className={cn(
                group.toLowerCase() === other[index]
                  ? "text-muted-foreground"
                  : "rounded bg-warning/20 font-semibold text-foreground"
              )}
            >
              {group}
            </span>
          ))}
        </dd>
      </div>
    </div>
  )
}

function describe(
  entry: string,
  name: string | undefined,
  resolved: string | null | undefined,
  known: KnownAddress[]
): AddressDetails {
  if (name && resolved === undefined) return { status: "resolving", name }
  if (name && resolved === null) return { status: "not-found", name }
  const status = name ? "valid" : checkAddress(entry)
  if (status !== "valid") return { status }
  const address = resolved ?? toChecksumAddress(entry)
  const match = known.find((contact) => isSameAddress(contact.address, address))
  return {
    status,
    address,
    name,
    known: match,
    lookalike: match ? undefined : known.find((contact) => isLookalike(contact.address, address)),
  }
}

function explain(
  { status, name }: AddressDetails,
  entry: string,
  { settled, names, failed }: { settled: boolean; names: boolean; failed?: boolean }
): string | undefined {
  switch (status) {
    case "bad-checksum":
      return "A character in this address is wrong. Copy it again from where you got it."
    case "not-found":
      return failed ? `Couldn't look up ${name}.` : `Nobody has the name ${name}.`
    case "incomplete":
      return settled ? `An address has 42 characters. This one has ${entry.length}.` : undefined
    case "invalid":
      if (/^0x[0-9a-f]{41,}$/i.test(entry)) return `An address has 42 characters. This one has ${entry.length}.`
      if (/^0x/i.test(entry)) return "An address only has digits and the letters a to f."
      // Letters could still become a name until the field is left.
      if (!settled) return undefined
      return names ? "Enter an address that starts with 0x, or a name like mara.eth." : "Addresses start with 0x."
    default:
      return undefined
  }
}

/** The address in what was typed or pasted: no spaces, no invisible characters, no link around it. */
function cleanEntry(text: string) {
  const bare = text.replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, "")
  // A payment request (EIP-681). One for a token starts with the token's contract, where money would be
  // lost: who gets it is in the link's `address`. Calls to anything else have no recipient to read.
  const request = /^ethereum:(?:pay-)?(0x[0-9a-f]{40})(?:@\d+)?(?:\/([^?]*))?(?:\?(.*))?$/i.exec(bare)
  if (request) {
    const [, target, call, query] = request
    if (!call) return target
    return (call === "transfer" && /(?:^|&)address=([^&]+)/.exec(query ?? "")?.[1]) || bare
  }
  // The page of an address on a block explorer.
  return /^https?:\/\/[^/]+\/address\/(0x[0-9a-f]{40})(?![0-9a-z])/i.exec(bare)?.[1] ?? bare
}

/** "mara.eth", "pay.mara.eth": something, a dot, and an ending of at least two characters. */
function isName(entry: string) {
  return !/^0x[0-9a-f]*$/i.test(entry) && /^[^.\s]+(\.[^.\s]+)*\.[^.\s]{2,}$/.test(entry)
}

const SCRIPTS = [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u, /\p{Script=Armenian}/u]

/** Letters from two alphabets in one name, such as a Cyrillic "а" inside "vitalik". */
function mixesScripts(name: string) {
  return SCRIPTS.filter((script) => script.test(name.replace(/\.[^.]+$/, ""))).length > 1
}

function Spinner() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      className="size-5 animate-spin text-muted-foreground [animation-duration:0.7s] motion-reduce:animate-pulse"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

function CheckBadge() {
  return (
    <span className="grid size-4 shrink-0 place-items-center rounded-full bg-positive text-background">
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
    </span>
  )
}

function WarningIcon() {
  return (
    <svg
      className="size-4 shrink-0 text-warning"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01" />
    </svg>
  )
}
