"use client"

import { CashFlowChart, type CashFlowChartProps, type CashFlowMonth } from "@/registry/bips/ui/cash-flow-chart"

const months = (count: number, amount: (index: number) => [string, string]): CashFlowMonth[] =>
  Array.from({ length: count }, (_, index) => {
    const [into, out] = amount(index)
    const date = new Date(Date.UTC(2026, 11 - (count - 1 - index), 1))
    return { month: date.toISOString().slice(0, 7), in: into, out }
  })

const CASES: (CashFlowChartProps & { key: string })[] = [
  // Two years of months on a phone.
  {
    key: "two-years",
    months: months(24, (i) => [String(3000 + ((i * 731) % 2100)), String(2400 + ((i * 977) % 2600))]),
  },
  // A company account in yen: fifteen digits.
  { key: "huge", currency: "JPY", months: months(6, (i) => [`98${i}123456789012`, `97${i}999999999999`]) },
  // One bonus that dwarfs the rest, and a month of small change.
  {
    key: "spike",
    currency: "EUR",
    months: months(6, (i) => (i === 3 ? ["182000.00", "2100.40"] : i === 4 ? ["0.01", "4.20"] : ["2100", "1980.10"])),
  },
  // Nothing at all, and only money out.
  { key: "zero", months: months(4, () => ["0", "0"]) },
  { key: "only-out", months: months(5, (i) => ["0", String(120 + i * 35)]) },
  // One month. Three decimals, and long month names.
  { key: "one", months: months(1, () => ["1840.00", "1622.15"]) },
  {
    key: "arabic",
    currency: "KWD",
    locale: "ar-EG",
    months: months(8, (i) => [`${900 + i * 20}.125`, `${860 + i * 31}.500`]),
  },
]

export default function CashFlowChartWorstCase() {
  return (
    <div className="divide-y">
      {CASES.map(({ key, ...props }) => (
        <div key={key} className="py-6 first:pt-0">
          <CashFlowChart {...props} />
        </div>
      ))}
    </div>
  )
}
