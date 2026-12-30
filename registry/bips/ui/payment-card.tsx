"use client"

import * as React from "react"
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type Variants } from "motion/react"

import { cn } from "@/lib/utils"
import { EASE_OUT, FADE, FADE_OUT, iconSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import {
  cardBrandInfo,
  cardDigits,
  detectCardBrand,
  formatCardNumber,
  maskCardNumber,
  type CardBrand,
} from "@/registry/bips/lib/payment-format"
import { CardBrandIcon } from "@/registry/bips/ui/card-brand-icon"

type CopyField = "number" | "expiry" | "cvc"

export interface PaymentCardProps extends Omit<React.ComponentProps<"div">, "children" | "onCopy"> {
  /** The full card number when you have it, or just its last four digits. */
  number: string
  /** The network. Default: worked out from the number, which needs more than the last four digits. */
  brand?: CardBrand
  /** Your own logo in the corner, in place of the network's. An SVG gets the height it has room for. */
  logo?: React.ReactNode
  /** Name on the card. */
  holder?: string
  /** Expiry as printed: "12/27". */
  expiry?: string
  /** Security code, shown only while the details are revealed. */
  cvc?: string
  /** Small text at the top, such as "Virtual" or "Travel". */
  label?: string
  /** The card's colour, in any CSS colour format. Default a deep graphite. */
  color?: string
  /** Text and marks for a dark card ("light", the default) or a pale one ("dark"). */
  textTone?: "light" | "dark"
  /**
   * Shows the full number, expiry and code. Pass the full number with it: while only the
   * last four digits are known, the rest shimmer, so you can reveal first and load after.
   */
  revealed?: boolean
  /** Adds a show and hide button to the card. */
  onRevealedChange?: (revealed: boolean) => void
  /** Frosts the card over and puts its details out of reach. */
  frozen?: boolean
  /** Leans toward the pointer with a moving sheen. Mouse only, never under reduced motion. Default true. */
  tilt?: boolean
  /** Called after a detail is copied. Revealed details copy on click. */
  onCopy?: (field: CopyField, value: string) => void
}

const COPIED_LABEL: Record<CopyField, string> = {
  number: "Card number copied",
  expiry: "Expiry date copied",
  cvc: "Security code copied",
}

const INSTANT_EXIT = { opacity: 0, transition: { duration: 0 } }

// When each part of a reveal starts, in seconds: number groups, then expiry and code. The gaps
// shrink, so the details read left to right as one wave and all land within 300ms.
const REVEAL_DELAYS = [0, 0.036, 0.064, 0.084, 0.096, 0.1]

// Most a card leans toward the pointer, in degrees. Enough to catch the light, not to look broken.
const MAX_TILT = 7
const TILT_SPRING = { stiffness: 170, damping: 18, mass: 0.6 }

/**
 * A payment card, drawn at the real card's proportions: number, holder, expiry and network.
 * The details stay masked until revealed, then copy on click. A frozen card frosts over.
 */
export function PaymentCard({
  number,
  brand: brandProp,
  logo,
  holder,
  expiry,
  cvc,
  label,
  color = "oklch(0.3 0.012 260)",
  textTone = "light",
  revealed = false,
  onRevealedChange,
  frozen = false,
  tilt = true,
  onCopy,
  className,
  onPointerMove,
  onPointerLeave,
  ...props
}: PaymentCardProps) {
  const reduceMotion = usePrefersReducedMotion()
  const digits = cardDigits(number)
  // The last four digits say nothing about the network: "4242" would pass for a Visa.
  const brand = brandProp ?? (digits.length > 4 ? detectCardBrand(digits) : undefined)
  const last4 = digits.slice(-4)
  // Only a full number can be shown; with just the last four the rest shimmer until it arrives.
  const loading = revealed && digits.length <= 4
  const shown = revealed && !loading
  const groups = (shown ? formatCardNumber(digits, brand) : maskCardNumber(digits, brand)).split(" ")
  const maskedGroups = maskCardNumber(digits, brand).split(" ")

  // A reveal from the keyboard happens at once, like any keyboard action.
  const [instant, setInstant] = React.useState(false)
  const [copied, setCopied] = React.useState<{ field: CopyField; failed: boolean; instant: boolean } | null>(null)
  const copiedTimer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(copiedTimer.current), [])

  async function copy(field: CopyField, value: string, fromKeyboard: boolean) {
    let failed = false
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      failed = true
    }
    setCopied({ field, failed, instant: fromKeyboard })
    if (!failed) onCopy?.(field, value)
    window.clearTimeout(copiedTimer.current)
    copiedTimer.current = window.setTimeout(() => setCopied(null), 1600)
  }

  // Tilt: the pointer's place on the card, from -0.5 to 0.5, eased by a spring.
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const hover = useMotionValue(0)
  const springX = useSpring(pointerX, TILT_SPRING)
  const springY = useSpring(pointerY, TILT_SPRING)
  const sheen = useSpring(hover, { stiffness: 220, damping: 30 })
  const rotateY = useTransform(springX, (value) => value * MAX_TILT * 2)
  const rotateX = useTransform(springY, (value) => -value * MAX_TILT * 1.6)
  const sheenX = useTransform(springX, (value) => `${value * 70}%`)
  const sheenY = useTransform(springY, (value) => `${value * 70}%`)
  const tilting = tilt && !reduceMotion

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    onPointerMove?.(event)
    if (!tilting || event.pointerType !== "mouse") return
    const box = event.currentTarget.getBoundingClientRect()
    pointerX.set((event.clientX - box.left) / box.width - 0.5)
    pointerY.set((event.clientY - box.top) / box.height - 0.5)
    hover.set(1)
  }

  function handlePointerLeave(event: React.PointerEvent<HTMLDivElement>) {
    onPointerLeave?.(event)
    pointerX.set(0)
    pointerY.set(0)
    hover.set(0)
  }

  // Ink follows the card's own colour, which is data, not the page theme.
  const ink = textTone === "light" ? "text-white" : "text-black/85"
  const brandName = brand ? cardBrandInfo(brand).name : "Card"
  const swap = iconSwap(reduceMotion)

  return (
    <div
      role="group"
      aria-label={`${label ? `${label} ` : ""}${brandName} ending in ${last4}${frozen ? ", frozen" : ""}`}
      className={cn("@container relative w-full [perspective:900px]", className)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...props}
    >
      {/* A real card is the same in every language, so its layout doesn't turn around. */}
      <motion.div
        dir="ltr"
        style={tilting ? { rotateX, rotateY } : undefined}
        className={cn(
          "relative isolate aspect-[85.6/53.98] w-full overflow-hidden rounded-[4.6cqw] select-none",
          "shadow-[0_1px_2px_oklch(0_0_0/0.12),0_12px_32px_-12px_oklch(0_0_0/0.35)]",
          ink
        )}
      >
        {/* The face: the card's colour, lit from the top left. */}
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 -z-10 transition-[filter] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
            frozen && "saturate-[0.3]"
          )}
          style={{
            background: [
              "radial-gradient(120% 90% at 0% 0%, oklch(1 0 0 / 0.22), transparent 55%)",
              `linear-gradient(135deg, color-mix(in oklch, ${color} 82%, white), ${color} 48%, color-mix(in oklch, ${color} 80%, black))`,
            ].join(", "),
          }}
        />
        {tilting && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute -inset-1/4 -z-10 mix-blend-overlay"
            style={{
              x: sheenX,
              y: sheenY,
              opacity: sheen,
              background: "radial-gradient(circle at center, oklch(1 0 0 / 0.55), transparent 45%)",
            }}
          />
        )}

        {/* Frozen, what is printed on it blurs. The card itself doesn't: at its corners the page would shine through. */}
        <div
          inert={frozen}
          className={cn(
            "flex h-full flex-col p-[6cqw] transition-[filter] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
            frozen && "blur-[5px]"
          )}
        >
          <div className="flex h-[8cqw] items-center justify-between gap-[3cqw]">
            <span className="min-w-0 truncate text-[3.6cqw] font-medium opacity-85">{label}</span>
            {onRevealedChange && (
              <button
                type="button"
                aria-pressed={revealed}
                aria-label={revealed ? "Hide card details" : "Show card details"}
                onClick={(event) => {
                  setInstant(event.detail === 0)
                  onRevealedChange(!revealed)
                }}
                className={cn(
                  "relative -mr-[1.5cqw] grid size-[8cqw] min-h-7 min-w-7 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-full",
                  textTone === "light" ? "bg-white/12 hover:bg-white/20" : "bg-black/8 hover:bg-black/14",
                  "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95]",
                  "focus-visible:ring-[3px] focus-visible:ring-current/50 focus-visible:outline-none",
                  // A finger gets 44px, whatever the card's size.
                  "before:absolute before:top-1/2 before:left-1/2 before:size-11 before:-translate-1/2"
                )}
              >
                <AnimatePresence initial={false} mode="popLayout" custom={instant}>
                  <motion.span
                    key={revealed ? "hide" : "show"}
                    initial={instant ? false : swap.initial}
                    animate={swap.animate}
                    exit="exit"
                    variants={{ exit: (skip: boolean) => (skip ? INSTANT_EXIT : swap.exit) }}
                    transition={swap.transition}
                    className="grid place-items-center"
                  >
                    {revealed ? <EyeOffIcon /> : <EyeIcon />}
                  </motion.span>
                </AnimatePresence>
              </button>
            )}
          </div>

          <div className="mt-[3cqw] flex items-center gap-[3cqw]">
            <Chip />
            <ContactlessIcon />
          </div>

          <div className="mt-auto">
            <CopyButton
              disabled={!shown}
              label={shown ? `Card number ${digits}, copy` : `Card number ending in ${last4}`}
              onCopy={(fromKeyboard) => void copy("number", digits, fromKeyboard)}
              className="-ml-[1.5cqw] px-[1.5cqw]"
            >
              <span
                aria-hidden
                className="flex gap-[2.6cqw] font-mono text-[6.1cqw] leading-none tracking-[0.04em] tabular-nums"
              >
                {groups.map((group, index) => (
                  <Secret
                    key={index}
                    value={group}
                    mask={maskedGroups[index] ?? group}
                    shown={shown}
                    loading={loading && index < groups.length - 1}
                    order={index}
                    instant={instant}
                    reduceMotion={reduceMotion}
                  />
                ))}
              </span>
            </CopyButton>
          </div>

          <div className="mt-[3.5cqw] flex items-end gap-[3.5cqw]">
            <div className="min-w-0 flex-1">
              {holder && (
                <div
                  title={holder}
                  className="truncate text-[3.5cqw] font-medium tracking-[0.06em] uppercase opacity-90"
                >
                  {holder}
                </div>
              )}
            </div>
            {expiry && (
              <Detail title="Expires">
                <CopyButton
                  disabled={!shown}
                  label={shown ? `Expiry date ${expiry}, copy` : "Expiry date hidden"}
                  onCopy={(fromKeyboard) => void copy("expiry", expiry, fromKeyboard)}
                >
                  <Secret
                    value={expiry}
                    mask={expiry.replace(/\d/g, "•")}
                    shown={shown}
                    loading={loading}
                    order={groups.length}
                    instant={instant}
                    reduceMotion={reduceMotion}
                  />
                </CopyButton>
              </Detail>
            )}
            {cvc && (
              <Detail title="CVC">
                <CopyButton
                  disabled={!shown}
                  label={shown ? `Security code ${cvc}, copy` : "Security code hidden"}
                  onCopy={(fromKeyboard) => void copy("cvc", cvc, fromKeyboard)}
                >
                  <Secret
                    value={cvc}
                    mask={"•".repeat(cvc.length)}
                    shown={shown}
                    loading={loading}
                    order={groups.length + 1}
                    instant={instant}
                    reduceMotion={reduceMotion}
                  />
                </CopyButton>
              </Detail>
            )}
            {logo ? (
              <span className="flex h-[9.4cqw] shrink-0 items-center [&>svg]:h-full [&>svg]:w-auto">{logo}</span>
            ) : (
              <CardBrandIcon
                brand={brand}
                variant="mark"
                className={cn("h-auto w-[15cqw]", !brand && "text-current opacity-80")}
              />
            )}
          </div>
        </div>

        {/* Frost: the card reads as out of use at a glance. */}
        <AnimatePresence initial={false}>
          {frozen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.3, ease: EASE_OUT } }}
              exit={{ opacity: 0, transition: FADE }}
              className="absolute inset-0 grid place-items-center bg-white/14"
            >
              <span className="flex items-center gap-[1.8cqw] rounded-full bg-black/25 px-[3.5cqw] py-[1.6cqw] text-[3.6cqw] font-medium text-white">
                <SnowflakeIcon />
                Frozen
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* One place for copy feedback, at the top of the card, whichever detail was copied. */}
        <AnimatePresence>
          {copied && (
            <motion.div
              key={`${copied.field}-${copied.failed}`}
              // A second copy swaps the pill through a blur, so the old and new read as one pill changing.
              initial={
                copied.instant
                  ? false
                  : reduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -6, scale: 0.97, filter: "blur(2px)" }
              }
              // The filter is dropped once in: any filter on this box stops the pill's backdrop blur.
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
              exit={
                reduceMotion
                  ? { opacity: 0, transition: FADE_OUT }
                  : { opacity: 0, scale: 0.97, filter: "blur(2px)", transition: FADE_OUT }
              }
              transition={FADE}
              className="pointer-events-none absolute inset-x-0 top-[5cqw] flex justify-center"
            >
              <span className="rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                {copied.failed ? "Couldn't copy" : COPIED_LABEL[copied.field]}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <span className="sr-only" aria-live="polite">
        {copied ? (copied.failed ? "Couldn't copy" : COPIED_LABEL[copied.field]) : ""}
      </span>
    </div>
  )
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="shrink-0">
      <div className="text-[2.4cqw] font-medium tracking-[0.08em] uppercase opacity-65">{title}</div>
      <div className="mt-[0.6cqw] -ml-[1cqw] font-mono text-[3.9cqw] leading-none tabular-nums">{children}</div>
    </div>
  )
}

function CopyButton({
  disabled,
  label,
  onCopy,
  className,
  children,
}: {
  disabled: boolean
  label: string
  onCopy: (fromKeyboard: boolean) => void
  className?: string
  children: React.ReactNode
}) {
  // The same element hidden or shown: swapping a span for a button would remount the digits
  // inside, and they would appear at once instead of turning from dots.
  return (
    <span
      className={cn(
        "relative inline-block rounded-[1.2cqw] px-[1cqw] py-[1cqw]",
        "transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] has-[button:active]:scale-[0.97]",
        className
      )}
    >
      {disabled && <span className="sr-only">{label}</span>}
      {children}
      {!disabled && (
        <button
          type="button"
          aria-label={label}
          title="Copy"
          onClick={(event) => onCopy(event.detail === 0)}
          className={cn(
            "absolute inset-0 cursor-pointer touch-manipulation rounded-[inherit] hover:bg-current/10",
            "transition-[background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
            "focus-visible:ring-2 focus-visible:ring-current/60 focus-visible:outline-none"
          )}
        />
      )}
    </span>
  )
}

/**
 * A detail that turns from dots into digits, a little after the one before it, so the
 * reveal reads left to right. Hiding is quick and all at once.
 */
function Secret({
  value,
  mask,
  shown,
  loading,
  order,
  instant,
  reduceMotion,
}: {
  value: string
  mask: string
  shown: boolean
  loading: boolean
  order: number
  instant: boolean
  reduceMotion: boolean
}) {
  const variants: Variants = {
    hidden: reduceMotion ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)", y: "12%" },
    visible: {
      opacity: 1,
      filter: "blur(0px)",
      y: "0%",
      transition:
        shown && !reduceMotion ? { ...FADE, delay: REVEAL_DELAYS[Math.min(order, REVEAL_DELAYS.length - 1)] } : FADE,
    },
    // Picked when the old text leaves, from AnimatePresence's `custom`: its own props are a render behind.
    gone: (skip: boolean) =>
      skip
        ? INSTANT_EXIT
        : reduceMotion
          ? { opacity: 0, transition: FADE_OUT }
          : { opacity: 0, filter: "blur(4px)", transition: FADE_OUT },
  }
  return (
    <span aria-hidden className="relative inline-block whitespace-pre">
      <AnimatePresence initial={false} mode="popLayout" custom={instant}>
        <motion.span
          // Keyed by the text, so a part that reads the same either way (the last four) stays still.
          key={shown ? value : mask}
          variants={variants}
          initial={instant ? false : "hidden"}
          animate="visible"
          exit="gone"
          className={cn("inline-block", loading && "motion-safe:animate-pulse")}
        >
          {shown ? value : mask}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** The EMV chip, in the card's own ink so it suits any colour. */
function Chip() {
  return (
    <svg aria-hidden viewBox="0 0 40 30" className="h-auto w-[11cqw]" fill="none">
      <rect
        x="0.5"
        y="0.5"
        width="39"
        height="29"
        rx="5.5"
        fill="currentColor"
        fillOpacity="0.28"
        stroke="currentColor"
        strokeOpacity="0.35"
      />
      <path
        d="M0.5 10.5h12m-12 9h12M27.5 10.5h12m-12 9h12M12.5 0.5v29M27.5 0.5v29M12.5 15h15"
        stroke="currentColor"
        strokeOpacity="0.35"
      />
    </svg>
  )
}

function ContactlessIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="h-auto w-[6cqw] rotate-90 opacity-70"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M8.5 14.5a5 5 0 0 1 7 0M5.5 11.5a9.2 9.2 0 0 1 13 0M2.5 8.5a13.4 13.4 0 0 1 19 0" />
    </svg>
  )
}

function EyeIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-[4.4cqw] min-h-3.5 min-w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-[4.4cqw] min-h-3.5 min-w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c4.97 0 8.81 3.5 9.94 6.65a1 1 0 0 1 0 .7 10.8 10.8 0 0 1-1.44 2.49M14.08 14.16a3 3 0 0 1-4.24-4.24M17.48 17.5A10.75 10.75 0 0 1 2.06 12.35a1 1 0 0 1 0-.7 10.8 10.8 0 0 1 4.45-5.14M2 2l20 20" />
    </svg>
  )
}

function SnowflakeIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-[4cqw] min-h-3 min-w-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2v20M4.93 7l14.14 10M4.93 17 19.07 7M9 4l3 3 3-3M9 20l3-3 3 3M3.5 10.5l4 .5-1.5 3.5M20.5 13.5l-4-.5 1.5-3.5M3.5 13.5l4-.5L6 9.5M20.5 10.5l-4 .5 1.5 3.5" />
    </svg>
  )
}
