import Link from "next/link"

import { HeroShowcase } from "@/components/site/hero-showcase"
import { InstallCommand } from "@/components/site/install-command"
import { PageCard } from "@/components/site/page-card"
import { GrowingBalance } from "@/components/site/principle-visuals"
import { DOCS } from "@/content/docs"
import { PAGE_DOCS } from "@/content/pages"
import AddressInputDemo from "@/demos/address-input-demo"
import AllocationBarDemo from "@/demos/allocation-bar-demo"
import AmountInputDemo from "@/demos/amount-input-demo"
import ApproveButtonDemo from "@/demos/approve-button-demo"
import CardBrandIconDemo from "@/demos/card-brand-icon-demo"
import CardInputDemo from "@/demos/card-input-demo"
import CashFlowChartDemo from "@/demos/cash-flow-chart-demo"
import ChatActivityDemo from "@/demos/chat-activity-demo"
import ChatInputDemo from "@/demos/chat-input-demo"
import ChatMessageDemo from "@/demos/chat-message-demo"
import ChatSuggestionsDemo from "@/demos/chat-suggestions-demo"
import ChatThreadDemo from "@/demos/chat-thread-demo"
import CodeInputDemo from "@/demos/code-input-demo"
import ConfirmCardDemo from "@/demos/confirm-card-demo"
import CurrencyConverterDemo from "@/demos/currency-converter-demo"
import CurrencySelectDemo from "@/demos/currency-select-demo"
import FlowDialogDemo from "@/demos/flow-dialog-demo"
import GasSelectorDemo from "@/demos/gas-selector-demo"
import HealthFactorDemo from "@/demos/health-factor-demo"
import HoldButtonDemo from "@/demos/hold-button-demo"
import IbanInputDemo from "@/demos/iban-input-demo"
import LeverageSliderDemo from "@/demos/leverage-slider-demo"
import MiniChartDemo from "@/demos/mini-chart-demo"
import MoneyInputDemo from "@/demos/money-input-demo"
import NetworkSelectDemo from "@/demos/network-select-demo"
import OrderBookDemo from "@/demos/order-book-demo"
import PaymentCardDemo from "@/demos/payment-card-demo"
import PaymentMethodSelectDemo from "@/demos/payment-method-select-demo"
import PaymentSummaryDemo from "@/demos/payment-summary-demo"
import PositionCardDemo from "@/demos/position-card-demo"
import PriceChartDemo from "@/demos/price-chart-demo"
import ReceiveCardDemo from "@/demos/receive-card-demo"
import RollingNumberDemo from "@/demos/rolling-number-demo"
import SegmentedControlDemo from "@/demos/segmented-control-demo"
import SlippageSettingsDemo from "@/demos/slippage-settings-demo"
import SpendingLimitDemo from "@/demos/spending-limit-demo"
import TokenBalancesDemo from "@/demos/token-balances-demo"
import TokenIconDemo from "@/demos/token-icon-demo"
import TokenSelectDemo from "@/demos/token-select-demo"
import TransactionListDemo from "@/demos/transaction-list-demo"
import TransferTrackerDemo from "@/demos/transfer-tracker-demo"
import TxStatusDemo from "@/demos/tx-status-demo"
import VestingScheduleDemo from "@/demos/vesting-schedule-demo"
import WalletAddressDemo from "@/demos/wallet-address-demo"
import WalletPickerDemo from "@/demos/wallet-picker-demo"
import { getItem } from "@/lib/registry"
import { THEMES } from "@/lib/themes"
import { cn } from "@/lib/utils"
import { formatAmount, formatFiat } from "@/registry/bips/lib/crypto-format"

const PROMISES = ["Exact amounts", "Calm motion", "Source you own"]

// Real output of the formatting helpers, computed when the page is built.
const EXACT = [
  { input: '"1234.9999999"', output: formatAmount("1234.9999999") },
  { input: '"0.0000000042"', output: formatAmount("0.0000000042") },
  { input: "0.004 USD", output: formatFiat(0.004) },
]

function groupCount(group: string) {
  return DOCS.filter((doc) => doc.group === group).length
}

export default function Home() {
  const count = DOCS.filter((doc) => doc.group !== "Utilities").length

  return (
    <main id="content" className="overflow-x-clip">
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-12 text-center sm:px-6 sm:pt-24 sm:pb-16">
        <Link
          href="/components"
          className="inline-flex items-center gap-2 rounded-4xl border bg-card py-1 pr-2.5 pl-3 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:text-foreground"
        >
          <span className="size-1.5 rounded-full bg-positive" />
          {count} components, free to copy
          <span aria-hidden>→</span>
        </Link>
        {/* Three lines on a phone in every font, so a theme picked below doesn't move under the finger. */}
        <h1 className="mx-auto mt-6 max-w-3xl content-center text-[2.5rem] leading-[1.05] font-semibold tracking-tight text-balance max-sm:min-h-[3lh] sm:text-6xl">
          Fintech components <span className="text-muted-foreground">that feel right.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-3xl text-base text-balance text-muted-foreground sm:text-lg">
          Swaps, wallets, cards, payments and a chat that can act, for React. Install one with the shadcn CLI and the
          source is yours.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/components"
            className="inline-flex h-11 items-center rounded-4xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-primary/90 active:scale-[0.97]"
          >
            Browse components
          </Link>
          <Link
            href="/docs/installation"
            className="inline-flex h-11 items-center gap-1.5 rounded-4xl border bg-card px-5 text-sm font-semibold transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]"
          >
            Installation
          </Link>
        </div>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-3.5 gap-y-2 text-[13px] text-muted-foreground sm:gap-x-5 sm:text-sm">
          {PROMISES.map((promise) => (
            <li key={promise} className="inline-flex items-center gap-1.5">
              <CheckIcon />
              {promise}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Live example" className="px-4 sm:px-6">
        <HeroShowcase themes={THEMES} />
      </section>

      <section aria-labelledby="pages-heading" className="mx-auto mt-24 max-w-6xl px-4 sm:mt-32 sm:px-6">
        <SectionHeading
          id="pages-heading"
          eyebrow={`Pages · ${PAGE_DOCS.length} to start from`}
          title="Whole screens, working end to end."
          href="/pages"
          linkLabel="All pages"
        />
        <div className="grid gap-4 md:grid-cols-2">
          {PAGE_DOCS.slice(0, 2).map((page) => (
            <PageCard key={page.slug} slug={page.slug} />
          ))}
        </div>
      </section>

      <section aria-labelledby="crypto-heading" className="mx-auto mt-24 max-w-6xl px-4 sm:mt-32 sm:px-6">
        <SectionHeading
          id="crypto-heading"
          eyebrow={`Crypto · ${groupCount("Crypto")} components`}
          title="Everything between a wallet and a confirmed swap."
          href="/components#crypto"
          linkLabel="All crypto"
        />
        {/* The swap widget's tile is the showcase above. */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Tile slug="price-chart">
            <PriceChartDemo />
          </Tile>
          <Tile slug="position-card">
            <PositionCardDemo />
          </Tile>
          <Tile slug="approve-button">
            <ApproveButtonDemo />
          </Tile>
          <Tile slug="health-factor">
            <HealthFactorDemo />
          </Tile>
          <Tile slug="amount-input">
            <AmountInputDemo />
          </Tile>
          <Tile slug="mini-chart">
            <MiniChartDemo />
          </Tile>
          <Tile slug="leverage-slider">
            <LeverageSliderDemo />
          </Tile>
          <Tile slug="vesting-schedule">
            <VestingScheduleDemo />
          </Tile>
          <Tile slug="allocation-bar">
            <AllocationBarDemo />
          </Tile>
          <div className="grid gap-4">
            <Tile slug="tx-status">
              <TxStatusDemo />
            </Tile>
            <Tile slug="gas-selector">
              <GasSelectorDemo />
            </Tile>
          </div>
          <Tile slug="token-balances">
            <TokenBalancesDemo />
          </Tile>
          <Tile slug="wallet-picker">
            <WalletPickerDemo />
          </Tile>
          <div className="grid gap-4">
            <Tile slug="rolling-number">
              <RollingNumberDemo />
            </Tile>
            <Tile slug="network-select">
              <NetworkSelectDemo />
            </Tile>
          </div>
          <Tile slug="receive-card">
            <ReceiveCardDemo />
          </Tile>
          <Tile slug="order-book">
            <OrderBookDemo />
          </Tile>
          <div className="grid gap-4">
            <Tile slug="address-input">
              <AddressInputDemo />
            </Tile>
            <Tile slug="slippage-settings">
              <SlippageSettingsDemo />
            </Tile>
          </div>
          <Tile slug="segmented-control">
            <SegmentedControlDemo />
          </Tile>
          <Tile slug="token-icon">
            <TokenIconDemo />
          </Tile>
          <Tile slug="wallet-address">
            <WalletAddressDemo />
          </Tile>
          <Tile slug="token-select">
            <TokenSelectDemo />
          </Tile>
        </div>
      </section>

      <section aria-labelledby="payments-heading" className="mx-auto mt-24 max-w-6xl px-4 sm:mt-32 sm:px-6">
        <SectionHeading
          id="payments-heading"
          eyebrow={`Payments · ${groupCount("Payments")} components`}
          title="Cards, transfers and the statement after."
          href="/components#payments"
          linkLabel="All payments"
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Tile slug="payment-card">
            <PaymentCardDemo />
          </Tile>
          <Tile slug="card-input">
            <CardInputDemo />
          </Tile>
          <Tile slug="currency-converter">
            <CurrencyConverterDemo />
          </Tile>
          <Tile slug="payment-method-select">
            <PaymentMethodSelectDemo />
          </Tile>
          <Tile slug="transaction-list">
            <TransactionListDemo />
          </Tile>
          <div className="grid gap-4">
            <Tile slug="iban-input">
              <IbanInputDemo />
            </Tile>
            <Tile slug="code-input">
              <CodeInputDemo />
            </Tile>
          </div>
          <Tile slug="cash-flow-chart">
            <CashFlowChartDemo />
          </Tile>
          <Tile slug="transfer-tracker">
            <TransferTrackerDemo />
          </Tile>
          <Tile slug="payment-summary">
            <PaymentSummaryDemo />
          </Tile>
          <div className="grid gap-4">
            <Tile slug="flow-dialog">
              <FlowDialogDemo />
            </Tile>
            <Tile slug="hold-button">
              <HoldButtonDemo />
            </Tile>
          </div>
          <Tile slug="money-input">
            <MoneyInputDemo />
          </Tile>
          <Tile slug="spending-limit">
            <SpendingLimitDemo />
          </Tile>
          <Tile slug="currency-select">
            <CurrencySelectDemo />
          </Tile>
          <Tile slug="card-brand-icon">
            <CardBrandIconDemo />
          </Tile>
        </div>
      </section>

      <section aria-labelledby="assistant-heading" className="mx-auto mt-24 max-w-6xl px-4 sm:mt-32 sm:px-6">
        <SectionHeading
          id="assistant-heading"
          eyebrow={`Assistant · ${groupCount("Assistant")} components`}
          title="Ask for it, say yes, and it's done."
          href="/components#assistant"
          linkLabel="All assistant"
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Tile slug="chat-thread">
            <ChatThreadDemo />
          </Tile>
          <div className="grid gap-4">
            <Tile slug="confirm-card">
              <ConfirmCardDemo />
            </Tile>
            <Tile slug="chat-input">
              <ChatInputDemo />
            </Tile>
          </div>
          <Tile slug="chat-message">
            <ChatMessageDemo />
          </Tile>
          <div className="grid gap-4">
            <Tile slug="chat-suggestions">
              <ChatSuggestionsDemo />
            </Tile>
            <Tile slug="chat-activity">
              <ChatActivityDemo />
            </Tile>
          </div>
        </div>
      </section>

      <section aria-labelledby="why-heading" className="mx-auto mt-24 max-w-6xl px-4 sm:mt-32 sm:px-6">
        <SectionHeading id="why-heading" eyebrow="Why BipsUI" title="Built for money on screen." />
        <div className="grid gap-4 md:grid-cols-3">
          <Principle
            title="Exact amounts"
            body="Balances travel as decimal strings and bigints, never floats. Extra digits are cut, never rounded up, and dust never reads as zero."
            visual={
              <dl className="w-full max-w-64 divide-y rounded-2xl border bg-card text-sm shadow-sm">
                {EXACT.map((row) => (
                  <div key={row.input} className="flex items-center justify-between gap-3 px-3.5 py-2">
                    <dt className="truncate font-mono text-xs text-muted-foreground">{row.input}</dt>
                    <dd className="font-medium tabular-nums">{row.output}</dd>
                  </div>
                ))}
              </dl>
            }
          />
          <Principle
            title="Motion with a reason"
            body="Digits roll, bars fill, checks draw themselves. Keyboard actions skip the show, and reduced motion is respected."
            visual={<GrowingBalance />}
          />
          <Principle
            title="Source you own"
            body="The CLI writes plain files into your project: Tailwind classes and shadcn tokens, so they pick up your theme on day one."
            visual={
              <div className="w-full max-w-60 rounded-2xl border bg-card p-3 font-mono text-xs shadow-sm">
                <FileRow depth={0} folder name="components/ui" />
                <FileRow depth={1} name="swap-widget.tsx" highlight />
                <FileRow depth={1} name="token-select.tsx" />
                <FileRow depth={0} folder name="lib" />
                <FileRow depth={1} name="crypto-format.ts" />
              </div>
            }
          />
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 pb-24 sm:mt-32 sm:px-6 sm:pb-32">
        <div className="rounded-3xl border bg-card px-5 py-12 text-center sm:px-10 sm:py-16">
          <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">Add your first component</h2>
          <p className="mx-auto mt-3 max-w-md text-pretty text-muted-foreground">
            One command copies it into your project, with the pieces it builds on.
          </p>
          <InstallCommand args="add @bipsui/swap-widget" className="mx-auto mt-8 max-w-md text-left" />
          <p className="mt-5 text-sm text-muted-foreground">
            First time with BipsUI?{" "}
            <Link href="/docs/installation" className="font-medium text-foreground underline underline-offset-4">
              Add the registry
            </Link>{" "}
            to <code className="font-mono text-[13px]">components.json</code> first.
          </p>
        </div>
      </section>
    </main>
  )
}

function SectionHeading({
  id,
  eyebrow,
  title,
  href,
  linkLabel,
}: {
  id: string
  eyebrow: string
  title: string
  href?: string
  linkLabel?: string
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <p className="text-sm text-muted-foreground">{eyebrow}</p>
        <h2 id={id} className="mt-1.5 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {title}
        </h2>
      </div>
      {href && (
        <Link
          href={href}
          className="inline-flex h-9 items-center gap-1 rounded-4xl border bg-card px-4 text-sm font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]"
        >
          {linkLabel}
          <span aria-hidden className="text-muted-foreground">
            →
          </span>
        </Link>
      )}
    </div>
  )
}

/** A live demo on the dotted canvas, with the component's name and a link to its docs. */
function Tile({ slug, children }: { slug: string; children: React.ReactNode }) {
  const title = getItem(slug)?.title ?? slug
  return (
    <article className="preview-canvas relative flex flex-col rounded-3xl border bg-card/60">
      <div className="flex items-center justify-between px-5 pt-4">
        <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
        <Link
          href={`/components/${slug}`}
          className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          aria-label={`${title} docs`}
        >
          Docs →
        </Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">{children}</div>
    </article>
  )
}

function Principle({ title, body, visual }: { title: string; body: string; visual: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-3xl border bg-card">
      <div className="preview-canvas flex h-48 items-center justify-center rounded-t-3xl border-b px-4">{visual}</div>
      <div className="px-5 pt-4 pb-5">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1.5 text-sm leading-6 text-pretty text-muted-foreground">{body}</p>
      </div>
    </div>
  )
}

function FileRow({
  name,
  depth,
  folder = false,
  highlight = false,
}: {
  name: string
  depth: number
  folder?: boolean
  highlight?: boolean
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md px-2 py-1",
        depth > 0 && "ml-4",
        highlight ? "bg-accent text-foreground" : "text-muted-foreground"
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 shrink-0 rounded-full", folder ? "bg-muted-foreground/50" : "bg-positive")}
      />
      {name}
    </div>
  )
}

function CheckIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3.5 text-positive"
    >
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  )
}
