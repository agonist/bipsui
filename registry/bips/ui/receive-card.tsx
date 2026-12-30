"use client"

import * as React from "react"
import { AnimatePresence, motion, useIsPresent, type Variants } from "motion/react"
import { encode, type QrCodeGenerateResult } from "uqr"

import { cn } from "@/lib/utils"
import { iconSwap, usePrefersReducedMotion, type IconSwap } from "@/registry/bips/lib/motion-presets"
import { TokenIcon, type Token } from "@/registry/bips/ui/token-icon"

/** The network an address is for. A `Network` from Network Select fits as it is. */
export interface ReceiveNetwork {
  /** Name shown in the warning, such as "Base". */
  name: string
  /** URL of the network's logo. Without one, a coloured disc with the first letter stands in. */
  logo?: string
  /** Colour of the fallback disc. */
  color?: string
}

/** What an address needs beside it to reach one person: a memo, a destination tag, a payment ID. */
export interface ReceiveMemo {
  /** What the network calls it. Default "Memo". */
  label?: string
  /** The memo itself, copied exactly as given. */
  value: string
}

export interface ReceiveCardProps extends Omit<React.ComponentProps<"div">, "children" | "onCopy"> {
  /** The full address. It is shown in full, copied and shared. Empty while it loads: the card shows a placeholder. */
  address: string
  /**
   * What the QR code holds. Default the address, also when empty. Pass a payment URI here,
   * such as an EIP-681 `ethereum:` link with an amount, to ask for a set sum. A QR code holds
   * about 1,270 bytes with a logo and 2,330 without; past that, a note stands in for the code.
   */
  value?: string
  /** The network the address is for. The card then says to send only on it. */
  network?: ReceiveNetwork
  /**
   * A memo or tag that has to go with the transfer, as on XRP, Stellar or Cosmos when many people
   * share an address. It gets its own Copy button, goes along with a share, and says it is needed.
   */
  memo?: ReceiveMemo
  /** Logo in the middle of the QR code. Without one, the network's logo is used. */
  token?: Pick<Token, "symbol" | "logo" | "color">
  /** A readable name such as an ENS name, shown above the address. */
  name?: string
  /** Called after the address is copied. */
  onCopy?: (address: string) => void
}

type CopyStatus = "idle" | "copied" | "failed"

// Characters per group in the address.
const GROUP = 4

// Light modules left around the code inside the white plate. The standard asks for four;
// two is enough for phone scanners and keeps the code large on a small card.
const QUIET_ZONE = 2
// Radius of a module's rounded corner. Half a module turns a lone module into a dot.
const CORNER = 0.5
// The logo's width as a share of the code's, and the clear ring between it and the modules.
// High error correction gets back up to 30% of the code; this clears about 7% of it.
const LOGO_SHARE = 0.22
const LOGO_GAP = 0.75

/**
 * The receive side of a wallet: a QR code of the address, the address in full to check by
 * eye, copy and share. With a network, it says to send only on that network.
 */
export function ReceiveCard({
  address,
  value,
  network,
  memo,
  token,
  name,
  onCopy,
  className,
  ...props
}: ReceiveCardProps) {
  const { status, instant, answers, copy } = useCopy(address, onCopy)
  const reduceMotion = usePrefersReducedMotion()
  const canShare = useCanShare()
  const swap = iconSwap(reduceMotion)
  const variants: Variants = {
    exit: (skip: boolean) => (skip ? { opacity: 0, transition: { duration: 0 } } : swap.exit),
  }

  const loading = address === ""
  const logo = token ?? (network ? { symbol: network.name, logo: network.logo, color: network.color } : undefined)
  const withLogo = logo !== undefined
  const content = value || address
  const request = content !== address
  const qr = React.useMemo(() => (loading ? null : drawQr(content, withLogo)), [loading, content, withLogo])
  const groups = React.useMemo(() => groupAddress(address), [address])

  async function share(fromKeyboard: boolean) {
    try {
      // Without the memo, whoever gets the address could send where no one can credit it.
      const text = memo ? `${address}\n${memo.label ?? "Memo"}: ${memo.value}` : address
      await navigator.share({ title: name, text })
    } catch (error) {
      // A frame without the web-share permission refuses every share: copy instead, so the button
      // still does something. Closing the share sheet rejects too, and needs no answer.
      if (errorName(error) === "NotAllowedError") await copy(fromKeyboard)
    }
  }

  return (
    <div
      {...props}
      aria-busy={loading || props["aria-busy"]}
      className={cn(
        "relative w-full max-w-[20rem] rounded-4xl border bg-card p-2 text-card-foreground shadow-sm",
        className
      )}
    >
      <div className="rounded-2xl bg-muted/60 p-5">
        {loading ? (
          <div className="aspect-square rounded-2xl bg-foreground/[0.05] motion-safe:animate-pulse">
            <span className="sr-only">Loading address</span>
          </div>
        ) : qr ? (
          // Dark on white in both themes: scanners need the contrast, and some read only dark on light.
          <div className="relative overflow-hidden rounded-2xl bg-white text-black/90 shadow-xs ring-1 ring-black/5 select-none">
            <svg
              role="img"
              aria-label={request ? "QR code of this payment request" : "QR code of this address"}
              viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${qr.size + QUIET_ZONE * 2} ${qr.size + QUIET_ZONE * 2}`}
              className="block h-auto w-full"
              fill="currentColor"
            >
              <path d={qr.path} />
              {qr.finders.map(([x, y]) => (
                <React.Fragment key={`${x}-${y}`}>
                  <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={2} fill="none" stroke="currentColor" />
                  <rect x={x + 2} y={y + 2} width={3} height={3} rx={1} />
                </React.Fragment>
              ))}
            </svg>
            {logo && (
              <span
                aria-hidden
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ width: `${qr.logoPercent}%`, height: `${qr.logoPercent}%` }}
              >
                {/* The size only sets the fallback letter; the logo grows with the code. */}
                <TokenIcon token={logo} size={48} style={{ width: "100%", height: "100%" }} />
              </span>
            )}
          </div>
        ) : (
          // Square like a code, so the card keeps its shape.
          <p className="flex aspect-square items-center justify-center rounded-2xl border border-dashed p-6 text-center text-[0.8125rem] leading-5 text-pretty text-muted-foreground">
            {request
              ? "This request is too long for a QR code. Copy the address instead."
              : "This address is too long for a QR code. Copy it instead."}
          </p>
        )}
      </div>

      <div className="@container px-3 pt-4 text-center">
        {name && <p className="mb-1 text-base font-semibold [overflow-wrap:anywhere]">{name}</p>}
        {/* Shrinks a little on a narrow card, so a hex address still breaks into two lines of five groups. */}
        <p
          dir="ltr"
          className="font-mono text-[length:clamp(13px,6.6cqi,0.9375rem)] leading-6 text-balance text-muted-foreground tabular-nums"
        >
          {/* Read out group by group; the drawn groups below would run together. Left out of
              selections, so dragging across the card copies the address once, without spaces. */}
          <span className="sr-only select-none">{groups.map((group) => group.prefix + group.text).join(" ")}</span>
          {loading && (
            // Two lines, as a hex address takes, so nothing moves when it arrives.
            <span aria-hidden className="flex flex-col items-center">
              {["w-48", "w-44"].map((width) => (
                <span key={width} className="flex h-6 items-center">
                  <span className={cn("h-3.5 rounded-md bg-foreground/[0.07] motion-safe:animate-pulse", width)} />
                </span>
              ))}
            </span>
          )}
          {/* One click selects the whole address, without the spaces between groups. */}
          <span aria-hidden className="select-all">
            {groups.map((group, index) => (
              <span key={index} className="inline-block px-[0.25ch]">
                {group.prefix}
                {group.strong ? <b className="font-semibold text-foreground">{group.text}</b> : group.text}
              </span>
            ))}
          </span>
        </p>
      </div>

      {memo && !loading && <MemoRow memo={memo} reduceMotion={reduceMotion} />}

      {network && (
        <p
          className={cn(
            "mx-1 flex items-start gap-2.5 rounded-2xl bg-muted/60 px-3.5 py-3 text-[0.8125rem] leading-5 text-muted-foreground",
            memo && !loading ? "mt-2" : "mt-4"
          )}
        >
          <TokenIcon
            token={{ symbol: network.name, logo: network.logo, color: network.color }}
            size={20}
            className="shrink-0"
          />
          <span className="min-w-0 text-pretty [overflow-wrap:anywhere]">
            Only send assets on <span className="font-medium text-foreground">{network.name}</span> to this address
          </span>
        </p>
      )}

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          // Never `disabled`: the card can load while the button has the focus.
          aria-disabled={loading || undefined}
          onClick={(event) => {
            if (!loading) void copy(event.detail === 0)
          }}
          className={cn(
            "grid h-12 min-w-0 flex-1 cursor-pointer touch-manipulation place-items-center overflow-hidden rounded-2xl px-4 text-[0.9375rem] font-semibold select-none aria-disabled:cursor-default",
            "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
            loading
              ? "pointer-events-none bg-muted text-muted-foreground"
              : status === "copied"
                ? "bg-positive/15 text-positive"
                : status === "failed"
                  ? "bg-negative/10 text-negative"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
          )}
        >
          <AnimatePresence initial={false} custom={instant}>
            <CopyLabel key={status} status={status} instant={instant} swap={swap} variants={variants} />
          </AnimatePresence>
        </button>
        {canShare && !loading && (
          <button
            type="button"
            onClick={(event) => void share(event.detail === 0)}
            aria-label="Share address"
            title="Share"
            className={cn(
              "grid size-12 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-2xl bg-muted text-foreground select-none hover:bg-muted-foreground/20",
              "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            )}
          >
            <ShareIcon />
          </button>
        )}
      </div>
      {/* Next to the button, not in it: a button's content is read as its name, not as a live region.
          A new line for each answer: the same text again would be skipped as no change. */}
      <span className="sr-only" aria-live="polite">
        {status !== "idle" && (
          <span key={answers}>{status === "copied" ? "Address copied" : "Couldn't copy the address"}</span>
        )}
      </span>
    </div>
  )
}

/** Copies `text` and gives the answer for 1.6 s. The answer goes at once when the text changes. */
function useCopy(text: string, onCopy?: (text: string) => void) {
  const [status, setStatus] = React.useState<CopyStatus>("idle")
  // A copy from the keyboard swaps the label at once; the swap back, 1.6 s later, still fades.
  const [instant, setInstant] = React.useState(false)
  // Counts answers, so a second copy within the 1.6 s puts a new line in the live region and is read again.
  const [answers, setAnswers] = React.useState(0)
  // Another address has not been copied: its card drops the answer at once, not a frame later.
  const [answerFor, setAnswerFor] = React.useState(text)
  if (answerFor !== text) {
    setAnswerFor(text)
    setStatus("idle")
    setInstant(false)
  }
  const timeout = React.useRef<number | undefined>(undefined)
  // The text on screen, or null once the card is gone. A copy that settles later checks it.
  const shown = React.useRef<string | null>(null)

  React.useEffect(() => {
    shown.current = text
    return () => {
      shown.current = null
      window.clearTimeout(timeout.current)
    }
  }, [text])

  async function copy(fromKeyboard: boolean) {
    const copied = text
    let next: CopyStatus = "copied"
    try {
      await navigator.clipboard.writeText(copied)
    } catch {
      // No clipboard on plain http or in a frame without permission: say so rather than do nothing.
      next = "failed"
    }
    // Unmounted while the clipboard answered: no one is left to tell.
    if (shown.current === null) return
    if (next === "copied") onCopy?.(copied)
    // The card shows another address by now, and the answer is not about it.
    if (shown.current !== copied) return
    setInstant(fromKeyboard)
    setStatus(next)
    setAnswers((count) => count + 1)
    window.clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => {
      setInstant(false)
      setStatus("idle")
    }, 1600)
  }

  return { status, instant, answers, copy }
}

/** The memo to send with the transfer, with its own Copy button, and why it matters. */
function MemoRow({ memo, reduceMotion }: { memo: ReceiveMemo; reduceMotion: boolean }) {
  const label = memo.label ?? "Memo"
  const { status, instant, answers, copy } = useCopy(memo.value)
  const swap = iconSwap(reduceMotion)
  const variants: Variants = {
    exit: (skip: boolean) => (skip ? { opacity: 0, transition: { duration: 0 } } : swap.exit),
  }
  return (
    <div className="mx-1 mt-4 rounded-2xl bg-muted/60 px-3.5 py-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[0.8125rem] leading-5 text-muted-foreground">{label}</div>
          <div dir="ltr" className="text-start font-mono text-[0.9375rem] leading-6 font-semibold break-all select-all">
            {memo.value}
          </div>
        </div>
        <button
          type="button"
          aria-label={`Copy ${label.toLowerCase()}`}
          title={`Copy ${label.toLowerCase()}`}
          onClick={(event) => void copy(event.detail === 0)}
          className={cn(
            // The before: box makes a 44px target of the 36px button.
            "relative -me-1.5 grid size-9 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-xl select-none before:absolute before:-inset-1",
            "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
            "hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
            status === "copied" ? "text-positive" : status === "failed" ? "text-negative" : "text-muted-foreground"
          )}
        >
          <AnimatePresence initial={false} custom={instant}>
            <motion.span
              key={status}
              className="col-start-1 row-start-1"
              initial={instant ? false : swap.initial}
              animate={swap.animate}
              exit="exit"
              variants={variants}
              transition={swap.transition}
            >
              {status === "copied" ? <CheckIcon /> : status === "failed" ? <CrossIcon /> : <CopyIcon />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
      <p className="mt-1.5 text-[0.8125rem] leading-5 text-pretty text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-foreground))]">
        Send it with the {label.toLowerCase()}, or it can&apos;t reach you.
      </p>
      <span className="sr-only" aria-live="polite">
        {status !== "idle" && (
          <span key={answers}>
            {status === "copied" ? `${label} copied` : `Couldn't copy the ${label.toLowerCase()}`}
          </span>
        )}
      </span>
    </div>
  )
}

interface CopyLabelProps {
  status: CopyStatus
  instant: boolean
  swap: IconSwap
  variants: Variants
}

/**
 * The Copy button's label, which is also its name. A label on its way out is hidden from
 * screen readers, so the name is never the old and new labels run together.
 */
function CopyLabel({ status, instant, swap, variants }: CopyLabelProps) {
  const present = useIsPresent()
  return (
    <motion.span
      aria-hidden={present ? undefined : true}
      initial={instant ? false : swap.initial}
      animate={swap.animate}
      exit="exit"
      variants={variants}
      transition={swap.transition}
      className="col-start-1 row-start-1 flex items-center gap-2 whitespace-nowrap"
    >
      {status === "copied" ? <CheckIcon /> : status === "failed" ? <CrossIcon /> : <CopyIcon />}
      {status === "copied" ? "Copied" : status === "failed" ? "Couldn't copy" : "Copy address"}
    </motion.span>
  )
}

/** The `name` of a rejection, such as "AbortError", when it has one. */
function errorName(error: unknown) {
  return typeof error === "object" && error !== null && "name" in error ? error.name : undefined
}

function subscribeNever() {
  return () => {}
}

/**
 * Whether the browser has a share sheet. It reads false on the server and during hydration,
 * then the real answer, so server and client markup always match.
 */
function useCanShare() {
  return React.useSyncExternalStore(
    subscribeNever,
    () => typeof navigator.share === "function",
    () => false
  )
}

interface AddressGroup {
  /** "0x" or a bech32 prefix such as "bc1", on the first group only. The same on every address, so it stays dim. */
  prefix: string
  text: string
  /** The first and last groups: what people check. */
  strong: boolean
}

// A bech32 address (bc1…, addr1…, cosmos1…) in one case: a short prefix, then "1", then data without a 1.
const BECH32 = /^([a-z][a-z_]{0,9}1)[02-9ac-hj-np-z]{6,}$/i

/** Splits an address into groups of four from the start, after its prefix, to compare it by eye. */
function groupAddress(address: string): AddressGroup[] {
  const uniformCase = address === address.toLowerCase() || address === address.toUpperCase()
  const prefix = /^0x/i.test(address) ? address.slice(0, 2) : uniformCase ? (BECH32.exec(address)?.[1] ?? "") : ""
  const body = address.slice(prefix.length)
  const count = Math.max(Math.ceil(body.length / GROUP), prefix ? 1 : 0)
  return Array.from({ length: count }, (_, index) => ({
    prefix: index === 0 ? prefix : "",
    text: body.slice(index * GROUP, (index + 1) * GROUP),
    strong: index === 0 || index === count - 1,
  }))
}

interface DrawnQr {
  /** Modules per side, without the quiet zone. */
  size: number
  /** Every dark module but the finder patterns, as one path: one shape has no seams between modules. */
  path: string
  /** Top-left corners of the three finder patterns, drawn on their own as rounded squares. */
  finders: [number, number][]
  /** The logo's width as a share of the plate's, in percent. */
  logoPercent: number
}

/**
 * Turns a value into the shapes of its QR code. Neighbouring modules join, and a corner
 * rounds only where nothing touches it. With a logo, error correction goes up to the
 * highest level and the modules behind the logo are left out. Null when the value is more
 * than the largest code holds.
 */
function drawQr(value: string, withLogo: boolean): DrawnQr | null {
  let encoded: QrCodeGenerateResult
  try {
    encoded = encode(value, { ecc: withLogo ? "H" : "M", border: 0 })
  } catch (error) {
    // "Data too long": past about 1,270 bytes at the highest error correction, 2,330 at medium.
    if (error instanceof RangeError) return null
    throw error
  }
  const { size, data } = encoded
  const finders: [number, number][] = [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ]
  const center = size / 2
  const clearRadius = withLogo ? (size * LOGO_SHARE) / 2 + LOGO_GAP : 0

  function inFinder(x: number, y: number) {
    return finders.some(([left, top]) => x >= left && x < left + 7 && y >= top && y < top + 7)
  }

  // Under the logo: any module that comes within the clear ring, measured from its nearest point.
  function underLogo(x: number, y: number) {
    if (!withLogo) return false
    const dx = Math.max(x - center, 0, center - (x + 1))
    const dy = Math.max(y - center, 0, center - (y + 1))
    return dx * dx + dy * dy < clearRadius * clearRadius
  }

  const on = data.map((row, y) => row.map((dark, x) => dark && !inFinder(x, y) && !underLogo(x, y)))
  const isOn = (x: number, y: number) => y >= 0 && y < size && x >= 0 && x < size && on[y][x]

  // One subpath per horizontal run of modules, drawn clockwise. Only the ends of a run can round.
  const r = CORNER
  let path = ""
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isOn(x, y)) continue
      const start = x
      while (isOn(x + 1, y)) x++
      const end = x + 1
      const topLeft = !isOn(start, y - 1)
      const bottomLeft = !isOn(start, y + 1)
      const topRight = !isOn(x, y - 1)
      const bottomRight = !isOn(x, y + 1)
      path += `M${start + (topLeft ? r : 0)} ${y}H${end - (topRight ? r : 0)}`
      if (topRight) path += `a${r} ${r} 0 0 1 ${r} ${r}`
      path += `V${y + 1 - (bottomRight ? r : 0)}`
      if (bottomRight) path += `a${r} ${r} 0 0 1 ${-r} ${r}`
      path += `H${start + (bottomLeft ? r : 0)}`
      if (bottomLeft) path += `a${r} ${r} 0 0 1 ${-r} ${-r}`
      path += `V${y + (topLeft ? r : 0)}`
      if (topLeft) path += `a${r} ${r} 0 0 1 ${r} ${-r}`
      path += "Z"
    }
  }

  const logoPercent = Math.round(((size * LOGO_SHARE) / (size + QUIET_ZONE * 2)) * 1e6) / 1e4
  return { size, path, finders, logoPercent }
}

function CopyIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="9" y="9" width="12" height="12" rx="3" />
      <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

function CrossIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M7 7l10 10M17 7 7 17" />
    </svg>
  )
}

function ShareIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M8 10H7a3 3 0 0 0-3 3v5a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-5a3 3 0 0 0-3-3h-1" />
    </svg>
  )
}
