"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import {
  compareAmounts,
  formatAmount,
  formatFiat,
  formatUnits,
  isZeroAmount,
  parseUnits,
  shortenAddress,
} from "@/registry/bips/lib/crypto-format"
import { AddressInput, type AddressDetails, type KnownAddress } from "@/registry/bips/ui/address-input"
import { AmountInput } from "@/registry/bips/ui/amount-input"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { GasSelector, type GasOption } from "@/registry/bips/ui/gas-selector"
import { HoldButton } from "@/registry/bips/ui/hold-button"
import { NetworkSelect, type Network } from "@/registry/bips/ui/network-select"
import { PriceChart, type PricePoint } from "@/registry/bips/ui/price-chart"
import { ReceiveCard } from "@/registry/bips/ui/receive-card"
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
/** What the dialog shows. A token's own view leads to swapping or sending it, and back. */
type View = "token" | "swap" | "receive" | "send" | "review" | "sent"

const ACTIONS: { value: Action; label: string }[] = [
  { value: "swap", label: "Swap" },
  { value: "send", label: "Send" },
  { value: "receive", label: "Receive" },
]

const CARD = "rounded-4xl border bg-card text-card-foreground shadow-sm"
/** A card that keeps its size on a wide screen: what doesn't fit scrolls inside it. */
const PANEL = cn(CARD, "flex min-h-0 min-w-0 flex-col p-3")
const SCROLL = "min-h-0 md:flex-1 lg:-mx-1 lg:overflow-y-auto lg:overscroll-contain lg:px-1 lg:[scrollbar-width:thin]"
const BUTTON =
  "touch-manipulation select-none outline-none transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97]"
const PRIMARY = "bg-primary text-primary-foreground hover:bg-primary/90"
const QUIET = "bg-muted hover:bg-muted-foreground/20"
/** The button at the bottom of a dialog. */
const WIDE = cn(
  "min-h-14 w-full cursor-pointer rounded-2xl px-4 py-2 text-base font-semibold aria-disabled:pointer-events-none aria-disabled:cursor-default",
  BUTTON
)

/**
 * A wallet: the balance over time, what it holds and how it is spread, and what it did. On a wide screen it
 * fills the window and its panels scroll by themselves. Everything there is to do opens in a dialog.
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
  // Kept here, so another network's balance opens on the same range.
  const [range, setRange] = React.useState(RANGES[0].id)
  const [switching, setSwitching] = React.useState(false)
  // What the dialog starts with. A new `run` starts it afresh.
  const [dialog, setDialog] = React.useState<DialogState>({ open: false, view: "swap", used: false, run: 0 })
  const tokensTitle = React.useRef<HTMLHeadingElement>(null)

  const network = networks.find((option) => option.id === chainId) ?? networks[0]
  const holdings = wallet[chainId] ?? []
  /** The same task again goes on where it was left, unless it was finished. */
  const show = (view: View, token?: string) =>
    setDialog((last) => {
      const resumed = last.view === view && last.token === token && !last.used
      return { open: true, view, token, used: false, run: resumed ? last.run : last.run + 1 }
    })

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

  /** Done with: the next time the dialog opens, it starts over. */
  const finish = () => setDialog((current) => ({ ...current, used: true }))

  const listed = React.useMemo(
    () =>
      (wallet[chainId] ?? []).map((token) => ({
        ...token,
        history:
          token.usdPrice === undefined
            ? undefined
            : sampleHistory("1D", seedOf(token.symbol), 0, token.usdPrice, token.change24h)
                // As many points as a line this small can show.
                .filter((_, index) => index % 5 === 0)
                .map(({ value }) => value),
      })),
    [wallet, chainId]
  )

  return (
    <main
      {...props}
      className={cn(
        "flex min-h-dvh flex-col bg-background text-foreground lg:h-dvh lg:min-h-[45rem] lg:min-w-0",
        className
      )}
    >
      <h1 className="sr-only">Wallet</h1>
      <header className="mx-auto flex w-full max-w-[96rem] shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-3 sm:px-6 lg:pt-4">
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

      <div
        // What is on the screen is the old network's: nothing can be started from it meanwhile.
        inert={switching}
        className={cn(
          "mx-auto grid w-full max-w-[96rem] flex-1 grid-cols-1 gap-3 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-opacity duration-200 sm:px-6 md:grid-cols-2 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-[minmax(19rem,1fr)_minmax(0,23.5rem)]",
          switching && "opacity-60"
        )}
      >
        <section aria-label="Balance" className={cn(CARD, "relative flex min-h-0 flex-col p-5 md:max-lg:col-span-2")}>
          <Balance
            key={chainId}
            chainId={chainId}
            network={network}
            tokens={holdings}
            range={range}
            onRangeChange={setRange}
          />
          <div className="mt-4 flex flex-wrap gap-2 md:absolute md:end-5 md:top-5 md:mt-0">
            {ACTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-haspopup="dialog"
                onClick={() => show(value)}
                className={cn(
                  "inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-4xl ps-3 pe-4 text-sm font-semibold md:min-h-10",
                  BUTTON,
                  value === "swap" ? PRIMARY : QUIET
                )}
              >
                <ActionIcon action={value} />
                {label}
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="wallet-tokens" className={PANEL}>
          <h2
            ref={tokensTitle}
            id="wallet-tokens"
            tabIndex={-1}
            className="px-2 pt-1 pb-2 text-base font-semibold outline-none"
          >
            Tokens
          </h2>
          <TokenBalances
            key={chainId}
            tokens={listed}
            showTotal={false}
            onTokenClick={(token) => show("token", tokenKey(token))}
            className={SCROLL}
          />
        </section>

        <section aria-labelledby="wallet-activity" className={cn(PANEL, "lg:col-start-2 lg:row-span-2 lg:row-start-1")}>
          <h2 id="wallet-activity" className="px-2 pt-1 pb-2 text-base font-semibold">
            Activity
          </h2>
          <ActivityList items={activity.filter((item) => item.chainId === chainId)} className={SCROLL} />
        </section>
      </div>

      <WalletDialog
        key={dialog.run}
        open={dialog.open}
        onDismiss={() => setDialog((current) => ({ ...current, open: false }))}
        start={dialog.view}
        startToken={dialog.token}
        returnFocus={tokensTitle}
        tokens={holdings}
        network={network}
        contacts={contacts}
        address={address}
        name={name}
        latest={activity[0]}
        onSwap={async (from, amountIn, to, amountOut) => {
          // Send the transaction here, and resolve once the network has it.
          await wait(1200)
          settle([from, amountIn], [to, amountOut])
          finish()
          addActivity({
            chainId,
            title: `Swap ${from.symbol} for ${to.symbol}`,
            amount: `+${formatAmount(amountOut)} ${to.symbol}`,
          })
        }}
        onSend={async (token, amount, to) => {
          await wait(1200)
          settle([token, amount])
          finish()
          addActivity({ chainId, title: `Send to ${to}`, amount: `-${formatAmount(amount)} ${token.symbol}` })
        }}
      />
    </main>
  )
}

interface DialogState {
  open: boolean
  view: View
  /** The token it is about. */
  token?: string
  /** Something was sent or swapped with it. */
  used: boolean
  run: number
}

interface WalletDialogProps {
  open: boolean
  onDismiss: () => void
  /** The view it opens on, and the token it is about. */
  start: View
  startToken?: string
  returnFocus: React.RefObject<HTMLElement | null>
  tokens: WalletToken[]
  network: Network
  contacts: KnownAddress[]
  address: string
  name: string
  /** What the wallet did last: the receipt follows it. */
  latest: Activity
  onSwap: (from: WalletToken, amountIn: string, to: WalletToken, amountOut: string) => Promise<void>
  onSend: (token: WalletToken, amount: string, to: string) => Promise<void>
}

/** Everything there is to do with the wallet. The views of one task share a height, so none of them moves the next. */
function WalletDialog({
  open,
  onDismiss,
  start,
  startToken,
  returnFocus,
  tokens,
  network,
  contacts,
  address,
  name,
  latest,
  onSwap,
  onSend,
}: WalletDialogProps) {
  const [view, setView] = React.useState(start)
  const [busy, setBusy] = React.useState(false)
  const [picked, setPicked] = React.useState(startToken)
  const [amount, setAmount] = React.useState("")
  const [recipient, setRecipient] = React.useState("")
  const [details, setDetails] = React.useState<AddressDetails>()
  const [speed, setSpeed] = React.useState("standard")
  const closing = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(closing.current), [])

  const held = tokens.filter((token) => !isZeroAmount(token.balance))
  const token = held.find((option) => tokenKey(option) === picked) ?? held[0]
  const hasAmount = amount !== "" && !isZeroAmount(amount)
  const tooMuch = hasAmount && token !== undefined && compareAmounts(amount, token.balance) > 0
  const to = details?.status === "valid" ? details.address : undefined
  const toName = details?.known?.name ?? details?.name ?? (to && shortenAddress(to))
  const ready = hasAmount && !tooMuch && to !== undefined

  const titles: Record<View, React.ReactNode> = {
    token: token?.name ?? token?.symbol,
    swap: "Swap",
    receive: `Receive on ${network.name}`,
    send: "Send",
    review: "Check and send",
    sent: latest.status === "confirmed" ? "It's there" : "On its way",
  }
  const back = view === "review" ? "send" : view !== start && view !== "sent" ? start : undefined

  return (
    <FlowDialog
      open={open}
      onOpenChange={onDismiss}
      title={titles[view]}
      step={view}
      onBack={back && (() => setView(back))}
      busy={busy}
      returnFocus={returnFocus}
      // Swapping and receiving are one step each when they are what it opened on.
      className={start === "receive" || start === "swap" ? undefined : "min-h-[33rem]"}
    >
      {view === "token" && token && (
        <TokenView token={token} onSwap={() => setView("swap")} onSend={() => setView("send")} />
      )}

      {view === "swap" && (
        <SwapWidget
          title={null}
          tokens={tokens.filter((option) => option.usdPrice !== undefined)}
          defaultFrom={picked}
          onSwap={async ({ from, to: into, amountIn, quote }) => {
            setBusy(true)
            try {
              await onSwap(from as WalletToken, amountIn, into as WalletToken, quote.amountOut)
              // Long enough to read that it went through. Activity follows it from here.
              closing.current = window.setTimeout(onDismiss, 1100)
            } finally {
              setBusy(false)
            }
          }}
          className="max-w-none flex-1 border-0 bg-transparent p-0 shadow-none"
        />
      )}

      {view === "receive" && (
        <ReceiveCard
          address={address}
          name={name}
          network={network}
          className="mx-auto border-0 bg-transparent p-0 shadow-none"
        />
      )}

      {view === "send" &&
        (token === undefined ? (
          <p className="m-auto text-center text-sm text-muted-foreground">Nothing to send on {network.name} yet.</p>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (ready) setView("review")
            }}
            className="flex flex-1 flex-col gap-2"
          >
            <AmountInput data-autofocus token={token} value={amount} onValueChange={setAmount} label="You send">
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
              self={address}
            />
            <button
              type="submit"
              aria-disabled={!ready || undefined}
              className={cn(WIDE, "mt-auto", ready ? PRIMARY : "bg-muted text-muted-foreground")}
            >
              {!hasAmount
                ? "Enter an amount"
                : tooMuch
                  ? `Not enough ${token.symbol}`
                  : !to
                    ? "Enter a recipient"
                    : "Continue"}
            </button>
          </form>
        ))}

      {view === "review" && token && to && (
        <>
          <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-4">
            <TokenIcon token={token} size={44} />
            <div className="min-w-0">
              <div className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums">
                {formatAmount(amount)} {token.symbol}
              </div>
              {token.usdPrice !== undefined && (
                <div className="text-sm text-muted-foreground tabular-nums">
                  {formatFiat(Number(amount) * token.usdPrice)}
                </div>
              )}
            </div>
          </div>
          <dl className="mt-4 mb-5 space-y-3 px-1 text-sm">
            <div>
              <dt className="text-muted-foreground">To {toName !== shortenAddress(to) && toName}</dt>
              {/* All of it: this is where the money goes, whatever the name says. */}
              <dd dir="ltr" className="mt-0.5 font-mono text-[0.8125rem] leading-5 break-all">
                {to}
              </dd>
              {details?.lookalike && (
                <dd className="mt-0.5 font-medium text-negative">
                  Not {details.lookalike.name}&apos;s address: the middle is different.
                </dd>
              )}
            </div>
            <div className="flex flex-wrap justify-between gap-x-4">
              <dt className="text-muted-foreground">Network</dt>
              <dd className="font-medium">{network.name}</dd>
            </div>
          </dl>
          <div inert={busy} className={cn("transition-opacity duration-200", busy && "opacity-60")}>
            <div className="mb-2 px-1 text-sm text-muted-foreground">Network fee</div>
            <GasSelector options={feesOn(network.id)} value={speed} onValueChange={setSpeed} />
          </div>
          <HoldButton
            // The address looks like a known one and isn't: it says so above, and the button looks the part.
            tone={details?.lookalike ? "danger" : "default"}
            className="mt-auto"
            doneLabel="Sent"
            errorSide="top"
            onConfirm={async () => {
              setBusy(true)
              try {
                await onSend(token, amount, toName ?? "")
                setView("sent")
              } finally {
                setBusy(false)
              }
            }}
          >
            Hold to send
          </HoldButton>
        </>
      )}

      {view === "sent" && token && (
        <>
          <div className="m-auto flex w-full flex-col items-center py-6 text-center">
            <TokenIcon token={token} size={64} />
            <p className="mt-5 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums">
              {formatAmount(amount)} {token.symbol}
            </p>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">
              To {toName} on {network.name}
            </p>
            <TxStatus
              status={latest.status}
              title={latest.status === "confirmed" ? "It's final" : "Waiting to be final"}
              hash={latest.hash}
              confirmations={latest.confirmations}
              requiredConfirmations={CONFIRMATIONS}
              className="mt-8 border-0 bg-muted/60 text-start shadow-none"
            />
          </div>
          <button type="button" onClick={onDismiss} className={cn(WIDE, QUIET)}>
            Done
          </button>
        </>
      )}
    </FlowDialog>
  )
}

/** One token: its price over time, how much of it there is, and what can be done with it. */
function TokenView({ token, onSwap, onSend }: { token: WalletToken; onSwap: () => void; onSend: () => void }) {
  const [range, setRange] = React.useState(RANGES[0].id)
  const [openedAt] = React.useState(() => Date.now())
  const data = React.useMemo(
    () =>
      token.usdPrice === undefined
        ? []
        : sampleHistory(range, seedOf(token.symbol), openedAt, token.usdPrice, token.change24h),
    [token, range, openedAt]
  )
  const worth = token.usdPrice === undefined ? undefined : Number(token.balance) * token.usdPrice
  return (
    <>
      <PriceChart
        label={token.symbol}
        data={data}
        ranges={token.usdPrice === undefined ? undefined : RANGES}
        range={range}
        onRangeChange={setRange}
        plotClassName="h-36"
        emptyMessage="Nobody trades this one. Tokens you didn't ask for are often a trap: don't follow their links."
      />
      <div className="my-4 flex items-center gap-3 rounded-2xl bg-muted/60 p-3.5">
        <TokenIcon token={token} size={36} />
        <div className="min-w-0 flex-1 text-sm">
          <div className="text-muted-foreground">You hold</div>
          <div className="font-medium [overflow-wrap:anywhere] tabular-nums">
            {formatAmount(token.balance)} {token.symbol}
          </div>
        </div>
        {worth !== undefined && <div className="font-semibold tabular-nums">{formatFiat(worth)}</div>}
      </div>
      <div className="mt-auto flex gap-2">
        {token.usdPrice !== undefined && (
          <button type="button" onClick={onSwap} className={cn(WIDE, PRIMARY)}>
            Swap
          </button>
        )}
        <button type="button" onClick={onSend} className={cn(WIDE, QUIET)}>
          Send
        </button>
      </div>
    </>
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
  // What the tokens held now were worth on the way here: sending some of them away isn't a loss.
  const data = React.useMemo(
    () => (openedAt === undefined ? [] : sampleHistory(range, chainId, openedAt, total)),
    [range, chainId, openedAt, total]
  )

  return (
    <PriceChart
      label={`Balance on ${network.name}`}
      data={data}
      loading={openedAt === undefined}
      ranges={RANGES}
      range={range}
      onRangeChange={onRangeChange}
      className="flex min-h-0 flex-1 flex-col"
      plotClassName="h-44 md:h-60 lg:h-auto lg:min-h-0 lg:flex-1"
    />
  )
}

interface Activity {
  id: number
  chainId: number
  title: string
  /** What it brought in or took out: "+1,706.28 USDC". */
  amount: string
  when: string
  status: TxState
  confirmations: number
  hash: string
}

const CONFIRMATIONS = 12

function ActivityList({ items, className }: { items: Activity[]; className?: string }) {
  if (items.length === 0)
    return (
      <p className={cn("grid place-items-center px-2 py-8 text-center text-sm text-muted-foreground", className)}>
        Nothing on this network yet.
      </p>
    )
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center gap-x-3 pe-2">
          <TxStatus
            status={item.status}
            title={item.title}
            hash={item.hash}
            confirmations={item.confirmations}
            requiredConfirmations={CONFIRMATIONS}
            error="Price moved more than your slippage"
            className="min-w-0 flex-1 basis-44 rounded-xl border-0 bg-transparent px-2 py-2 shadow-none"
          />
          <div className="ms-auto text-end text-sm tabular-nums">
            <div className={cn("font-medium", item.amount.startsWith("+") && "text-positive")}>
              <bdi>{item.amount}</bdi>
            </div>
            <div className="text-xs leading-5 text-muted-foreground">{item.when}</div>
          </div>
        </li>
      ))}
    </ul>
  )
}

const ICON = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.25,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const

function ActionIcon({ action }: { action: Action }) {
  return (
    <svg {...ICON} className="size-4 shrink-0">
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
    // An airdrop nobody asked for: no price, so it waits with the small balances.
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

const SAMPLE_ACTIVITY: Activity[] = (
  [
    [8453, "Swap ETH for USDC", "+1,706.28 USDC", "2 h ago", "0x6b1f04c2a97e5d38b0c14fe2"],
    [8453, "Send to Theo Lind", "-120 USDC", "Yesterday", "0x1e90d7b3f4c85a26e77103bd"],
    [8453, "Receive from Coinbase", "+48.2 LINK", "Yesterday", "0xc48a2f6e01b97d53a80e64f1"],
    [8453, "Swap USDC for UNI", "+61.75 UNI", "3 days ago", "0x72e1b05dc9f3486ab7d20c9e"],
    [8453, "Swap UNI for WBTC", "", "3 days ago", "0x2f5cd19e8b04a7613ed5907c", "failed"],
    [8453, "Swap UNI for USDC", "+598.10 USDC", "3 days ago", "0xa80b3e64c7d2951f0e4b8d36"],
    [8453, "Receive from mara.base", "+0.75 ETH", "Last week", "0x59d4c70ab16e8f32d05b91ce"],
    [8453, "Send to Ledger", "-0.2 ETH", "Last week", "0xe37a05bd4c9812f6a4d03b7e"],
    [8453, "Swap ETH for WBTC", "+0.0421 WBTC", "2 weeks ago", "0x08c6f1a5e92d37b40cd65e1f"],
    [8453, "Receive from Coinbase", "+2,000 USDC", "2 weeks ago", "0xb1e740c8d65f0a932b7ce814"],
    [8453, "Send to Theo Lind", "-45 USDC", "3 weeks ago", "0x4d92ba0e76f1c358e09a3d75"],
    [8453, "Receive from Coinbase", "+1.9 ETH", "Last month", "0x9ec13f80b5a4d267f10e8c42"],
    [1, "Send to Ledger", "-1.5 ETH", "Last week", "0x9d02b85ce7f1364a50bd28e7"],
    [1, "Receive from Coinbase", "+0.0105 WBTC", "Last month", "0x37f4e0a9c1d85b6207be943d"],
    [42161, "Swap ETH for ARB", "+1,840.25 ARB", "Last week", "0xc50d8b72e4a1f9360b7d25ea"],
  ] as [number, string, string, string, string, TxState?][]
).map(([chainId, title, amount, when, hash, status = "confirmed"], index) => ({
  id: index + 1,
  chainId,
  title,
  amount,
  when,
  hash,
  status,
  confirmations: CONFIRMATIONS,
}))

/** What the wallet did, newest first. Stands in for watching the chain: what's pending gains a confirmation at a time. */
function useActivity() {
  const [items, setItems] = React.useState(SAMPLE_ACTIVITY)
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

  function add(entry: Pick<Activity, "chainId" | "title" | "amount">) {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    const hash = `0x${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
    setItems((current) => [
      { ...entry, id: current.length + 1, when: "Just now", hash, status: "pending", confirmations: 0 },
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

const seedOf = (text: string) => Array.from(text).reduce((sum, letter) => sum + letter.charCodeAt(0), 0)

/** The same walk every time for a range and a seed, ending at `total`. `change` is what its last day made, in percent. */
function sampleHistory(range: string, seed: number, end: number, total: number, change?: number): PricePoint[] {
  const { days, swing } = SHAPES[range]
  const from = days === 1 && change !== undefined ? 1 / (1 + change / 100) : SHAPES[range].from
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
