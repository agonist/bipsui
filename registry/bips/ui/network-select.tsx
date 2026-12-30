"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { SPIN_DURATION, placePopover, popoverMotion, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { TokenIcon } from "@/registry/bips/ui/token-icon"

export interface Network {
  /** Chain id: 1 for Ethereum, 8453 for Base. */
  id: number
  /** Name shown in the list, such as "Base". */
  name: string
  /** URL of the network's logo. Without one, a coloured disc with the first letter stands in. */
  logo?: string
  /** Colour of the fallback disc. */
  color?: string
  /** Listed apart, under "Testnets". */
  testnet?: boolean
}

export interface NetworkSelectProps extends Omit<
  React.ComponentProps<"button">,
  "value" | "type" | "children" | "onClick" | "onKeyDown"
> {
  /** The networks the app supports. */
  networks: Network[]
  /** Chain id the wallet is on. One that is not in `networks` shows "Wrong network". */
  value?: number | null
  /**
   * Called with the network the person picks. Return the wallet's switch request: the
   * row waits on it until it settles or `value` gets there, and a rejection shows under the list.
   * Picking another network meanwhile replaces it.
   */
  onValueChange?: (network: Network) => void | Promise<unknown>
  /** Only the icon in the trigger, for a tight header. The name stays in its label. */
  compact?: boolean
  /** Which edge of the trigger the list lines up with. Default "start". */
  align?: "start" | "end"
}

/**
 * Shows the network the wallet is on and switches it. A network the app doesn't support
 * reads "Wrong network", and a switch waits on the wallet before the list closes. The other
 * props of a button, such as `id`, go to the trigger.
 */
export function NetworkSelect({
  networks,
  value,
  onValueChange,
  compact = false,
  align = "start",
  className,
  ref,
  ...props
}: NetworkSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [openInstant, setOpenInstant] = React.useState(false)
  const [closeInstant, setCloseInstant] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [pending, setPending] = React.useState<number | null>(null)
  // The network the wallet stayed on when it refused a switch. The message lasts until the
  // network changes or the next try, so closing the list doesn't hide it.
  const [failedOn, setFailedOn] = React.useState<number | null | undefined>(undefined)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  React.useImperativeHandle(ref, () => triggerRef.current as HTMLButtonElement)
  // The latest switch asked for. An older one that settles afterwards has nothing left to say.
  const requestRef = React.useRef(0)
  const askedFor = React.useRef<number | null>(null)
  const reduceMotion = usePrefersReducedMotion()
  const id = React.useId().replace(/[^\w-]/g, "")
  const listId = `network-${id}-list`
  const optionId = (index: number) => `network-${id}-option-${index}`
  // When the list opens, focus moves into it (so arrow keys and letters work right away) and
  // it scrolls to the current network, which may be far down a long list.
  const focusList = React.useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    node.focus({ preventScroll: true })
    const active = node.querySelector<HTMLElement>('[data-active="true"]')
    if (active) node.scrollTop = active.offsetTop - (node.clientHeight - active.offsetHeight) / 2
  }, [])

  // Mainnets first, then testnets, each in the order given.
  const ordered = React.useMemo(
    () => [...networks.filter((network) => !network.testnet), ...networks.filter((network) => network.testnet)],
    [networks]
  )
  const mainnets = ordered.filter((network) => !network.testnet)
  const testnets = ordered.filter((network) => network.testnet)
  const current = value == null ? undefined : networks.find((network) => network.id === value)
  const wrong = value != null && current === undefined
  const label = wrong ? "Wrong network" : current ? `Network: ${current.name}` : "Network"
  const failed = failedOn !== undefined && failedOn === (value ?? null)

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
    const selected = ordered.findIndex((network) => network.id === value)
    setActiveIndex(Math.max(selected, 0))
    setOpenInstant(fromKeyboard)
    setOpen(true)
  }

  function close({ restoreFocus, instant }: { restoreFocus: boolean; instant: boolean }) {
    setCloseInstant(instant)
    setOpen(false)
    // Only when focus is still here: a switch that ends later must not pull focus back from elsewhere.
    if (restoreFocus && rootRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
  }

  // Some wallets switch without ever answering the request: being on the network is the answer.
  if (pending !== null && pending === value) {
    setPending(null)
    setCloseInstant(false)
    setOpen(false)
  }
  React.useEffect(() => {
    if (value == null || askedFor.current !== value) return
    askedFor.current = null
    requestRef.current++
    if (rootRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
  }, [value])

  async function pick(network: Network, { instant }: { instant: boolean }) {
    if (network.id === pending) return
    const own = ++requestRef.current
    setPending(null)
    if (network.id === value) {
      close({ restoreFocus: true, instant })
      return
    }
    setFailedOn(undefined)
    const request = onValueChange?.(network)
    if (!isThenable(request)) {
      close({ restoreFocus: true, instant })
      return
    }
    askedFor.current = network.id
    setPending(network.id)
    try {
      await request
      if (requestRef.current === own) close({ restoreFocus: true, instant })
    } catch {
      if (requestRef.current === own) setFailedOn(value ?? null)
    }
    if (requestRef.current === own) {
      askedFor.current = null
      setPending(null)
    }
  }

  function moveActive(next: number) {
    if (ordered.length === 0) return
    const index = (next + ordered.length) % ordered.length
    setActiveIndex(index)
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" })
  }

  function onListKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault()
        moveActive(activeIndex + 1)
        return
      case "ArrowUp":
        event.preventDefault()
        moveActive(activeIndex - 1)
        return
      case "Home":
        event.preventDefault()
        moveActive(0)
        return
      case "End":
        event.preventDefault()
        moveActive(ordered.length - 1)
        return
      case "Enter":
      case " ":
        event.preventDefault()
        if (ordered[activeIndex]) void pick(ordered[activeIndex], { instant: true })
        return
      case "Escape":
        event.preventDefault()
        close({ restoreFocus: true, instant: true })
        return
      case "Tab":
        close({ restoreFocus: false, instant: true })
        return
    }
    // A letter jumps to the next network that starts with it.
    if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const letter = event.key.toLowerCase()
      for (let step = 1; step <= ordered.length; step++) {
        const index = (activeIndex + step) % ordered.length
        if (ordered[index].name.toLowerCase().startsWith(letter)) {
          moveActive(index)
          return
        }
      }
    }
  }

  const popover = popoverMotion({ reduceMotion, openInstant, closeInstant })

  function option(network: Network) {
    const index = ordered.indexOf(network)
    const isCurrent = network.id === value
    return (
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- focus stays on the listbox, which points at the active option (aria-activedescendant)
      <div
        key={network.id}
        id={optionId(index)}
        role="option"
        aria-selected={isCurrent}
        data-active={index === activeIndex}
        onPointerMove={() => index !== activeIndex && setActiveIndex(index)}
        onClick={(event) => void pick(network, { instant: event.detail === 0 })}
        className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm data-[active=true]:bg-accent"
      >
        <TokenIcon token={{ symbol: network.name, logo: network.logo, color: network.color }} size={28} />
        <span title={network.name} className="min-w-0 flex-1 truncate font-medium">
          {network.name}
        </span>
        {pending === network.id ? (
          <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <Spinner />
            Confirm in wallet
          </span>
        ) : (
          isCurrent && <CheckIcon className="size-4 shrink-0 text-positive" />
        )}
      </div>
    )
  }

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        aria-label={label}
        title={compact ? label : undefined}
        {...props}
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={(event) =>
          open ? close({ restoreFocus: false, instant: event.detail === 0 }) : openList(event.detail === 0)
        }
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault()
            openList(true)
          }
        }}
        className={cn(
          "inline-flex h-10 max-w-full shrink-0 cursor-pointer touch-manipulation items-center gap-2 rounded-4xl border pe-2.5 text-sm font-semibold whitespace-nowrap shadow-xs select-none",
          "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          wrong
            ? "border-negative/25 bg-negative/10 ps-3 text-negative hover:bg-negative/15"
            : cn("bg-card text-card-foreground hover:bg-accent", current ? "ps-1.5" : "ps-4"),
          className
        )}
      >
        {wrong ? (
          <>
            <WarningIcon />
            {!compact && <span>Wrong network</span>}
          </>
        ) : current ? (
          <>
            <TokenIcon token={{ symbol: current.name, logo: current.logo, color: current.color }} size={26} />
            {!compact && <span className="min-w-0 truncate">{current.name}</span>}
          </>
        ) : (
          <span>Network</span>
        )}
        {pending !== null ? (
          <Spinner />
        ) : (
          <ChevronIcon
            className={cn(
              "size-4 shrink-0 opacity-60 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
              // Turns at once when the keyboard opened or closed the list, as the list itself does.
              (open ? openInstant : closeInstant) && "transition-none",
              open && "rotate-180"
            )}
          />
        )}
      </button>

      <AnimatePresence custom={popover.custom}>
        {open && (
          <motion.div
            {...popover.props}
            ref={placePopover}
            // A click on the padding or a note would move focus to the page, where the keys do nothing.
            onMouseDown={(event) => event.preventDefault()}
            className={cn(
              "absolute top-full z-50 mt-2 w-[min(17rem,calc(100vw-2rem))] rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-xl shadow-black/5",
              align === "end" ? "end-0" : "start-0"
            )}
          >
            {wrong && (
              <p
                id={`network-${id}-wrong`}
                className="mb-1 flex items-start gap-2 rounded-xl bg-negative/10 px-3 py-2 text-[0.8125rem] leading-5 text-negative"
              >
                <WarningIcon className="mt-[3px]" />
                <span>Your wallet is on a network this app doesn't support (chain {value}). Pick one to switch.</span>
              </p>
            )}
            <div
              ref={focusList}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-label="Networks"
              aria-describedby={wrong ? `network-${id}-wrong` : undefined}
              aria-activedescendant={ordered[activeIndex] ? optionId(activeIndex) : undefined}
              onKeyDown={onListKeyDown}
              className="relative max-h-96 scroll-py-1 overflow-y-auto overscroll-contain outline-none"
            >
              {ordered.length === 0 && (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">No networks to show</p>
              )}
              {mainnets.map(option)}
              {testnets.length > 0 && (
                <div role="group" aria-labelledby={`network-${id}-testnets`}>
                  <div
                    id={`network-${id}-testnets`}
                    className={cn(
                      "px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground",
                      mainnets.length > 0 && "mt-1 border-t pt-2.5"
                    )}
                  >
                    Testnets
                  </div>
                  {testnets.map(option)}
                </div>
              )}
            </div>
            {failed && (
              <p role="alert" className="px-2.5 pt-2 pb-1 text-[0.8125rem] leading-5 text-negative">
                The wallet didn't switch networks. Try again.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {/* Screen readers hear where to look while the wallet waits, and a refusal after the list
          closed (an open list announces it itself). */}
      <span className="sr-only" aria-live="polite">
        {pending !== null
          ? "Confirm the network switch in your wallet"
          : failed && !open
            ? "The wallet didn't switch networks."
            : ""}
      </span>
    </div>
  )
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof (value as PromiseLike<unknown> | undefined)?.then === "function"
}

function Spinner() {
  const reduceMotion = usePrefersReducedMotion()
  return (
    <svg
      className={cn("size-4 shrink-0", reduceMotion ? "animate-pulse" : "animate-spin")}
      style={reduceMotion ? undefined : { animationDuration: SPIN_DURATION }}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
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

function WarningIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn("size-4 shrink-0", className)}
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
