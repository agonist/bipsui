"use client"

import * as React from "react"
import { flushSync } from "react-dom"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatUnits,
  isZeroAmount,
  parseUnits,
  shortenAddress,
} from "@/registry/bips/lib/crypto-format"
import { REVEAL, fromKeyboard, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { AddressInput, type AddressDetails, type KnownAddress } from "@/registry/bips/ui/address-input"
import { AmountInput } from "@/registry/bips/ui/amount-input"
import { GasSelector, type GasOption } from "@/registry/bips/ui/gas-selector"
import { HoldButton } from "@/registry/bips/ui/hold-button"
import { NetworkSelect, type Network } from "@/registry/bips/ui/network-select"
import { PriceChart, type PricePoint } from "@/registry/bips/ui/price-chart"
import { ReceiveCard } from "@/registry/bips/ui/receive-card"
import { SegmentedControl } from "@/registry/bips/ui/segmented-control"
import { SwapWidget } from "@/registry/bips/ui/swap-widget"
import { TokenBalances, type TokenBalance } from "@/registry/bips/ui/token-balances"
import { TokenIcon, tokenKey } from "@/registry/bips/ui/token-icon"
import { TokenSelect } from "@/registry/bips/ui/token-select"
import { TxStatus, type TxState } from "@/registry/bips/ui/tx-status"
import { WalletAddress } from "@/registry/bips/ui/wallet-address"

export interface WalletToken extends TokenBalance {
  /** Amount that Max leaves behind for the network fee, on the chain's own token. */
  reserve?: string
}

export interface WalletPageProps extends Omit<React.ComponentProps<"main">, "children"> {
  /** The wallet's address. */
  address?: string
  /** Its readable name, such as an ENS name. */
  name?: string
  networks?: Network[]
  /** What the wallet holds on each network, by chain id. */
  tokens?: Record<number, WalletToken[]>
  /** Addresses the person has sent to before. */
  contacts?: KnownAddress[]
}

type Action = "swap" | "send" | "receive"

const ACTIONS: { value: Action; label: string }[] = [
  { value: "swap", label: "Swap" },
  { value: "send", label: "Send" },
  { value: "receive", label: "Receive" },
]

const CARD = "rounded-[1.75rem] border bg-card text-card-foreground shadow-sm"
const PRESS = "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]"
/** A view taking another's place on a phone. Each adds the side it comes from. */
const SLIDE =
  "max-lg:transition-[opacity,translate] max-lg:duration-200 max-lg:ease-[cubic-bezier(0.23,1,0.32,1)] max-lg:starting:opacity-0"
const FOCUS = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"

/**
 * A wallet: the balance over time, what it holds, what it did, and swapping, sending and receiving.
 * On a wide screen those three sit beside the balance; on a phone each opens in its place.
 */
export function WalletPage({
  address = ADDRESS,
  name = "mara.eth",
  networks = NETWORKS,
  tokens = TOKENS,
  contacts = CONTACTS,
  className,
  ...props
}: WalletPageProps) {
  const [chainId, setChainId] = React.useState(networks[0].id)
  const [wallet, setWallet] = React.useState(tokens)
  const [activity, addActivity] = useActivity()
  const [action, setAction] = React.useState<Action>("swap")
  // On a phone, whether the action has taken the balance's place. Null until the first time: the
  // balance then slides back in after an action, and not when the page loads.
  const [open, setOpen] = React.useState<boolean | null>(null)
  // Which token to swap from. A new `run` starts the widget over with it.
  const [swap, setSwap] = React.useState<{ from?: string; run: number }>({ run: 0 })
  // Kept here, so another network's balance opens on the same range.
  const [range, setRange] = React.useState(RANGES[0].id)
  const [switching, setSwitching] = React.useState(false)
  const [slides, setSlides] = React.useState(true)
  const back = React.useRef<HTMLButtonElement>(null)
  // Where to go back to on a phone: what was pressed, and how far down the page it was.
  const openedFrom = React.useRef<{ element: HTMLElement | null; top: number } | null>(null)

  const network = networks.find((option) => option.id === chainId) ?? networks[0]
  const holdings = wallet[chainId] ?? []

  function openAction(next: Action) {
    const from = { element: document.activeElement as HTMLElement | null, top: window.scrollY }
    const keyboard = fromKeyboard()
    flushSync(() => {
      setSlides(!keyboard)
      setAction(next)
      setOpen(true)
    })
    // Hidden on a wide screen, where nothing was replaced and focus can stay.
    back.current?.focus({ preventScroll: true })
    const replaced = document.activeElement === back.current
    openedFrom.current = replaced ? from : null
    if (replaced) window.scrollTo({ top: 0, behavior: "instant" })
  }

  function closeAction() {
    const keyboard = fromKeyboard()
    flushSync(() => {
      setSlides(!keyboard)
      setOpen(false)
    })
    if (!openedFrom.current) return
    window.scrollTo({ top: openedFrom.current.top, behavior: "instant" })
    openedFrom.current.element?.focus({ preventScroll: true })
  }

  /** Takes `spent` out of the wallet and puts `received` in, in whole base units. */
  function settle(spent: [WalletToken, string], received?: [WalletToken, string]) {
    const change = (token: WalletToken) => {
      let units = parseUnits(token.balance, token.decimals)
      if (tokenKey(token) === tokenKey(spent[0])) units -= parseUnits(spent[1], token.decimals)
      if (received && tokenKey(token) === tokenKey(received[0])) units += parseUnits(received[1], token.decimals)
      return { ...token, balance: formatUnits(units, token.decimals) }
    }
    setWallet((current) => ({ ...current, [chainId]: (current[chainId] ?? []).map(change) }))
  }

  return (
    <main {...props} className={cn("min-h-dvh bg-background text-foreground", className)}>
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-6 lg:pt-6">
        <h1 className="sr-only">Wallet</h1>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <WalletAddress address={address} name={name} />
          <NetworkSelect
            networks={networks}
            value={chainId}
            align="end"
            onValueChange={async (next) => {
              // Your wallet's switch request goes here. It rejects when the person says no.
              setSwitching(true)
              try {
                await wait(700)
                setChainId(next.id)
              } finally {
                setSwitching(false)
              }
            }}
          />
        </header>

        <div className="mt-3 grid grid-cols-1 items-start gap-4 lg:mt-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-5">
          <div
            className={cn(
              "@container grid grid-cols-1 gap-4 lg:gap-5",
              open && "max-lg:hidden",
              open === false &&
                slides &&
                cn(SLIDE, "max-lg:motion-safe:starting:-translate-x-4 max-lg:motion-safe:rtl:starting:translate-x-4")
            )}
          >
            <section aria-label="Balance" className={cn(CARD, "p-5")}>
              <Balance
                key={chainId}
                chainId={chainId}
                network={network}
                tokens={holdings}
                range={range}
                onRangeChange={setRange}
              />
            </section>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] gap-2 lg:hidden">
              {ACTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => openAction(value)}
                  className={cn(
                    "flex min-h-16 touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl border bg-card py-2 text-sm font-medium shadow-xs select-none hover:bg-accent",
                    PRESS,
                    FOCUS
                  )}
                >
                  <ActionIcon action={value} />
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 items-start gap-4 lg:gap-5 @2xl:grid-cols-2">
              <section aria-labelledby="wallet-tokens" className={cn(CARD, "p-3")}>
                <h2 id="wallet-tokens" className="px-2 pt-1 pb-2 text-base font-semibold">
                  Tokens
                </h2>
                <TokenBalances
                  key={chainId}
                  tokens={holdings}
                  showTotal={false}
                  onTokenClick={(token) => {
                    setSwap({ from: tokenKey(token), run: swap.run + 1 })
                    openAction("swap")
                  }}
                />
              </section>
              <section aria-labelledby="wallet-activity" className={cn(CARD, "p-3")}>
                <h2 id="wallet-activity" className="px-2 pt-1 pb-2 text-base font-semibold">
                  Activity
                </h2>
                <ActivityList items={activity.filter((item) => item.chainId === chainId)} />
              </section>
            </div>
          </div>

          <aside
            aria-label={ACTIONS.find((option) => option.value === action)?.label}
            className={cn(
              "mx-auto w-full max-w-md space-y-3 lg:sticky lg:top-5 lg:max-w-none",
              !open && "max-lg:hidden",
              open &&
                slides &&
                cn(SLIDE, "max-lg:motion-safe:starting:translate-x-4 max-lg:motion-safe:rtl:starting:-translate-x-4")
            )}
          >
            <button
              ref={back}
              type="button"
              onClick={closeAction}
              className={cn(
                "-ms-2 inline-flex h-11 touch-manipulation items-center gap-1 rounded-full ps-2 pe-4 text-sm font-medium select-none hover:bg-accent lg:hidden",
                PRESS,
                FOCUS
              )}
            >
              <svg {...ICON} className="size-5 rtl:-scale-x-100">
                <path d="M14.5 6.5L9 12l5.5 5.5" />
              </svg>
              Wallet
            </button>
            <SegmentedControl
              options={ACTIONS}
              value={action}
              onValueChange={setAction}
              aria-label="Action"
              className="max-lg:hidden"
            />
            {/* Another network has other tokens, so these start over once it is there. Until then nothing typed is lost. */}
            <div
              inert={switching}
              className={cn("transition-opacity duration-200", switching && "pointer-events-none opacity-60")}
            >
              {action === "swap" && (
                <SwapWidget
                  key={`${chainId}-${swap.run}`}
                  tokens={holdings.filter((token) => token.usdPrice !== undefined)}
                  defaultFrom={swap.from}
                  onSwap={async ({ from, to, amountIn, quote }) => {
                    // Send the transaction here, and resolve once the network has it.
                    await wait(1200)
                    settle([from as WalletToken, amountIn], [to as WalletToken, quote.amountOut])
                    addActivity(
                      chainId,
                      `Swap ${formatAmount(amountIn)} ${from.symbol} for ${formatAmount(quote.amountOut)} ${to.symbol}`
                    )
                  }}
                />
              )}
              {action === "send" && (
                <SendCard
                  key={chainId}
                  tokens={holdings}
                  network={network}
                  contacts={contacts}
                  self={address}
                  onSend={async (token, amount, to) => {
                    await wait(1200)
                    settle([token, amount])
                    addActivity(chainId, `Send ${formatAmount(amount)} ${token.symbol} to ${to}`)
                  }}
                  onDone={closeAction}
                />
              )}
              {action === "receive" && (
                <ReceiveCard address={address} name={name} network={network} className="max-w-none" />
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}

const RANGES = [
  { id: "1D", label: "past day" },
  { id: "1W", label: "past week" },
  { id: "1M", label: "past month" },
  { id: "1Y", label: "past year" },
]

interface BalanceProps {
  chainId: number
  network: Network
  tokens: WalletToken[]
  range: string
  onRangeChange: (range: string) => void
}

function Balance({ chainId, network, tokens, range, onRangeChange }: BalanceProps) {
  const [openedAt, setOpenedAt] = React.useState<number>()
  // Stands in for the request that loads the history. Times are the viewer's, so it runs in the browser.
  React.useEffect(() => {
    const timer = window.setTimeout(() => setOpenedAt(Date.now()), 500)
    return () => window.clearTimeout(timer)
  }, [])

  // Floats are fine to draw and read. What gets sent is counted in base units.
  const total = tokens.reduce((sum, token) => sum + Number(token.balance) * (token.usdPrice ?? 0), 0)
  // The history ends at the balance the page opened with, and the line then follows the live one.
  const [opening] = React.useState(total)
  const history = React.useMemo(
    () => (openedAt === undefined ? [] : sampleHistory(range, chainId, openedAt, opening)),
    [range, chainId, openedAt, opening]
  )
  const data = React.useMemo(
    () => history.map((point, index) => (index === history.length - 1 ? { ...point, value: total } : point)),
    [history, total]
  )

  return (
    <PriceChart
      label={`Balance on ${network.name}`}
      data={data}
      loading={openedAt === undefined}
      ranges={RANGES}
      range={range}
      onRangeChange={onRangeChange}
      plotClassName="h-44 sm:h-60"
    />
  )
}

interface SendCardProps {
  tokens: WalletToken[]
  network: Network
  contacts: KnownAddress[]
  self: string
  onSend: (token: WalletToken, amount: string, to: string) => Promise<void>
  onDone: () => void
}

function SendCard({ tokens, network, contacts, self, onSend, onDone }: SendCardProps) {
  const held = tokens.filter((token) => !isZeroAmount(token.balance))
  const [picked, setPicked] = React.useState<string>()
  const [amount, setAmount] = React.useState("")
  const [recipient, setRecipient] = React.useState("")
  const [details, setDetails] = React.useState<AddressDetails>()
  const [speed, setSpeed] = React.useState("standard")
  const [sent, setSent] = React.useState<{ token: WalletToken; amount: string; to: string }>()
  const title = React.useRef<HTMLHeadingElement>(null)
  const receipt = React.useRef<HTMLParagraphElement>(null)

  const token = held.find((option) => tokenKey(option) === picked) ?? held[0]
  const hasAmount = amount !== "" && !isZeroAmount(amount)
  const tooMuch = hasAmount && token !== undefined && compareAmounts(amount, token.balance) > 0
  const to = details?.status === "valid" ? details.address : undefined
  const toName = details?.known?.name ?? details?.name ?? (to && shortenAddress(to))

  if (sent) {
    return (
      <section
        aria-label="Sent"
        className={cn(
          CARD,
          "flex flex-col items-center p-5 pt-8 text-center transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.97]"
        )}
      >
        <TokenIcon token={sent.token} size={56} />
        <p ref={receipt} tabIndex={-1} className="mt-4 text-lg font-semibold [overflow-wrap:anywhere] outline-none">
          {formatAmount(sent.amount)} {sent.token.symbol} is on its way
        </p>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          To {sent.to} on {network.name}. Activity says when it&apos;s final.
        </p>
        <button
          type="button"
          onClick={() => {
            flushSync(() => setSent(undefined))
            title.current?.focus({ preventScroll: true })
            onDone()
          }}
          className={cn(
            "mt-6 h-14 w-full rounded-2xl bg-muted px-4 text-base font-semibold hover:bg-accent",
            PRESS,
            FOCUS
          )}
        >
          Done
        </button>
      </section>
    )
  }

  return (
    <section aria-labelledby="wallet-send" className={cn(CARD, "p-2")}>
      <h2
        ref={title}
        id="wallet-send"
        tabIndex={-1}
        className="flex min-h-9 items-center px-3 pb-2 text-base font-semibold outline-none"
      >
        Send
      </h2>
      {token === undefined ? (
        <p className="px-3 pt-4 pb-8 text-center text-sm text-muted-foreground">
          Nothing to send on {network.name} yet.
        </p>
      ) : (
        <div className="space-y-2">
          <AmountInput token={token} value={amount} onValueChange={setAmount} label="You send">
            <TokenSelect
              tokens={held}
              value={token}
              align="end"
              onValueChange={(next) => {
                setPicked(tokenKey(next))
                // Another token has other decimals: start the amount over.
                setAmount("")
              }}
            />
          </AmountInput>
          <AddressInput
            value={recipient}
            onValueChange={setRecipient}
            onAddressChange={(_, next) => setDetails(next)}
            resolveName={resolveName}
            known={contacts}
            self={self}
          />
          <div className="px-2 pt-2 pb-1">
            <div className="mb-2 px-1 text-sm font-medium">Network fee</div>
            <GasSelector options={feesOn(network.id)} value={speed} onValueChange={setSpeed} />
          </div>
          <HoldButton
            // The address looks like a known one and isn't: the field says so, and the button looks the part.
            tone={details?.lookalike ? "danger" : "default"}
            disabled={!hasAmount || tooMuch || !to}
            doneLabel="Sent"
            onConfirm={async () => {
              const sending = { token, amount, to: toName ?? "" }
              await onSend(sending.token, sending.amount, sending.to)
              flushSync(() => {
                setSent(sending)
                setAmount("")
                setRecipient("")
              })
              receipt.current?.focus({ preventScroll: true })
            }}
          >
            {!hasAmount
              ? "Enter an amount"
              : tooMuch
                ? `Not enough ${token.symbol}`
                : !to
                  ? "Enter a recipient"
                  : `Hold to send ${formatAmount(amount)} ${token.symbol}`}
          </HoldButton>
        </div>
      )}
    </section>
  )
}

interface Activity {
  id: number
  chainId: number
  title: string
  status: TxState
  confirmations: number
  hash: string
}

const CONFIRMATIONS = 12

function ActivityList({ items }: { items: Activity[] }) {
  const reduceMotion = usePrefersReducedMotion()
  if (items.length === 0)
    return <p className="px-2 pt-4 pb-6 text-center text-sm text-muted-foreground">Nothing on this network yet.</p>
  return (
    <ul>
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <motion.li
            key={item.id}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            transition={REVEAL}
            className="overflow-hidden"
          >
            <TxStatus
              status={item.status}
              title={item.title}
              hash={item.hash}
              confirmations={item.confirmations}
              requiredConfirmations={CONFIRMATIONS}
              error="Price moved more than your slippage"
              className="max-w-none rounded-xl border-0 bg-transparent px-2 py-2.5 shadow-none"
            />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

const ICON = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const

function ActionIcon({ action }: { action: Action }) {
  return (
    <svg {...ICON} className="size-5">
      {action === "swap" && <path d="M7 4.5v14m0 0l-3-3m3 3l3-3M17 19.5v-14m0 0l-3 3m3-3l3 3" />}
      {action === "send" && <path d="M7 17L17 7M9 7h8v8" />}
      {action === "receive" && <path d="M12 5v14m0 0l-6-6m6 6l6-6" />}
    </svg>
  )
}

/*
 * Sample data. Swap everything below for your own: balances and prices from your indexer,
 * fees from the network, and a real transaction in `onSwap` and `onSend`.
 */

const ADDRESS = "0x8a3F5b2C9e1D4076aB8C3f9E2d7A10456bC6E3b1"

const NETWORKS: Network[] = [
  { id: 8453, name: "Base", color: "#0052FF" },
  { id: 1, name: "Ethereum", color: "#627EEA" },
  { id: 42161, name: "Arbitrum One", color: "#28A0F0" },
]

const ETH = { symbol: "ETH", name: "Ether", decimals: 18, color: "#627EEA", usdPrice: 3412.55, change24h: 1.81 }
const USDC = { symbol: "USDC", name: "USD Coin", decimals: 6, color: "#2775CA", usdPrice: 1, change24h: 0.01 }
const LINK = { symbol: "LINK", name: "Chainlink", decimals: 18, color: "#2A5ADA", usdPrice: 22.81, change24h: 0.29 }
const WBTC = {
  symbol: "WBTC",
  name: "Wrapped Bitcoin",
  decimals: 8,
  color: "#F09242",
  usdPrice: 97210.4,
  change24h: 0.17,
}
const ARB = { symbol: "ARB", name: "Arbitrum", decimals: 18, color: "#28A0F0", usdPrice: 0.92, change24h: 3.12 }

const TOKENS: Record<number, WalletToken[]> = {
  8453: [
    { ...ETH, balance: "2.481937402", reserve: "0.0002" },
    { ...USDC, balance: "1250.5" },
    { ...LINK, balance: "48.2" },
    { ...WBTC, balance: "0.0421" },
    // An airdrop nobody asked for: no price, so it stays behind "Show 1 small balance".
    { symbol: "CLAIM-NOW", name: "Claim your reward", decimals: 18, balance: "8000" },
  ],
  1: [
    { ...ETH, balance: "0.318", reserve: "0.002" },
    { ...WBTC, balance: "0.0105" },
    { ...USDC, balance: "0" },
  ],
  42161: [
    { ...ARB, balance: "1840.25" },
    { ...USDC, balance: "312.8" },
    { ...ETH, balance: "0.0441", reserve: "0.0002" },
  ],
}

const CONTACTS: KnownAddress[] = [
  { name: "Theo Lind", address: "0xD19A6e4b7f3052C8e1F0a4469BD7C382350E8f14" },
  { name: "Ledger", address: "0x4C1d7F0A92bE6358d1C04a97e2f35b8D6097A3E2" },
]

/** Stands in for an ENS lookup. */
async function resolveName(name: string) {
  await wait(600)
  return name === "theo.eth" ? CONTACTS[0].address : null
}

function feesOn(chainId: number): GasOption[] {
  // Ethereum itself costs far more than the networks built on it.
  const times = chainId === 1 ? 50 : 1
  return [
    { id: "slow", label: "Slow", feeUsd: 0.02 * times, gwei: 0.05 * times, eta: "~2 min" },
    { id: "standard", label: "Standard", feeUsd: 0.03 * times, gwei: 0.08 * times, eta: "~30 sec" },
    { id: "fast", label: "Fast", feeUsd: 0.05 * times, gwei: 0.12 * times, eta: "~10 sec" },
  ]
}

const SAMPLE_ACTIVITY: Activity[] = [
  { id: 1, chainId: 8453, title: "Swap 0.5 ETH for 1,706.28 USDC", hash: "0x6b1f04c2a97e5d38b0c14fe2" },
  { id: 2, chainId: 8453, title: "Send 120 USDC to Theo Lind", hash: "0x1e90d7b3f4c85a26e77103bd" },
  { id: 3, chainId: 8453, title: "Receive 48.2 LINK", hash: "0xc48a2f6e01b97d53a80e64f1" },
  { id: 4, chainId: 1, title: "Send 1.5 ETH to Ledger", hash: "0x9d02b85ce7f1364a50bd28e7" },
].map((item) => ({ ...item, status: "confirmed" as const, confirmations: CONFIRMATIONS }))

/** What the wallet did, newest first. Stands in for watching the chain: what's pending gains a confirmation at a time. */
function useActivity() {
  const [items, setItems] = React.useState(SAMPLE_ACTIVITY as Activity[])
  const pending = items.some((item) => item.status === "pending")

  React.useEffect(() => {
    if (!pending) return
    const timer = window.setInterval(() => {
      setItems((current) =>
        current.map((item) => {
          if (item.status !== "pending") return item
          return item.confirmations < CONFIRMATIONS
            ? { ...item, confirmations: item.confirmations + 1 }
            : { ...item, status: "confirmed" }
        })
      )
    }, 600)
    return () => window.clearInterval(timer)
  }, [pending])

  function add(chainId: number, title: string) {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    const hash = `0x${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
    setItems((current) => [
      { id: current.length + 1, chainId, title, hash, status: "pending", confirmations: 0 },
      ...current,
    ])
  }
  return [items, add] as const
}

const DAY = 86_400_000
/** How long each range is, what the balance was at its start, and how rough the way was. */
const SHAPES: Record<string, { days: number; from: number; swing: number }> = {
  "1D": { days: 1, from: 0.984, swing: 0.004 },
  "1W": { days: 7, from: 1.031, swing: 0.01 },
  "1M": { days: 30, from: 0.91, swing: 0.018 },
  "1Y": { days: 365, from: 0.42, swing: 0.045 },
}

/** The same walk every time for a range and a network, ending at `total`. */
function sampleHistory(range: string, seed: number, end: number, total: number): PricePoint[] {
  const { days, from, swing } = SHAPES[range]
  const steps = 160
  const drift = [0]
  for (let index = 1; index <= steps; index++) {
    const noise = Math.sin((index + days) * 12.9898 + seed) * 43758.5453
    drift.push(drift[index - 1] + (noise - Math.floor(noise) - 0.5) * swing)
  }
  return drift.map((value, index) => {
    const progress = index / steps
    const share = from + (1 - from) * progress + value - drift[steps] * progress
    return { time: end - days * DAY * (1 - progress), value: total * share }
  })
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
