"use client"

import * as React from "react"
import { AnimatePresence, motion, type Variants } from "motion/react"

import { cn } from "@/lib/utils"
import { shortenAddress } from "@/registry/bips/lib/crypto-format"
import { iconSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface WalletAddressProps extends Omit<React.ComponentProps<"button">, "children" | "onCopy" | "type"> {
  /** The full address. This is what gets copied. */
  address: string
  /** A readable name such as an ENS name, shown instead of the shortened address. */
  name?: string
  /** Characters kept at each end of the shortened address. Default 4. */
  chars?: number
  /** Hides the generated avatar. */
  hideAvatar?: boolean
  /** Called after the address is copied. */
  onCopy?: (address: string) => void
}

/**
 * A wallet address as a pill: generated avatar, short form or name, and copy on click. An `onClick` of
 * your own runs first; call `preventDefault()` in it to do something else than copy.
 */
export function WalletAddress({
  address,
  name,
  chars = 4,
  hideAvatar = false,
  onCopy,
  onClick,
  className,
  ...props
}: WalletAddressProps) {
  const [status, setStatus] = React.useState<"idle" | "copied" | "failed">("idle")
  // A copy from the keyboard swaps the icon at once; the swap back, 1.6 s later, still fades.
  const [instant, setInstant] = React.useState(false)
  // Another account has not been copied: the check goes as soon as the address changes.
  const [statusFor, setStatusFor] = React.useState(address)
  if (statusFor !== address) {
    setStatusFor(address)
    setStatus("idle")
  }
  const timeout = React.useRef<number | undefined>(undefined)
  const reduceMotion = usePrefersReducedMotion()
  const swap = iconSwap(reduceMotion)
  const variants: Variants = {
    exit: (skip: boolean) => (skip ? { opacity: 0, transition: { duration: 0 } } : swap.exit),
  }

  React.useEffect(() => () => window.clearTimeout(timeout.current), [])

  async function copy(fromKeyboard: boolean) {
    let next: "copied" | "failed" = "copied"
    try {
      await navigator.clipboard.writeText(address)
    } catch {
      // No clipboard on plain http or in a frame without permission: say so rather than do nothing.
      next = "failed"
    }
    setInstant(fromKeyboard)
    setStatus(next)
    if (next === "copied") onCopy?.(address)
    window.clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => {
      setInstant(false)
      setStatus("idle")
    }, 1600)
  }

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          onClick?.(event)
          if (!event.defaultPrevented) void copy(event.detail === 0)
        }}
        title={name ? `${name}\n${address}` : address}
        aria-label={`Copy address ${name ?? address}`}
        className={cn(
          "group relative inline-flex h-9 max-w-full cursor-pointer touch-manipulation items-center gap-2 rounded-4xl border bg-card ps-1 pe-3 text-sm font-medium text-card-foreground shadow-xs select-none",
          "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          hideAvatar && "ps-3",
          className
        )}
        {...props}
      >
        {!hideAvatar && <AddressAvatar address={address} size={28} />}
        <span className={cn("min-w-0 truncate tabular-nums", !name && "font-mono text-[0.8125rem] tracking-tight")}>
          {name ?? shortenAddress(address, chars)}
        </span>
        <span className="relative grid size-4 shrink-0 place-items-center text-muted-foreground transition-colors group-hover:text-foreground">
          <AnimatePresence initial={false} mode="popLayout" custom={instant}>
            <motion.span
              key={status}
              initial={instant ? false : swap.initial}
              animate={swap.animate}
              exit="exit"
              variants={variants}
              transition={swap.transition}
              className={cn(
                "grid place-items-center",
                status === "copied" && "text-positive",
                status === "failed" && "text-negative"
              )}
            >
              {status === "copied" ? <CheckIcon /> : status === "failed" ? <CrossIcon /> : <CopyIcon />}
            </motion.span>
          </AnimatePresence>
        </span>
      </button>
      {/* Next to the button, not in it: a button's content is read as its name, not as a live region.
          Fixed, or it would add to the height of what scrolls around it. */}
      <span className="sr-only fixed" aria-live="polite">
        {status === "copied" ? "Address copied" : status === "failed" ? "Couldn't copy the address" : ""}
      </span>
    </>
  )
}

export interface AddressAvatarProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** The address the colours are worked out from. */
  address: string
  /** Diameter in pixels. Default 24. */
  size?: number
}

/** A gradient disc generated from an address. The same address always gets the same disc. */
export function AddressAvatar({ address, size = 24, className, style, ...props }: AddressAvatarProps) {
  const hash = hashString(address.toLowerCase())
  const hueA = hash % 360
  const hueB = (hueA + 40 + ((hash >>> 9) % 140)) % 360
  const angle = (hash >>> 17) % 360
  const spotX = 20 + ((hash >>> 5) % 60)
  const spotY = 20 + ((hash >>> 13) % 60)

  return (
    <span
      aria-hidden
      className={cn("relative inline-block shrink-0 rounded-full", className)}
      style={{
        width: size,
        height: size,
        background: [
          `radial-gradient(circle at ${spotX}% ${spotY}%, oklch(0.95 0.06 ${hueB} / 0.9), transparent 45%)`,
          `linear-gradient(${angle}deg, oklch(0.7 0.17 ${hueA}), oklch(0.58 0.19 ${hueB}))`,
        ].join(", "),
        boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.08)",
        ...style,
      }}
      {...props}
    />
  )
}

/** FNV-1a: small, fast and stable across runs. Not for anything security related. */
function hashString(text: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

function CopyIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="9" width="12" height="12" rx="3" />
      <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
    </svg>
  )
}

function CrossIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 7l10 10M17 7 7 17" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}
