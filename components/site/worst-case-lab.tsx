"use client"

import * as React from "react"

import AddressInputWorstCase from "@/components/site/worst-case/address-input"
import AllocationBarWorstCase from "@/components/site/worst-case/allocation-bar"
import CashFlowChartWorstCase from "@/components/site/worst-case/cash-flow-chart"
import ChatWorstCase from "@/components/site/worst-case/chat"
import CurrencyConverterWorstCase from "@/components/site/worst-case/currency-converter"
import FlowDialogWorstCase from "@/components/site/worst-case/flow-dialog"
import HoldButtonWorstCase from "@/components/site/worst-case/hold-button"
import MoneyInputWorstCase from "@/components/site/worst-case/money-input"
import OrderBookWorstCase from "@/components/site/worst-case/order-book"
import PaymentMethodSelectWorstCase from "@/components/site/worst-case/payment-method-select"
import PaymentSummaryWorstCase from "@/components/site/worst-case/payment-summary"
import PositionCardWorstCase from "@/components/site/worst-case/position-card"
import PriceChartWorstCase from "@/components/site/worst-case/price-chart"
import ReceiveCardWorstCase from "@/components/site/worst-case/receive-card"
import SegmentedControlWorstCase from "@/components/site/worst-case/segmented-control"
import SpendingLimitWorstCase from "@/components/site/worst-case/spending-limit"
import TransferTrackerWorstCase from "@/components/site/worst-case/transfer-tracker"
import VestingScheduleWorstCase from "@/components/site/worst-case/vesting-schedule"
import WalletPickerWorstCase from "@/components/site/worst-case/wallet-picker"
import AddressInputDemo from "@/demos/address-input-demo"
import AllocationBarDemo from "@/demos/allocation-bar-demo"
import CardInputDemo from "@/demos/card-input-demo"
import CashFlowChartDemo from "@/demos/cash-flow-chart-demo"
import ChatThreadDemo from "@/demos/chat-thread-demo"
import CodeInputDemo from "@/demos/code-input-demo"
import CurrencyConverterDemo from "@/demos/currency-converter-demo"
import FlowDialogDemo from "@/demos/flow-dialog-demo"
import HealthFactorDemo from "@/demos/health-factor-demo"
import HoldButtonDemo from "@/demos/hold-button-demo"
import IbanInputDemo from "@/demos/iban-input-demo"
import MiniChartDemo from "@/demos/mini-chart-demo"
import MoneyInputDemo from "@/demos/money-input-demo"
import OrderBookDemo from "@/demos/order-book-demo"
import PaymentCardDemo from "@/demos/payment-card-demo"
import PaymentMethodSelectDemo from "@/demos/payment-method-select-demo"
import PaymentSummaryDemo from "@/demos/payment-summary-demo"
import PositionCardDemo from "@/demos/position-card-demo"
import PriceChartDemo from "@/demos/price-chart-demo"
import ReceiveCardDemo from "@/demos/receive-card-demo"
import SegmentedControlDemo from "@/demos/segmented-control-demo"
import SpendingLimitDemo from "@/demos/spending-limit-demo"
import TokenBalancesDemo from "@/demos/token-balances-demo"
import { DEMO_ADDRESS, DEMO_HASH, DEMO_NETWORKS, DEMO_TOKENS } from "@/demos/tokens"
import TransactionListDemo from "@/demos/transaction-list-demo"
import TransferTrackerDemo from "@/demos/transfer-tracker-demo"
import VestingScheduleDemo from "@/demos/vesting-schedule-demo"
import WalletPickerDemo from "@/demos/wallet-picker-demo"
import {
  HUGE_BALANCES,
  HUGE_NETWORKS,
  HUGE_SERIES,
  HUGE_TOKENS,
  HUGE_TRANSACTIONS,
  L2_GAS,
  seededWalk,
  SPIKE_GAS,
  WORST_BALANCES,
  WORST_HOLDER,
  WORST_IBANS,
  WORST_NAMES,
  WORST_NETWORKS,
  WORST_SERIES,
  WORST_TOKENS,
  WORST_TRANSACTIONS,
  WORST_TX,
} from "@/demos/worst-case"
import { cn } from "@/lib/utils"
import { formatAmount, formatFiat } from "@/registry/bips/lib/crypto-format"
import { AmountInput, type AmountInputProps } from "@/registry/bips/ui/amount-input"
import { ApproveButton, type ApproveButtonProps } from "@/registry/bips/ui/approve-button"
import { CardInput } from "@/registry/bips/ui/card-input"
import { CodeInput } from "@/registry/bips/ui/code-input"
import { GasSelector, type GasOption } from "@/registry/bips/ui/gas-selector"
import { HealthFactor } from "@/registry/bips/ui/health-factor"
import { IbanInput } from "@/registry/bips/ui/iban-input"
import { LeverageSlider, type LeverageSliderProps } from "@/registry/bips/ui/leverage-slider"
import { MiniChart } from "@/registry/bips/ui/mini-chart"
import { NetworkSelect, type Network } from "@/registry/bips/ui/network-select"
import { PaymentCard } from "@/registry/bips/ui/payment-card"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"
import { SlippageSettings, type Slippage, type SlippageSettingsProps } from "@/registry/bips/ui/slippage-settings"
import { SwapWidget } from "@/registry/bips/ui/swap-widget"
import { TokenBalances } from "@/registry/bips/ui/token-balances"
import { TokenIcon } from "@/registry/bips/ui/token-icon"
import { TokenSelect, type TokenOption } from "@/registry/bips/ui/token-select"
import { TransactionList } from "@/registry/bips/ui/transaction-list"
import { TxStatus } from "@/registry/bips/ui/tx-status"
import { WalletAddress } from "@/registry/bips/ui/wallet-address"

const MODES = [
  { id: "demo", label: "Demo data" },
  { id: "worst", label: "Worst case" },
  { id: "empty", label: "Empty" },
  { id: "huge", label: "1,284 tokens" },
] as const

type Mode = (typeof MODES)[number]["id"]

const MODE_EVENT = "bips:worst-case-mode"

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange)
  window.addEventListener(MODE_EVENT, onChange)
  return () => {
    window.removeEventListener("popstate", onChange)
    window.removeEventListener(MODE_EVENT, onChange)
  }
}

function readMode(): Mode {
  const value = new URLSearchParams(window.location.search).get("data")
  return MODES.find((mode) => mode.id === value)?.id ?? "demo"
}

function writeMode(mode: Mode) {
  const url = new URL(window.location.href)
  if (mode === "demo") url.searchParams.delete("data")
  else url.searchParams.set("data", mode)
  window.history.replaceState(null, "", url)
  window.dispatchEvent(new Event(MODE_EVENT))
}

/** Container widths: the content column of a 320px and a 390px phone, then a desktop column. */
const FRAMES = [
  { label: "320px phone", width: 288 },
  { label: "390px phone", width: 358 },
  { label: "desktop", width: 448 },
]

const DEMO_GAS: GasOption[] = [
  { id: "slow", label: "Slow", feeUsd: 1.31, gwei: 2.5, eta: "~2 min" },
  { id: "standard", label: "Standard", feeUsd: 2.18, gwei: 4.2, eta: "~30 sec" },
  { id: "fast", label: "Fast", feeUsd: 3.27, gwei: 6.3, eta: "~12 sec" },
]

async function quoteThinPool() {
  return { amountOut: "600642.123456789012345678", priceImpact: 12.75, networkFeeUsd: 74.9 }
}

function tokensFor(mode: Mode): TokenOption[] {
  if (mode === "worst") return WORST_TOKENS
  if (mode === "empty") return []
  if (mode === "huge") return HUGE_TOKENS
  return DEMO_TOKENS
}

/** Dev-only: every component with realistic worst-case data, at phone and desktop widths. */
export function WorstCaseLab() {
  const mode = React.useSyncExternalStore(subscribe, readMode, () => "demo" as Mode)
  const tokens = tokensFor(mode)
  const worst = mode !== "demo"

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 pt-8 pb-40 sm:px-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Worst case</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Dev only. Each component at the width it gets on a 320px phone, a 390px phone and a desktop.
        </p>
      </header>

      <Section title="Swap widget">
        <div className="space-y-6">
          <SwapWidget
            key={mode}
            tokens={tokens}
            defaultFrom={tokens[0]?.symbol}
            defaultTo={tokens[1]?.address ?? tokens[1]?.symbol}
            onSwap={() => new Promise((resolve) => window.setTimeout(resolve, 1400))}
          />
          {/* A whale's order in a thin pool: the longest amounts, and a price that costs a lot. */}
          {mode === "worst" && (
            <SwapWidget
              tokens={WORST_TOKENS}
              defaultFrom={WORST_TOKENS[1].symbol}
              defaultTo={WORST_TOKENS[0].symbol}
              defaultAmount="48203113402.51"
              getQuote={quoteThinPool}
              onSwap={() => {}}
            />
          )}
        </div>
      </Section>

      <Section title="Token balances">
        <div key={mode} className="space-y-8">
          {mode === "demo" && <TokenBalancesDemo />}
          {mode === "worst" && (
            <>
              <TokenBalances tokens={WORST_BALANCES} onTokenClick={() => {}} />
              <TokenBalances tokens={WORST_BALANCES} loading />
              {/* Nothing but dust and airdrops. */}
              <TokenBalances
                tokens={WORST_BALANCES.filter(
                  (token) => token.usdPrice === undefined || Number(token.balance) * token.usdPrice < 1
                )}
              />
            </>
          )}
          {mode === "empty" && <TokenBalances tokens={[]} />}
          {mode === "huge" && <TokenBalances tokens={HUGE_BALANCES} />}
        </div>
      </Section>

      <Section title="Allocation bar">
        <div key={mode}>{mode === "demo" ? <AllocationBarDemo /> : <AllocationBarWorstCase />}</div>
      </Section>

      <Section title="Token select" tall>
        <TokenSelectPair key={mode} tokens={tokens} />
      </Section>

      <Section title="Network select" tall>
        <NetworkField key={mode} mode={mode} />
      </Section>

      <Section title="Slippage settings">
        <div key={mode} className="space-y-5">
          {mode === "demo" ? (
            <SlippageField initial="auto" autoValue={0.5} />
          ) : (
            <>
              {/* 1inch's presets: five options in a phone's width. */}
              <SlippageField initial={3} presets={[0.1, 0.5, 1, 3]} autoValue={0.5} />
              {/* More than fit: the options wrap rather than shrink. */}
              <SlippageField initial={0.05} presets={[0.01, 0.05, 0.1, 0.5, 1]} autoValue={0.5} />
              {/* A memecoin with a thin pool: Auto itself is risky. */}
              <SlippageField initial="auto" autoValue={7.5} />
              <SlippageField initial={12.5} autoValue={0.5} />
              <SlippageField initial={0.01} />
              <SlippageField initial={50} />
            </>
          )}
        </div>
      </Section>

      <Section title="Approve button">
        <div key={mode} className="space-y-6">
          {mode === "demo" ? (
            <ApproveField amount="100" allowance="0" actionLabel="Supply" />
          ) : (
            <>
              {/* The allowance is still being read from the chain. */}
              <ApproveField amount="100" allowance={undefined} actionLabel="Supply" />
              {/* An 18-character symbol and a long action, in a phone's width. */}
              <ApproveField
                symbol="PT-sUSDE-27MAR2025"
                amount="1284.000000000000000001"
                allowance="1284"
                actionLabel="Deposit into the Steakhouse vault"
              />
              {/* Approved before, but for less than this. */}
              <ApproveField amount="250" allowance="100" actionLabel="Supply" />
              {/* Already approved: one step, no track. */}
              <ApproveField amount="100" allowance="1000000" actionLabel="Supply" />
              <ApproveField
                amount="100"
                allowance="0"
                actionLabel="Supply"
                disabled
                disabledLabel="Deposits are paused while the vault rebalances its positions"
              />
              {/* The wallet always says no. */}
              <ApproveField amount="100" allowance="0" actionLabel="Supply" alwaysFail />
            </>
          )}
        </div>
      </Section>

      <Section title="Health factor">
        <div key={mode} className="space-y-6">
          {mode === "demo" && <HealthFactorDemo />}
          {mode === "worst" && (
            <>
              {/* Rounded, this would read 1.00: the liquidation line itself. */}
              <HealthFactor value={0.9999} />
              <HealthFactor value={1} />
              {/* 1.13 × 100 is 112.999… in floating point. */}
              <HealthFactor value={1.13} next={1.09999} />
              {/* A first borrow, straight to the edge. */}
              <HealthFactor value={Infinity} next={1.01} />
              {/* Dust debt against a large deposit. */}
              <HealthFactor value={1284113.2} next={2.5} />
              {/* Aave's contract and Aave's utils both mean "nothing borrowed" by these. */}
              <HealthFactor value={1.157920892373162e59} />
              <HealthFactor value={2.4} next={-1} />
              <HealthFactor
                label="Health factor on Ethereum mainnet, isolated mode (USDe e-mode)"
                value={1.52}
                next={0.42}
              />
              <HealthFactor value={1.8} next={1.4} thresholds={{ danger: 1.5, safe: 2 }} />
              {/* Prices not loaded yet. */}
              <HealthFactor value={Number.NaN} />
            </>
          )}
          {mode === "empty" && <HealthFactor value={Infinity} />}
          {mode === "huge" && (
            <>
              <HealthFactor value={Number.MAX_VALUE} next={Number.MIN_VALUE} />
              <HealthFactor value={999.999} next={1000} />
              <HealthFactor value={48203113402.5} />
            </>
          )}
        </div>
      </Section>

      <Section title="Vesting schedule">
        <div key={mode}>{mode === "demo" ? <VestingScheduleDemo /> : <VestingScheduleWorstCase />}</div>
      </Section>

      <Section title="Leverage slider">
        <div key={mode} className="space-y-8">
          {mode === "demo" && <LeverageField initial={10} liquidationPrice={3092.4} markPrice={3418.57} />}
          {mode === "worst" && (
            <>
              {/* Binance's 125× on a memecoin: a liquidation price with six zeros, 0.5% away. */}
              <LeverageField initial={125} max={125} liquidationPrice={0.00001861} markPrice={0.0000187} />
              {/* GMX starts at 1.1× and takes tenths. */}
              <LeverageField initial={1.1} min={1.1} max={100} step={0.1} />
              {/* Isolated margin capped at 3×. */}
              <LeverageField initial={2} max={3} />
              {/* Marks a designer picked, crowded at the low end. */}
              <LeverageField initial={4} max={100} marks={[1, 2, 3, 5, 10, 25, 50, 100]} />
              <LeverageField initial={20} liquidationPrice={2912.4} label="Leverage for this order on Hyperliquid" />
              <LeverageField initial={12} disabled />
            </>
          )}
          {mode === "empty" && <LeverageField initial={1} />}
          {/* 1001× exists on some exchanges; a value past max comes in from a saved setting. */}
          {mode === "huge" && (
            <>
              <LeverageField initial={1001} max={1001} />
              <LeverageField initial={200} max={50} />
            </>
          )}
        </div>
      </Section>

      <Section title="Price chart">
        <div key={mode}>{mode === "demo" ? <PriceChartDemo /> : <PriceChartWorstCase />}</div>
      </Section>

      <Section title="Position card">
        <div key={mode}>{mode === "demo" ? <PositionCardDemo /> : <PositionCardWorstCase />}</div>
      </Section>

      <Section title="Wallet picker">
        <div key={mode}>{mode === "demo" ? <WalletPickerDemo /> : <WalletPickerWorstCase />}</div>
      </Section>

      <Section title="Cash flow chart">
        <div key={mode}>{mode === "demo" ? <CashFlowChartDemo /> : <CashFlowChartWorstCase />}</div>
      </Section>

      <Section title="Payment summary">
        <div key={mode}>{mode === "demo" ? <PaymentSummaryDemo /> : <PaymentSummaryWorstCase />}</div>
      </Section>

      <Section title="Transfer tracker">
        <div key={mode}>{mode === "demo" ? <TransferTrackerDemo /> : <TransferTrackerWorstCase />}</div>
      </Section>

      <Section title="Flow dialog">
        <div key={mode}>{mode === "demo" ? <FlowDialogDemo /> : <FlowDialogWorstCase />}</div>
      </Section>

      <Section title="Hold button">
        <div key={mode}>{mode === "demo" ? <HoldButtonDemo /> : <HoldButtonWorstCase />}</div>
      </Section>

      <Section title="Chat">
        <div key={mode}>{mode === "demo" ? <ChatThreadDemo /> : <ChatWorstCase />}</div>
      </Section>

      <Section title="Segmented control">
        <div key={mode}>{mode === "demo" ? <SegmentedControlDemo /> : <SegmentedControlWorstCase />}</div>
      </Section>

      <Section title="Order book">
        <div key={mode}>{mode === "demo" ? <OrderBookDemo /> : <OrderBookWorstCase />}</div>
      </Section>

      <Section title="Amount input">
        {/* Keyed by mode, so each field starts from its own fixture instead of keeping the last mode's state. */}
        <div key={mode} className="space-y-3">
          {mode === "worst" ? (
            <>
              {/* Max on a whale's 18-decimal balance: thirty digits. */}
              <AmountField token={WORST_TOKENS[1]} initial={WORST_TOKENS[1].balance} label="You stake" />
              {/* One wei, and its USD value. */}
              <AmountField token={WORST_TOKENS[2]} initial="0.000000000000000001" />
              <AmountField
                token={WORST_TOKENS[0]}
                initial="250"
                label="Amount to deposit into the Morpho Steakhouse USDC vault on Base"
                error="Deposits are paused while the vault rebalances its positions"
              />
              {/* Less ETH than the gas reserve: Max can't help, and any amount eats into the fee. */}
              <AmountField
                token={{
                  symbol: "ETH",
                  name: "Ether",
                  decimals: 18,
                  color: "#627EEA",
                  usdPrice: 3412.55,
                  balance: "0.0015",
                }}
                initial="0.001"
                reserve="0.002"
              />
              <AmountField token={WORST_TOKENS[3]} initial="5" balanceLabel="Available to withdraw" />
              {/* Nothing optional: no balance, no price. */}
              <AmountField token={WORST_TOKENS[7]} initial="1284.000000001" />
              <AmountField token={WORST_TOKENS[5]} initial="0.5" disabled />
            </>
          ) : mode === "empty" ? (
            <AmountField token={{ symbol: "USDC", name: "USD Coin", decimals: 6, color: "#2775CA", balance: "0" }} />
          ) : mode === "huge" ? (
            <HugeAmountField key={mode} tokens={tokens} />
          ) : (
            <AmountField token={DEMO_TOKENS[0]} label="You deposit" reserve="0.002" />
          )}
        </div>
      </Section>

      <Section title="Gas selector">
        <div className="space-y-4">
          {(mode === "worst" ? [L2_GAS, SPIKE_GAS] : mode === "empty" ? [[]] : [DEMO_GAS]).map((options, index) => (
            <GasPicker key={`${mode}-${index}`} options={options} />
          ))}
        </div>
      </Section>

      <Section title="Transaction status">
        <div className="space-y-3">
          {worst ? (
            <>
              <TxStatus status="pending" title={WORST_TX.title} hash={DEMO_HASH} explorerUrl="#" />
              <TxStatus
                status="pending"
                title={WORST_TX.title}
                hash={DEMO_HASH}
                confirmations={37}
                requiredConfirmations={64}
                explorerUrl="#"
              />
              <TxStatus status="pending" title="Approve USDC.e" confirmations={1} requiredConfirmations={1} />
              <TxStatus status="confirmed" title={WORST_TX.title} hash={DEMO_HASH} explorerUrl="#" />
              <TxStatus
                status="failed"
                title={WORST_TX.title}
                hash={DEMO_HASH}
                error={WORST_TX.error}
                explorerUrl="#"
              />
            </>
          ) : (
            <>
              <TxStatus
                status="pending"
                title="Swap 1.5 ETH for 5,103.42 USDC"
                hash={DEMO_HASH}
                confirmations={4}
                requiredConfirmations={12}
                explorerUrl="#"
              />
              <TxStatus status="confirmed" title="Swap 1.5 ETH for 5,103.42 USDC" hash={DEMO_HASH} explorerUrl="#" />
              <TxStatus
                status="failed"
                title="Swap 1.5 ETH for 5,103.42 USDC"
                hash={DEMO_HASH}
                error="Price moved more than your slippage"
                explorerUrl="#"
              />
            </>
          )}
        </div>
      </Section>

      <Section title="Wallet address">
        <div className="flex flex-col items-start gap-3">
          {worst ? (
            <>
              {WORST_NAMES.map((name) => (
                <WalletAddress key={name} address={DEMO_ADDRESS} name={name} />
              ))}
              <WalletAddress address={DEMO_ADDRESS} chars={10} hideAvatar />
            </>
          ) : (
            <>
              <WalletAddress address={DEMO_ADDRESS} name="mara.eth" />
              <WalletAddress address={DEMO_ADDRESS} />
            </>
          )}
        </div>
      </Section>

      <Section title="Address input">
        <div key={mode}>{mode === "demo" ? <AddressInputDemo /> : <AddressInputWorstCase />}</div>
      </Section>

      <Section title="Receive card">
        <div key={mode}>{mode === "demo" ? <ReceiveCardDemo /> : <ReceiveCardWorstCase />}</div>
      </Section>

      <Section title="Token icon">
        <div className="flex flex-wrap items-center gap-3">
          {tokens.slice(0, 8).map((token) => (
            <TokenIcon key={token.address ?? token.symbol} token={token} size={40} />
          ))}
          {tokens.length === 0 && <span className="text-sm text-muted-foreground">No tokens</span>}
        </div>
      </Section>

      <Section title="Mini chart">
        {mode === "demo" && <MiniChartDemo />}
        {mode === "worst" && (
          <div className="space-y-4">
            {WORST_SERIES.map((series) => (
              <ChartRow key={series.label} label={series.label} data={series.data} baseline={series.baseline} />
            ))}
            <LiveChartRow label="A feed that ticks every 120 ms" every={120} />
            <LiveChartRow label="A feed that jumps tenfold now and then" every={1500} jumpy />
          </div>
        )}
        {mode === "empty" && <ChartRow label="No prices yet" data={[]} />}
        {mode === "huge" && (
          <div className="grid grid-cols-4 gap-2">
            {HUGE_SERIES.map((data, index) => (
              <MiniChart key={index} data={data} className="w-full" />
            ))}
          </div>
        )}
      </Section>

      <Section title="Rolling number">
        {/* A number never wraps or truncates, so the text scales with the space, as an app's would. */}
        <div className="@container">
          <div className="space-y-2 text-[min(2.25rem,8.5cqi)] font-semibold tracking-tight">
            {worst ? (
              <>
                <div>
                  <RollingNumber value={2041418.4} format={(value) => formatFiat(Number(value))} />
                </div>
                <div>
                  <RollingNumber
                    value="48203113402.512345678901234567"
                    format={(value) => formatAmount(value, { maximumFractionDigits: 6 })}
                  />
                </div>
                <div>
                  <RollingNumber value={0.0042} format={(value) => formatFiat(Number(value))} />
                </div>
              </>
            ) : (
              <RollingNumber value={3412.55} format={(value) => formatFiat(Number(value))} />
            )}
          </div>
        </div>
      </Section>

      <Section title="Payment card">
        <div key={mode} className="space-y-6">
          {mode === "demo" && <PaymentCardDemo />}
          {(mode === "worst" || mode === "huge") && (
            <>
              <PaymentCard
                number="4242424242424242424"
                holder={WORST_HOLDER}
                expiry="12/34"
                cvc="9876"
                label="Business · Northwind Industries Holdings"
                revealed
                onRevealedChange={() => {}}
              />
              {/* Revealed before the details arrive, on a pale card. */}
              <PaymentCard number="0005" brand="amex" color="oklch(0.93 0.03 90)" textTone="dark" revealed />
              <PaymentCard number="7777" holder="Jo" expiry="01/27" frozen />
            </>
          )}
          {mode === "empty" && <PaymentCard number="" />}
        </div>
      </Section>

      <Section title="Card input">
        <div key={mode} className="space-y-6">
          {mode === "demo" && <CardInputDemo />}
          {(mode === "worst" || mode === "huge") && (
            <>
              <CardInput
                label="A 19-digit Visa that expired"
                defaultValue={{ number: "4242424242424242424", expiry: "01/24", cvc: "123" }}
              />
              <CardInput
                label="Amex where only Visa and Mastercard are taken"
                brands={["visa", "mastercard"]}
                defaultValue={{ number: "378282246310005" }}
              />
              <CardInput
                label="Declined"
                error="Your card was declined. Your bank gave no reason; try another card or call them."
                defaultValue={{ number: "4000000000000002", expiry: "12/30", cvc: "123" }}
              />
            </>
          )}
          {mode === "empty" && <CardInput />}
        </div>
      </Section>

      <Section title="Payment method select">
        <div key={mode}>{mode === "demo" ? <PaymentMethodSelectDemo /> : <PaymentMethodSelectWorstCase />}</div>
      </Section>

      <Section title="Transaction list" tall>
        <div key={mode}>
          {mode === "demo" && <TransactionListDemo />}
          {mode === "worst" && (
            <div className="space-y-8">
              <TransactionList
                transactions={WORST_TRANSACTIONS}
                onTransactionClick={() => {}}
                hasMore
                onLoadMore={() => new Promise((resolve) => window.setTimeout(resolve, 1200))}
              />
              <TransactionList transactions={[]} loading />
            </div>
          )}
          {mode === "empty" && <TransactionList transactions={[]} />}
          {mode === "huge" && <TransactionList transactions={HUGE_TRANSACTIONS} />}
        </div>
      </Section>

      <Section title="Spending limit">
        <div key={mode}>{mode === "demo" ? <SpendingLimitDemo /> : <SpendingLimitWorstCase />}</div>
      </Section>

      <Section title="Money input and currency select" tall>
        <div key={mode}>{mode === "demo" ? <MoneyInputDemo /> : <MoneyInputWorstCase />}</div>
      </Section>

      <Section title="Currency converter" tall>
        <div key={mode}>{mode === "demo" ? <CurrencyConverterDemo /> : <CurrencyConverterWorstCase />}</div>
      </Section>

      <Section title="IBAN input">
        <div key={mode} className="space-y-6">
          {mode === "demo" && <IbanInputDemo />}
          {(mode === "worst" || mode === "huge") && (
            <>
              <IbanInput label="The longest real IBAN (Saint Lucia)" defaultValue={WORST_IBANS.longest} />
              <IbanInput label="One digit off" defaultValue={WORST_IBANS.typo} />
              <IbanInput label="A country without IBANs" defaultValue={WORST_IBANS.unknownCountry} />
              <IbanInput
                label="Only France and Germany accepted"
                countries={["FR", "DE"]}
                defaultValue={WORST_IBANS.britishOnly}
              />
            </>
          )}
          {mode === "empty" && <IbanInput />}
        </div>
      </Section>

      <Section title="Code input">
        <div key={mode} className="space-y-6">
          {mode === "demo" && <CodeInputDemo />}
          {(mode === "worst" || mode === "huge") && (
            <>
              <CodeInput length={8} characters="alphanumeric" defaultValue="X7K2Q9PL" onComplete={() => false} />
              <CodeInput
                length={4}
                onResend={() => new Promise((resolve) => window.setTimeout(resolve, 600))}
                resendAfter={3}
              />
              <CodeInput length={6} groups={[6]} disabled defaultValue="4242" />
            </>
          )}
          {mode === "empty" && <CodeInput />}
        </div>
      </Section>

      <ModeSwitch mode={mode} />
    </div>
  )
}

function Section({ title, tall = false, children }: { title: string; tall?: boolean; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      <div className="flex flex-wrap items-start gap-8">
        {FRAMES.map((frame) => (
          <div key={frame.label} className="space-y-1.5">
            <div className="font-mono text-[11px] text-muted-foreground">
              {frame.label} · {frame.width}px
            </div>
            <div
              data-frame={frame.width}
              className={cn("outline-1 outline-offset-4 outline-border outline-dashed", tall && "min-h-[30rem]")}
              style={{ width: frame.width }}
            >
              {children}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function TokenSelectPair({ tokens }: { tokens: TokenOption[] }) {
  const [first, setFirst] = React.useState<TokenOption | null>(tokens[0] ?? null)
  const [second, setSecond] = React.useState<TokenOption | null>(null)
  return (
    <div className="flex flex-wrap gap-3">
      <TokenSelect tokens={tokens} value={first} onValueChange={setFirst} />
      <TokenSelect tokens={tokens} value={second} onValueChange={setSecond} align="end" />
    </div>
  )
}

function GasPicker({ options }: { options: GasOption[] }) {
  const [value, setValue] = React.useState(options[1]?.id ?? options[0]?.id ?? "")
  return <GasSelector options={options} value={value} onValueChange={setValue} />
}

function ApproveField({
  symbol = "USDC",
  allowance: initialAllowance,
  alwaysFail = false,
  ...props
}: Omit<ApproveButtonProps, "token" | "onApprove" | "onAction"> & { symbol?: string; alwaysFail?: boolean }) {
  const [allowance, setAllowance] = React.useState(initialAllowance)
  const step = async ({ submitted }: { submitted: () => void }) => {
    await new Promise((resolve) => window.setTimeout(resolve, 700))
    if (alwaysFail) throw new Error("User rejected the request")
    submitted()
    await new Promise((resolve) => window.setTimeout(resolve, 900))
  }
  return (
    <ApproveButton
      {...props}
      token={{ symbol }}
      allowance={allowance}
      onApprove={async (args) => {
        await step(args)
        setAllowance(props.amount)
      }}
      onAction={step}
    />
  )
}

function NetworkField({ mode }: { mode: Mode }) {
  const networks =
    mode === "demo" ? DEMO_NETWORKS : mode === "empty" ? [] : mode === "huge" ? HUGE_NETWORKS : WORST_NETWORKS
  const [chainId, setChainId] = React.useState<number | null>(mode === "worst" ? 56 : mode === "empty" ? null : 1)
  const [compactId, setCompactId] = React.useState<number | null>(mode === "worst" ? 2442 : 1)
  // The worst case's wallet never says yes.
  const switchNetwork = (set: (id: number) => void) => (network: Network) =>
    new Promise<void>((resolve, reject) =>
      window.setTimeout(
        () => (mode === "worst" ? reject(new Error("User rejected")) : (set(network.id), resolve())),
        900
      )
    )
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <NetworkSelect networks={networks} value={chainId} onValueChange={switchNetwork(setChainId)} />
      <NetworkSelect
        networks={networks}
        value={compactId}
        onValueChange={switchNetwork(setCompactId)}
        compact
        align="end"
      />
    </div>
  )
}

function LeverageField({
  initial,
  ...props
}: { initial: number } & Omit<LeverageSliderProps, "value" | "onValueChange">) {
  const [value, setValue] = React.useState(initial)
  return <LeverageSlider value={value} onValueChange={setValue} {...props} />
}

function SlippageField({
  initial,
  ...props
}: Omit<SlippageSettingsProps, "value" | "onValueChange"> & { initial: Slippage }) {
  const [value, setValue] = React.useState<Slippage>(initial)
  return <SlippageSettings {...props} value={value} onValueChange={setValue} />
}

function AmountField({
  initial = "",
  ...props
}: Omit<AmountInputProps, "value" | "onValueChange"> & { initial?: string }) {
  const [amount, setAmount] = React.useState(initial)
  return <AmountInput {...props} value={amount} onValueChange={setAmount} />
}

function HugeAmountField({ tokens }: { tokens: TokenOption[] }) {
  const [token, setToken] = React.useState<TokenOption>(tokens[0])
  const [amount, setAmount] = React.useState("")
  return (
    <AmountInput token={token} value={amount} onValueChange={setAmount}>
      <TokenSelect tokens={tokens} value={token} onValueChange={setToken} align="end" />
    </AmountInput>
  )
}

function ChartRow({ label, data, baseline }: { label: string; data: number[]; baseline?: number }) {
  return (
    <div data-chart-row>
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <div className="flex items-center gap-3">
        <MiniChart data={data} baseline={baseline} />
        <MiniChart data={data} baseline={baseline} dot className="h-12 min-w-0 flex-1" />
      </div>
    </div>
  )
}

function LiveChartRow({ label, every, jumpy = false }: { label: string; every: number; jumpy?: boolean }) {
  const [data, setData] = React.useState(() => seededWalk(40, 3412.55, 0.004, 21))
  React.useEffect(() => {
    let count = 0
    const interval = window.setInterval(() => {
      count += 1
      setData((current) => {
        const latest = current[current.length - 1]
        const factor = jumpy && count % 3 === 0 ? (count % 2 ? 10 : 0.1) : 1 + (Math.random() - 0.5) * 0.004
        return [...current.slice(1), latest * factor]
      })
    }, every)
    return () => window.clearInterval(interval)
  }, [every, jumpy])
  return <ChartRow label={label} data={data} />
}

function ModeSwitch({ mode }: { mode: Mode }) {
  return (
    <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full bg-neutral-200 p-1 font-sans text-xs shadow-lg dark:bg-neutral-800">
      {MODES.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => writeMode(option.id)}
          className={cn(
            "rounded-full px-3 py-1.5",
            option.id === mode ? "bg-white text-black shadow-sm" : "text-neutral-600 dark:text-neutral-300"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
