"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { placePopover, popoverMotion, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { currencyName, currencySymbol, formatMoney } from "@/registry/bips/lib/payment-format"

export interface CurrencyOption {
  /** ISO 4217 code: "EUR". */
  code: string
  /** Its name. Default: the name in the field's locale. */
  name?: string
  /** What the person holds in it, as a decimal string. Shown on the right of its row. */
  balance?: string
  /** Address of a square or round image, such as a flag. Without one, the currency's symbol stands in. */
  icon?: string
}

export interface CurrencySelectProps extends Omit<
  React.ComponentProps<"button">,
  "value" | "type" | "children" | "onClick"
> {
  /** The currencies to pick from, as codes or with a balance and an icon. */
  currencies: (string | CurrencyOption)[]
  /** The selected currency's code. */
  value?: string | null
  /** Called with the picked code, and whether the keyboard picked it, so what it changes can happen at once. */
  onValueChange?: (code: string, details: { keyboard: boolean }) => void
  /** Codes listed first, under their own heading, such as the ones the person used last. */
  recent?: string[]
  /** Which edge of the trigger the list lines up with. Default "start". */
  align?: "start" | "end"
  /** BCP 47 locale for names and balances. Default "en-US". */
  locale?: string
  /** Trigger text when nothing is selected. Default "Currency". */
  placeholder?: string
  /** Name of the control for screen readers. Default "Currency". */
  "aria-label"?: string
}

/** Below this many currencies the list is all on screen, and a search box only adds a step. */
const SEARCH_FROM = 8

/**
 * A currency picker: a pill that opens a list to search by code, name, symbol or country. The other
 * props of a button, such as `id`, go to the pill.
 */
export function CurrencySelect({
  currencies,
  value,
  onValueChange,
  recent = [],
  align = "start",
  locale = "en-US",
  placeholder = "Currency",
  "aria-label": label = "Currency",
  className,
  ref,
  ...props
}: CurrencySelectProps) {
  const [open, setOpen] = React.useState(false)
  const [openInstant, setOpenInstant] = React.useState(false)
  const [closeInstant, setCloseInstant] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [activeIndex, setActiveIndex] = React.useState(0)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  React.useImperativeHandle(ref, () => triggerRef.current as HTMLButtonElement)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement | null>(null)
  const typed = React.useRef({ text: "", at: 0 })
  const reduceMotion = usePrefersReducedMotion()
  const id = React.useId()
  const listId = `${id}-list`
  const optionId = (index: number) => `${id}-option-${index}`

  const options = currencies.map((entry) => toOption(entry, locale))
  const selected = options.find((option) => option.code === value)
  const searchable = options.length >= SEARCH_FROM
  const { groups, results } = arrange(options, recent, query, locale)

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
    setQuery("")
    const all = arrange(options, recent, "", locale).results
    setActiveIndex(
      Math.max(
        0,
        all.findIndex((option) => option.code === value)
      )
    )
    setOpenInstant(fromKeyboard)
    setOpen(true)
  }

  function close({ restoreFocus, instant }: { restoreFocus: boolean; instant: boolean }) {
    setCloseInstant(instant)
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  function select(option: CurrencyOption, { instant }: { instant: boolean }) {
    if (option.code !== value) onValueChange?.(option.code, { keyboard: instant })
    close({ restoreFocus: true, instant })
  }

  function moveActive(next: number) {
    if (results.length === 0) return
    const index = (next + results.length) % results.length
    setActiveIndex(index)
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" })
  }

  function onKeyDown(event: React.KeyboardEvent) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault()
        moveActive(activeIndex + 1)
        break
      case "ArrowUp":
        event.preventDefault()
        moveActive(activeIndex - 1)
        break
      case "Home":
      case "End":
        // In the search box these move the caret, as they should.
        if (searchable) return
        event.preventDefault()
        moveActive(event.key === "Home" ? 0 : results.length - 1)
        break
      case "Enter":
        event.preventDefault()
        if (results[activeIndex]) select(results[activeIndex], { instant: true })
        break
      case " ":
        if (searchable) return
        event.preventDefault()
        if (results[activeIndex]) select(results[activeIndex], { instant: true })
        break
      case "Escape":
        event.preventDefault()
        event.stopPropagation()
        close({ restoreFocus: true, instant: true })
        break
      case "Tab":
        close({ restoreFocus: false, instant: true })
        break
      default:
        if (!searchable) typeAhead(event)
    }
  }

  /** Without a search box, letters jump to the currency they start, as in a native select. */
  function typeAhead(event: React.KeyboardEvent) {
    if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return
    const fresh = event.timeStamp - typed.current.at > 600
    typed.current = { text: (fresh ? "" : typed.current.text) + event.key.toLowerCase(), at: event.timeStamp }
    const { text } = typed.current
    const index = results.findIndex(
      (option) => option.code.toLowerCase().startsWith(text) || option.name.toLowerCase().startsWith(text)
    )
    if (index !== -1) moveActive(index)
  }

  const popover = popoverMotion({ reduceMotion, openInstant, closeInstant })

  // On open, the list scrolls to the selected currency, and takes the keys when there is no search box.
  const attachList = React.useCallback((node: HTMLDivElement | null) => {
    listRef.current = node
    if (!node) return
    const active = node.querySelector<HTMLElement>('[data-active="true"]')
    if (active) node.scrollTop = active.offsetTop - (node.clientHeight - active.offsetHeight) / 2
    if (node.tabIndex === 0) node.focus({ preventScroll: true })
  }, [])

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        {...props}
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={selected ? `${label}: ${selected.name}` : label}
        onClick={(event) =>
          open ? close({ restoreFocus: false, instant: event.detail === 0 }) : openList(event.detail === 0)
        }
        className={cn(
          "inline-flex h-10 shrink-0 cursor-pointer touch-manipulation items-center gap-[8px] rounded-4xl border bg-card ps-[6px] pe-[12px] text-base font-semibold whitespace-nowrap text-card-foreground shadow-xs select-none",
          "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          !selected && "ps-4",
          className
        )}
      >
        {selected ? (
          <>
            <CurrencyIcon currency={selected.code} src={selected.icon} size={28} />
            {selected.code}
          </>
        ) : (
          placeholder
        )}
        <svg
          className={cn(
            "size-[16px] opacity-60 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
            (open ? openInstant : closeInstant) && "transition-none",
            open && "rotate-180"
          )}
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
      </button>

      <AnimatePresence custom={popover.custom}>
        {open && (
          <motion.div
            role="dialog"
            aria-label={label}
            {...popover.props}
            ref={placePopover}
            // A click on the padding or a heading would move focus to the page, where the keys do nothing.
            onMouseDown={(event) => {
              if (event.target !== inputRef.current) event.preventDefault()
            }}
            className={cn(
              "absolute top-full z-50 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-xl shadow-black/5",
              align === "end" ? "end-0" : "start-0"
            )}
          >
            {searchable && (
              <div className="relative mb-1">
                <svg
                  className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  ref={inputRef}
                  autoFocus
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={results[activeIndex] ? optionId(activeIndex) : undefined}
                  aria-label="Search currencies"
                  placeholder="Search currency or country"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setActiveIndex(0)
                    if (listRef.current) listRef.current.scrollTop = 0
                  }}
                  onKeyDown={onKeyDown}
                  // 16px on touch screens: iOS zooms the page into a smaller field when it takes focus.
                  className="h-10 w-full rounded-xl bg-muted ps-9 pe-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 pointer-fine:text-sm"
                />
              </div>
            )}

            <div
              ref={attachList}
              id={listId}
              role="listbox"
              aria-label="Currencies"
              tabIndex={searchable ? undefined : 0}
              aria-activedescendant={!searchable && results[activeIndex] ? optionId(activeIndex) : undefined}
              onKeyDown={searchable ? undefined : onKeyDown}
              className={cn(
                "relative max-h-72 scroll-py-1 overflow-y-auto overscroll-contain outline-none",
                results.length === 0 && "hidden"
              )}
            >
              {groups.map((group) => (
                <div key={group.title ?? "all"} role="group" aria-label={group.title ?? "All currencies"}>
                  {group.title && (
                    <div className="px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground">{group.title}</div>
                  )}
                  {group.options.map((option) => {
                    const index = results.indexOf(option)
                    return (
                      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- keys go through the search input or the list (aria-activedescendant)
                      <div
                        key={option.code}
                        id={optionId(index)}
                        role="option"
                        aria-selected={option.code === value}
                        tabIndex={-1}
                        data-active={index === activeIndex}
                        onPointerMove={() => index !== activeIndex && setActiveIndex(index)}
                        onClick={(event) => select(option, { instant: event.detail === 0 })}
                        className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 data-[active=true]:bg-accent"
                      >
                        <CurrencyIcon currency={option.code} src={option.icon} size={32} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-sm font-semibold">
                            {option.code}
                            {option.code === value && (
                              <svg
                                className="size-3.5 shrink-0 text-positive"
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
                            )}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">{option.name}</span>
                        </span>
                        {option.balance !== undefined && (
                          <span className="shrink-0 text-sm tabular-nums">
                            {formatMoney(option.balance, option.code, { locale })}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
            {results.length === 0 && (
              <p className="px-3 py-8 text-center text-sm [overflow-wrap:anywhere] text-muted-foreground">
                No currency matches “{query.trim()}”
              </p>
            )}
            <span className="sr-only" aria-live="polite">
              {query.trim() === ""
                ? ""
                : results.length === 0
                  ? "No currency matches"
                  : `${results.length} ${results.length === 1 ? "currency" : "currencies"}`}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export interface CurrencyIconProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** ISO 4217 code. */
  currency: string
  /** Address of an image, such as a flag. If it fails to load, the symbol takes its place. */
  src?: string
  /** Diameter in pixels. Default 32. */
  size?: number
}

/** A currency's symbol on a quiet disc, or its flag when you have one. */
export function CurrencyIcon({ currency, src, size = 32, className, style, ...props }: CurrencyIconProps) {
  const [failed, setFailed] = React.useState<string | undefined>(undefined)
  const { symbol } = currencySymbol(currency)
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted font-semibold text-foreground select-none",
        className
      )}
      style={{ width: size, height: size, fontSize: size * SYMBOL_SCALE[Math.min(symbol.length, 4) - 1], ...style }}
      {...props}
    >
      {src && failed !== src ? (
        <>
          <img
            src={src}
            alt=""
            width={size}
            height={size}
            onError={() => setFailed(src)}
            className="size-full object-cover"
          />
          {/* A hairline, so a white flag doesn't melt into a white card. */}
          <span className="absolute inset-0 rounded-full ring-1 ring-foreground/10 ring-inset" />
        </>
      ) : (
        symbol
      )}
    </span>
  )
}

// "€" fills half the disc; "CHF" has to share it between three letters.
const SYMBOL_SCALE = [0.5, 0.4, 0.31, 0.25]

type Option = CurrencyOption & { name: string }

function toOption(entry: string | CurrencyOption, locale: string): Option {
  const option = typeof entry === "string" ? { code: entry } : entry
  return { ...option, name: option.name ?? currencyName(option.code, locale) }
}

/** Matches by code, name, symbol or a country that uses it. Without a search, recent ones come first. */
function arrange(options: Option[], recent: string[], query: string, locale: string) {
  const search = fold(query.trim())
  if (search === "") {
    const first = recent
      .map((code) => options.find((option) => option.code === code))
      .filter((option): option is Option => option !== undefined)
    const rest = options.filter((option) => !first.includes(option))
    const groups = [
      ...(first.length > 0 ? [{ title: "Recent", options: first }] : []),
      { title: first.length > 0 ? "All currencies" : undefined, options: rest },
    ].filter((group) => group.options.length > 0)
    return { groups, results: groups.flatMap((group) => group.options) }
  }
  const rank = (option: Option) => {
    if (fold(option.code).startsWith(search)) return 0
    if (fold(option.name).startsWith(search)) return 1
    if (fold(option.name).includes(search) || fold(currencySymbol(option.code, locale).symbol) === search) return 2
    if (countriesOf(option.code, locale).some((country) => fold(country).startsWith(search))) return 3
    return 4
  }
  const results = options
    .map((option, order) => ({ option, order, rank: rank(option) }))
    .filter((match) => match.rank < 4)
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((match) => match.option)
  return { groups: [{ title: undefined, options: results }], results }
}

/** Lowercase, without accents: "real" finds "Réal", "zloty" finds "złoty". */
function fold(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ł/gi, "l")
    .toLowerCase()
}

// People look for "Germany" or "Croatia", not only "euro". A currency code starts with its country's,
// so only the ones several countries share need a list.
const SHARED: Record<string, string> = {
  EUR: "AD AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA XK",
  USD: "US EC SV PA PR ZW",
  CHF: "CH LI",
  AUD: "AU KI NR TV",
  NZD: "NZ CK NU",
  DKK: "DK FO GL",
  NOK: "NO SJ",
  XOF: "BF BJ CI GW ML NE SN TG",
  XAF: "CF CG CM GA GQ TD",
  XCD: "AG DM GD KN LC VC",
}

const regionNames = new Map<string, Intl.DisplayNames>()

function countriesOf(currency: string, locale: string) {
  let names = regionNames.get(locale)
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "region" })
    regionNames.set(locale, names)
  }
  const codes = SHARED[currency]?.split(" ") ?? [currency.slice(0, 2)]
  return codes.map((code) => names.of(code) ?? code)
}
