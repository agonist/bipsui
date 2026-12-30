"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import {
  DRAW_INLINE,
  FADE,
  FADE_OUT,
  SPIN_DURATION,
  iconSwap,
  usePrefersReducedMotion,
} from "@/registry/bips/lib/motion-presets"

export interface WalletOption {
  /** Stable id, such as a connector's id or an EIP-6963 `rdns`. */
  id: string
  /** The wallet's name: "MetaMask". */
  name: string
  /** URL of its icon, or the data URI an EIP-6963 wallet announces. Without one, its first letter on `color`. */
  icon?: string
  /** CSS colour behind the letter when there is no icon. */
  color?: string
  /** Found in this browser. These come first. */
  detected?: boolean
  /** Where to get it. A wallet with a link that isn't detected offers that instead of connecting. */
  installUrl?: string
  /** A second line, such as "Scan with your phone". */
  description?: string
}

export interface WalletPickerProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The wallets to offer. */
  wallets: readonly WalletOption[]
  /**
   * Connects a wallet. Its row waits until the promise settles, and says so when it rejects. The signal
   * aborts when the person picks another wallet or the list goes away.
   */
  onConnect: (wallet: WalletOption, options: { signal: AbortSignal }) => Promise<unknown>
  /** Id of the wallet used last time. It comes first, marked Recent. */
  recent?: string
  /** Under the list, such as a link for people without a wallet. */
  children?: React.ReactNode
}

type Phase = "connecting" | "failed" | "connected"

/**
 * The wallets someone can connect with: the one they used last, the ones in this browser, then the rest.
 * Everything happens on the wallet's own row, so a request that was closed can be tried again right there.
 */
export function WalletPicker({
  wallets,
  onConnect,
  recent,
  children,
  "aria-label": ariaLabel = "Connect a wallet",
  className,
  ...props
}: WalletPickerProps) {
  const reduceMotion = usePrefersReducedMotion()
  const [attempt, setAttempt] = React.useState<{ id: string; phase: Phase; message?: string } | null>(null)
  const controller = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => controller.current?.abort(), [])

  // Sorted by what is likeliest to work, and otherwise in the order given.
  const rank = (wallet: WalletOption) => (wallet.id === recent ? 0 : wallet.detected ? 1 : 2)
  const sorted = wallets
    .map((wallet, index) => ({ wallet, index }))
    .sort((a, b) => rank(a.wallet) - rank(b.wallet) || a.index - b.index)
    .map(({ wallet }) => wallet)

  async function connect(wallet: WalletOption) {
    // Asked again while it waits: the wallet's window is already open, a second request would only queue behind it.
    if (attempt?.id === wallet.id && attempt.phase !== "failed") return
    controller.current?.abort()
    const own = new AbortController()
    controller.current = own
    setAttempt({ id: wallet.id, phase: "connecting" })
    try {
      await onConnect(wallet, { signal: own.signal })
      if (!own.signal.aborted) setAttempt({ id: wallet.id, phase: "connected" })
    } catch (error) {
      if (!own.signal.aborted) setAttempt({ id: wallet.id, phase: "failed", message: reasonFor(error, wallet) })
    }
  }

  const trying = attempt && wallets.find((wallet) => wallet.id === attempt.id)

  return (
    <div {...props} className={cn("relative w-full", className)}>
      <ul aria-label={ariaLabel} className="space-y-1">
        {sorted.map((wallet) => {
          const phase = attempt?.id === wallet.id ? attempt.phase : undefined
          const install = !wallet.detected && wallet.installUrl !== undefined
          const line = lineFor(wallet, phase, attempt?.message)
          const row = (
            <>
              <WalletIcon wallet={wallet} />
              {/* With large text, the state on the right goes under the name instead of squeezing it. */}
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 basis-24">
                  {/* Moves up for its second line, rather than jump. */}
                  <motion.span
                    layout={reduceMotion ? false : "position"}
                    layoutDependency={line === undefined}
                    transition={FADE}
                    className="block text-[0.9375rem] leading-5 font-medium [overflow-wrap:break-word]"
                  >
                    {wallet.name}
                  </motion.span>
                  <AnimatePresence initial={false} mode="popLayout">
                    {line && (
                      <motion.span
                        key={phase ?? "idle"}
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, filter: "blur(2px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        exit={{ opacity: 0, transition: FADE_OUT }}
                        transition={FADE}
                        className={cn(
                          "block text-[0.8125rem] leading-5 text-pretty text-muted-foreground",
                          phase === "failed" && "text-negative"
                        )}
                      >
                        {line}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className="relative grid shrink-0 place-items-center text-[0.8125rem] font-medium text-muted-foreground">
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.span key={phase ?? "idle"} className="grid place-items-center" {...iconSwap(reduceMotion)}>
                      {phase === "connecting" ? (
                        <Spinner reduceMotion={reduceMotion} />
                      ) : phase === "connected" ? (
                        <Check reduceMotion={reduceMotion} />
                      ) : phase === "failed" ? (
                        <Pill>Try again</Pill>
                      ) : wallet.id === recent ? (
                        "Recent"
                      ) : wallet.detected ? (
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden className="size-[6px] rounded-full bg-positive" />
                          Detected
                        </span>
                      ) : install ? (
                        <Pill>
                          Get<span className="sr-only"> it, opens in a new tab</span>
                        </Pill>
                      ) : null}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </span>
            </>
          )
          return (
            <li key={wallet.id}>
              {install ? (
                <a href={wallet.installUrl} target="_blank" rel="noreferrer" className={ROW}>
                  {row}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => void connect(wallet)}
                  aria-busy={phase === "connecting" || undefined}
                  className={cn(ROW, (phase === "connecting" || phase === "failed") && "bg-accent/60")}
                >
                  {row}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {children && <div className="mt-3 px-3 text-[0.8125rem] leading-5 text-muted-foreground">{children}</div>}
      <span role="status" className="sr-only">
        {trying && attempt.phase === "connected"
          ? `Connected to ${trying.name}`
          : trying && lineFor(trying, attempt.phase, attempt.message)}
      </span>
    </div>
  )
}

const ROW = cn(
  // Icon and gaps in pixels: with larger text, the room goes to the words.
  "flex min-h-16 w-full cursor-pointer touch-manipulation items-center gap-[12px] rounded-2xl px-3 py-2.5 text-start select-none hover:bg-accent/60",
  "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]",
  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
)

function lineFor(wallet: WalletOption, phase: Phase | undefined, message: string | undefined) {
  if (phase === "connecting") return `Approve in ${wallet.name}`
  if (phase === "failed") return message
  if (phase === "connected") return "Connected"
  return wallet.description
}

/** Why connecting failed. Closing the request is a choice, not an error: EIP-1193 gives it the code 4001. */
function reasonFor(error: unknown, wallet: WalletOption) {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined
  if (code === 4001) return "You closed the request."
  // Another request waits in the wallet, often behind the browser window.
  if (code === -32002) return `Open ${wallet.name}: a request is already waiting there.`
  return `${wallet.name} didn't answer.`
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-7 items-center rounded-4xl bg-secondary px-3 text-secondary-foreground">{children}</span>
  )
}

function WalletIcon({ wallet }: { wallet: WalletOption }) {
  // The URL that failed, not a flag: a new icon gets its own chance.
  const [broken, setBroken] = React.useState<string | null>(null)
  if (wallet.icon && broken !== wallet.icon) {
    return (
      <img
        src={wallet.icon}
        alt=""
        draggable={false}
        onError={() => setBroken(wallet.icon ?? null)}
        className="size-[40px] shrink-0 rounded-lg object-cover outline -outline-offset-1 outline-foreground/10"
      />
    )
  }
  return (
    <span
      aria-hidden
      style={wallet.color ? { backgroundColor: wallet.color } : undefined}
      className={cn(
        "grid size-[40px] shrink-0 place-items-center rounded-lg text-[17px] font-semibold",
        wallet.color ? "text-white" : "bg-muted text-muted-foreground"
      )}
    >
      {Array.from(wallet.name.trim())[0]?.toUpperCase()}
    </span>
  )
}

function Check({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      className="size-5 text-positive"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={reduceMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={DRAW_INLINE}
      />
    </svg>
  )
}

function Spinner({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      className={cn("size-5", reduceMotion ? "animate-pulse" : "animate-spin")}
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
