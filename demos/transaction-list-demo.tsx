"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { TransactionList, type Transaction } from "@/registry/bips/ui/transaction-list"

/** A moment some minutes ago: today's transactions must never be later than now. */
function ago(minutes: number) {
  return new Date(Date.now() - minutes * 60_000)
}

/** A moment `days` ago at a set time of day, in the viewer's own zone. */
function at(days: number, hours: number, minutes: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(hours, minutes, 0, 0)
  return date
}

function firstPage(): Transaction[] {
  return [
    {
      id: "t1",
      title: "Pret A Manger",
      description: "Eating out",
      amount: "-8.45",
      currency: "EUR",
      date: ago(25),
      status: "pending",
      color: "#8A1538",
    },
    {
      id: "t2",
      title: "Monoprix",
      description: "Groceries",
      amount: "-36.12",
      currency: "EUR",
      date: ago(190),
      color: "#E2231A",
    },
    {
      id: "t3",
      title: "Northwind Ltd",
      description: "Salary",
      amount: "3240.00",
      currency: "EUR",
      date: at(1, 7, 30),
      color: "#2F6FDE",
    },
    {
      id: "t4",
      title: "Blue Bottle Coffee",
      description: "Eating out",
      amount: "-5.83",
      currency: "EUR",
      date: at(1, 8, 12),
      original: { amount: "-6.75", currency: "USD" },
      color: "#2B7BB9",
    },
    {
      id: "t5",
      title: "Steam",
      description: "Games",
      amount: "-59.99",
      currency: "EUR",
      date: at(1, 22, 3),
      status: "declined",
      color: "#1B2838",
    },
    {
      id: "t6",
      title: "Mara Okafor",
      description: "Dinner on Friday",
      amount: "24.50",
      currency: "EUR",
      date: at(3, 19, 48),
      color: "#9A5BD6",
    },
    {
      id: "t7",
      title: "SNCF",
      description: "Paris → Lyon",
      amount: "-62.00",
      currency: "EUR",
      date: at(3, 7, 16),
      color: "#A1006B",
    },
  ]
}

function olderPage(): Transaction[] {
  return [
    {
      id: "o1",
      title: "Spotify",
      description: "Subscriptions",
      amount: "-11.99",
      currency: "EUR",
      date: at(9, 6, 0),
      color: "#1DB954",
    },
    {
      id: "o2",
      title: "Uber",
      description: "Transport",
      amount: "-17.40",
      currency: "EUR",
      date: at(10, 23, 52),
      color: "#111111",
    },
    {
      id: "o3",
      title: "Rent",
      description: "Standing order",
      amount: "-1150.00",
      currency: "EUR",
      date: at(12, 8, 0),
      color: "#64748B",
    },
  ]
}

const INCOMING = [
  { title: "Bakery Ribeiro", description: "Eating out", amount: "-3.20", color: "#C27C3A" },
  { title: "Jo Lindqvist", description: "Cinema tickets", amount: "18.00", color: "#0F9D8F" },
  { title: "Vélib'", description: "Transport", amount: "-1.00", color: "#4C9A2A" },
]

export default function TransactionListDemo() {
  // Dates depend on the viewer's clock and zone, so the data is made in the browser,
  // after a short "fetch": the server shows the loading rows.
  const [transactions, setTransactions] = React.useState<Transaction[] | null>(null)
  const [hasMore, setHasMore] = React.useState(true)
  const [next, setNext] = React.useState(0)

  React.useEffect(() => {
    const load = window.setTimeout(() => setTransactions(firstPage()), 600)
    // The pending lunch goes through a few seconds later.
    const settle = window.setTimeout(
      () =>
        setTransactions(
          (list) => list?.map((item) => (item.id === "t1" ? { ...item, status: "completed" } : item)) ?? null
        ),
      5000
    )
    return () => {
      window.clearTimeout(load)
      window.clearTimeout(settle)
    }
  }, [])

  function simulate() {
    const template = INCOMING[next % INCOMING.length]
    setNext(next + 1)
    setTransactions((list) => [
      { id: `new-${next}`, currency: "EUR", date: new Date(), status: "pending", ...template },
      ...(list ?? []),
    ])
  }

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-3 text-card-foreground shadow-sm">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3 px-2">
        <h3 className="text-base font-semibold">Transactions</h3>
        <button
          type="button"
          onClick={simulate}
          disabled={!transactions}
          className={cn(
            "inline-flex h-8 items-center rounded-full border px-3 text-[0.8125rem] font-medium",
            "transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
          )}
        >
          New payment
        </button>
      </div>
      <TransactionList
        transactions={transactions ?? []}
        loading={!transactions}
        locale="en-GB"
        onTransactionClick={() => {}}
        hasMore={hasMore}
        onLoadMore={async () => {
          await new Promise((resolve) => window.setTimeout(resolve, 800))
          setTransactions((list) => [...(list ?? []), ...olderPage()])
          setHasMore(false)
        }}
      />
    </div>
  )
}
