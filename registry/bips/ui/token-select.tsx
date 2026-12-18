"use client"

import * as React from "react"
import { AnimatePresence, motion, type Variants } from "motion/react"

import { cn } from "@/lib/utils"
import { formatAmount, formatFiat, shortenAddress } from "@/registry/bips/lib/crypto-format"
import { FADE, FADE_OUT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { TokenIcon, tokenKey, type Token } from "@/registry/bips/ui/token-icon"

export interface TokenOption extends Token {
  /** Amount held, as a decimal string. Tokens with a balance are listed first. */
  balance?: string
  /** Price of one token in USD, used to show what the balance is worth. */
  usdPrice?: number
  /**
   * Amount that Max leaves behind. Set it on the chain's own token (ETH on Ethereum),
   * so a transaction can still pay its network fee.
   */
  reserve?: string
}

export interface TokenSelectProps {
  /** Every token the person can pick. */
  tokens: TokenOption[]
  /** The selected token. */
  value?: TokenOption | null
  /** Called with the token the person picks. */
  onValueChange?: (token: TokenOption) => void
  /** Tokens shown as one-tap chips above the list. Default: the first four of `tokens`. */
  quickPicks?: TokenOption[]
  /** Which edge of the trigger the list lines up with. Default "start". */
  align?: "start" | "end"
  /** Trigger text when nothing is selected. Default "Select token". */
  placeholder?: string
  disabled?: boolean
  className?: string
}

type PopoverExit = "instant" | "fade" | "scale"

// The exit is picked when the popover closes, so it is read from AnimatePresence's `custom`.
const POPOVER_VARIANTS: Variants = {
  exit: (mode: PopoverExit) =>
    mode === "instant"
      ? { opacity: 0, transition: { duration: 0 } }
      : mode === "fade"
        ? { opacity: 0, transition: FADE_OUT }
        : { opacity: 0, scale: 0.97, transition: FADE_OUT },
}

/** A token picker: a pill that opens a searchable list with balances. */
export function TokenSelect({
  tokens,
  value,
  onValueChange,
  quickPicks,
  align = "start",
  placeholder = "Select token",
  disabled,
  className,
}: TokenSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [openInstant, setOpenInstant] = React.useState(false)
  const [closeInstant, setCloseInstant] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [activeIndex, setActiveIndex] = React.useState(0)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLUListElement | null>(null)
  const reduceMotion = usePrefersReducedMotion()
  const id = React.useId()
  const listId = `${id}-list`
  const optionId = (index: number) => `${id}-option-${index}`

  const matches = React.useMemo(() => filterTokens(tokens, query), [tokens, query])
  // Full token lists run to thousands; rendering them all made opening take ~300 ms. Typing narrows the rest.
  const results = React.useMemo(() => matches.slice(0, MAX_ROWS), [matches])
  const picks = quickPicks ?? tokens.slice(0, 4)
  const selectedKey = value ? tokenKey(value) : null

  React.useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setCloseInstant(false)
        setOpen(false)
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [open])

  function openList(fromKeyboard: boolean) {
    const selectedIndex = filterTokens(tokens, "").findIndex((token) => tokenKey(token) === selectedKey)
    setQuery("")
    setActiveIndex(selectedIndex > 0 && selectedIndex < MAX_ROWS ? selectedIndex : 0)
    setOpenInstant(fromKeyboard)
    setOpen(true)
  }

  function close({ restoreFocus, instant }: { restoreFocus: boolean; instant: boolean }) {
    setCloseInstant(instant)
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  function select(token: TokenOption, { instant }: { instant: boolean }) {
    onValueChange?.(token)
    close({ restoreFocus: true, instant })
  }

  function moveActive(next: number) {
    if (results.length === 0) return
    const index = (next + results.length) % results.length
    setActiveIndex(index)
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" })
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault()
        moveActive(activeIndex + 1)
        break
      case "ArrowUp":
        event.preventDefault()
        moveActive(activeIndex - 1)
        break
      case "Enter":
        event.preventDefault()
        if (results[activeIndex]) select(results[activeIndex], { instant: true })
        break
      case "Escape":
        event.preventDefault()
        close({ restoreFocus: true, instant: true })
        break
      case "Tab":
        close({ restoreFocus: false, instant: true })
        break
    }
  }

  const exitMode: PopoverExit = closeInstant ? "instant" : reduceMotion ? "fade" : "scale"

  // On open, the list scrolls to the selected token, centred, as the highlight starts there.
  const attachList = React.useCallback((node: HTMLUListElement | null) => {
    listRef.current = node
    const active = node?.querySelector<HTMLElement>('[data-active="true"]')
    if (node && active) node.scrollTop = active.offsetTop - (node.clientHeight - active.offsetHeight) / 2
  }, [])

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) =>
          open ? close({ restoreFocus: false, instant: event.detail === 0 }) : openList(event.detail === 0)
        }
        className={cn(
          "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border text-base font-semibold whitespace-nowrap shadow-xs",
          "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          value
            ? "bg-card pr-3 pl-1.5 text-card-foreground hover:bg-accent"
            : "border-transparent bg-primary pr-3 pl-4 text-primary-foreground hover:bg-primary/90",
          className
        )}
      >
        {value ? (
          <>
            <TokenIcon token={value} size={28} />
            <span title={value.symbol} className="max-w-[5.5rem] truncate">
              {value.symbol}
            </span>
          </>
        ) : (
          <span>{placeholder}</span>
        )}
        <ChevronIcon
          className={cn(
            "size-4 opacity-60 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
            // Turns at once when the keyboard opened or closed the list, as the list itself does.
            (open ? openInstant : closeInstant) && "transition-none",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence custom={exitMode}>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Select a token"
            initial={openInstant ? false : reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: FADE }}
            variants={POPOVER_VARIANTS}
            exit="exit"
            style={{ transformOrigin: align === "end" ? "top right" : "top left" }}
            // A click on the padding or the footer would move focus to the page, where the keys do nothing.
            onMouseDown={(event) => {
              if (event.target !== inputRef.current) event.preventDefault()
            }}
            className={cn(
              "absolute top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-xl shadow-black/5",
              align === "end" ? "right-0" : "left-0"
            )}
          >
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={inputRef}
                autoFocus
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={results[activeIndex] ? optionId(activeIndex) : undefined}
                aria-label="Search tokens"
                placeholder="Search name or paste address"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActiveIndex(0)
                  // Back to the top, where the highlight now is: Enter picks a row you can see.
                  if (listRef.current) listRef.current.scrollTop = 0
                }}
                onKeyDown={onInputKeyDown}
                // 16px on touch screens: iOS zooms the page into a smaller field when it takes focus.
                className="h-10 w-full rounded-xl bg-muted pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 pointer-fine:text-sm"
              />
            </div>

            {picks.length > 0 && query === "" && (
              <div className="flex flex-wrap gap-1 px-1 pt-2.5 pb-1.5">
                {picks.map((token) => (
                  <button
                    key={tokenKey(token)}
                    type="button"
                    tabIndex={-1}
                    onClick={(event) => select(token, { instant: event.detail === 0 })}
                    className={cn(
                      "inline-flex h-7 items-center gap-1 rounded-full border pr-2 pl-0.5 text-[13px] font-medium",
                      "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]",
                      tokenKey(token) === selectedKey && "bg-accent"
                    )}
                  >
                    <TokenIcon token={token} size={20} />
                    {token.symbol}
                  </button>
                ))}
              </div>
            )}

            <ul
              ref={attachList}
              id={listId}
              role="listbox"
              aria-label="Tokens"
              className={cn(
                "relative mt-1 max-h-72 scroll-py-1 overflow-y-auto overscroll-contain border-t pt-1",
                results.length === 0 && "hidden"
              )}
            >
              {results.map((token, index) => {
                const isSelected = tokenKey(token) === selectedKey
                const worth =
                  token.balance && token.usdPrice !== undefined ? Number(token.balance) * token.usdPrice : undefined
                return (
                  // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- keys go through the search input (aria-activedescendant)
                  <li
                    key={tokenKey(token)}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    data-active={index === activeIndex}
                    onPointerMove={() => index !== activeIndex && setActiveIndex(index)}
                    onClick={(event) => select(token, { instant: event.detail === 0 })}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 data-[active=true]:bg-accent"
                  >
                    <TokenIcon token={token} size={34} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-semibold">
                        <span className="truncate">{token.symbol}</span>
                        {isSelected && (
                          <>
                            <CheckIcon className="size-3.5 shrink-0 text-positive" />
                            <span className="sr-only">(selected)</span>
                          </>
                        )}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{token.name}</div>
                    </div>
                    {token.balance && (
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-sm">
                          {formatAmount(token.balance, { maximumFractionDigits: 4, compact: true })}
                        </div>
                        {worth !== undefined && (
                          <div className="text-xs text-muted-foreground">{formatFiat(worth)}</div>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            {results.length === 0 && (
              <p className="mt-1 border-t px-3 py-8 text-center text-sm [overflow-wrap:anywhere] text-muted-foreground">
                {query.trim() ? `No tokens match “${describeQuery(query.trim())}”` : "No tokens to show"}
              </p>
            )}
            {/* What a search found, for screen readers: the list itself isn't announced as it changes. */}
            <span className="sr-only" aria-live="polite">
              {query.trim()
                ? matches.length > 0
                  ? `${matches.length.toLocaleString("en-US")} ${matches.length === 1 ? "token" : "tokens"}`
                  : "No tokens match"
                : ""}
            </span>
            {matches.length > results.length && (
              <p className="px-3 pt-2 pb-1 text-center text-xs text-muted-foreground">
                Showing {results.length} of {matches.length.toLocaleString("en-US")}. Search to find the rest.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const MAX_ROWS = 100

/** A pasted address reads better shortened: "0x1f98…F984". */
function describeQuery(query: string) {
  return /^0x[0-9a-f]{40}$/i.test(query) ? shortenAddress(query) : query
}

/** Matches symbol, name or address, held tokens first (by value), then symbol matches first. */
function filterTokens(tokens: TokenOption[], query: string) {
  const search = query.trim().toLowerCase()
  const worth = (token: TokenOption) =>
    token.balance && Number(token.balance) > 0 ? Number(token.balance) * (token.usdPrice ?? 0) || Number.EPSILON : 0

  return tokens
    .filter(
      (token) =>
        search === "" ||
        token.symbol.toLowerCase().includes(search) ||
        token.name.toLowerCase().includes(search) ||
        (search.startsWith("0x") && token.address?.toLowerCase().startsWith(search))
    )
    .map((token, order) => ({ token, order }))
    .sort((a, b) => {
      if (search) {
        const aStarts = a.token.symbol.toLowerCase().startsWith(search) ? 0 : 1
        const bStarts = b.token.symbol.toLowerCase().startsWith(search) ? 0 : 1
        if (aStarts !== bStarts) return aStarts - bStarts
      }
      return worth(b.token) - worth(a.token) || a.order - b.order
    })
    .map(({ token }) => token)
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}
