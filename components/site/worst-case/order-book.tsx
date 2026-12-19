"use client"

import { OrderBook, type OrderBookLevel } from "@/registry/bips/ui/order-book"

/**
 * The Order Book with the data real markets and feeds produce at their worst. Each one is
 * rendered at a phone's width and a desktop's by the /dev/worst-case page.
 */
export default function OrderBookWorstCase() {
  return (
    <div className="space-y-10">
      {/* An 18-character symbol against a bridged stablecoin, a whale wall and one-wei dust. */}
      <OrderBook
        label="PT-sUSDE-27MAR2025 / USDC.e on Arbitrum One"
        bids={PENDLE_BIDS}
        asks={PENDLE_ASKS}
        baseSymbol="PT-sUSDE-27MAR2025"
        quoteSymbol="USDC.e"
        lastPrice="0.97115"
        tickSizes={["0.0001", "0.001", "0.01", "0.1"]}
        onPriceClick={() => {}}
      />

      {/* Bitcoin: six-figure prices on a 0.5 step, eight-decimal sizes, and seven steps to pick from. */}
      <OrderBook
        label="BTC/USDT"
        bids={BTC_BIDS}
        asks={BTC_ASKS}
        baseSymbol="BTC"
        quoteSymbol="USDT"
        lastPrice="104999.99"
        tickSizes={["0.01", "0.1", "0.5", "1", "10", "50", "100"]}
        defaultTickSize="0.5"
        onPriceClick={() => {}}
      />

      {/* SHIB: eight-decimal prices, an eleven-digit balance on one level and a single token-wei on another. */}
      <OrderBook
        label="SHIB/WETH"
        bids={SHIB_BIDS}
        asks={SHIB_ASKS}
        baseSymbol="SHIB"
        quoteSymbol="WETH"
        lastPrice="0.000000004061"
      />

      {/* A feed mid-glitch: a crossed book, one level a side, sizes of 0, and values that aren't numbers. */}
      <OrderBook
        label="Crossed for a moment"
        bids={[
          { price: "3412.15", size: "0.5" },
          { price: "3411", size: "0" },
          { price: "", size: "1" },
          { price: "NaN", size: "2" },
        ]}
        asks={[
          { price: "3412.10", size: "1.2" },
          { price: "1e5", size: "1" },
          { price: "3413", size: "-4" },
        ]}
        baseSymbol="ETH"
        quoteSymbol="USDC"
        lastPrice="3412.12"
        rows={4}
      />

      {/* 5,000 levels a side, regrouped on every change of step. */}
      <OrderBook
        label="5,000 levels a side"
        bids={HUGE_BIDS}
        asks={HUGE_ASKS}
        baseSymbol="ETH"
        quoteSymbol="USDC"
        tickSizes={["0.01", "1", "100"]}
        onPriceClick={() => {}}
      />

      {/* Nothing optional: no label, no symbols, no grouping, no last price, and an empty book. */}
      <OrderBook label={null} bids={[]} asks={[]} rows={3} />

      <OrderBook
        label="ETH/USDC"
        bids={[]}
        asks={[]}
        baseSymbol="ETH"
        quoteSymbol="USDC"
        tickSizes={["0.01", "1"]}
        loading
      />
    </div>
  )
}

const PENDLE_ASKS: OrderBookLevel[] = [
  { price: "0.9712", size: "1284113.250000000000000001" },
  { price: "0.9713", size: "0.000000000000000001" },
  { price: "0.9715", size: "48203113402.5" },
  { price: "0.9721", size: "12.5" },
  { price: "0.9750", size: "999999.9999" },
]

const PENDLE_BIDS: OrderBookLevel[] = [
  { price: "0.9711", size: "250000" },
  { price: "0.9709", size: "0.5" },
  { price: "0.9700", size: "7500000" },
  { price: "0.9612", size: "3.14159265358979" },
  { price: "0.9500", size: "120000000" },
  { price: "0.9001", size: "1" },
  { price: "0.8000", size: "20" },
  { price: "0.5000", size: "1000000000" },
  { price: "0.0001", size: "1" },
]

const BTC_ASKS: OrderBookLevel[] = Array.from({ length: 12 }, (_, index) => ({
  price: `${105000 + index * 7}.${String((index * 37) % 100).padStart(2, "0")}`,
  size: `${index % 4 === 3 ? 21 : 0}.${String(12345678 + index * 1111111).padStart(8, "0")}`,
}))

const BTC_BIDS: OrderBookLevel[] = Array.from({ length: 12 }, (_, index) => ({
  price: `${104999 - index * 9}.${String((index * 53) % 100).padStart(2, "0")}`,
  size: index === 5 ? "1284.12345678" : `0.${String(98765432 - index * 2222222).padStart(8, "0")}`,
}))

const SHIB_ASKS: OrderBookLevel[] = [
  { price: "0.000000004062", size: "48203113402.512345678901234567" },
  { price: "0.000000004063", size: "0.000000000000000001" },
  { price: "0.000000004071", size: "250000000" },
]

const SHIB_BIDS: OrderBookLevel[] = [
  { price: "0.00000000406", size: "1000000" },
  { price: "0.000000004058", size: "99999999999" },
]

const HUGE_ASKS: OrderBookLevel[] = Array.from({ length: 5000 }, (_, index) => ({
  price: cents(341208 + index * 3),
  size: `${(index * 7919) % 50}.${String((index * 104729) % 10000).padStart(4, "0")}`,
}))

const HUGE_BIDS: OrderBookLevel[] = Array.from({ length: 5000 }, (_, index) => ({
  price: cents(341200 - index * 3),
  size: `${(index * 6007) % 50}.${String((index * 7727) % 10000).padStart(4, "0")}`,
}))

function cents(value: number) {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`
}
