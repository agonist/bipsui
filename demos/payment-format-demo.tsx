import { checkIban, detectCardBrand, formatCardNumber, formatMoney, sumMoney } from "@/registry/bips/lib/payment-format"

const EXAMPLES: { call: string; result: string }[] = [
  {
    call: 'formatMoney("-1234.5", "EUR", { locale: "fr-FR" })',
    result: formatMoney("-1234.5", "EUR", { locale: "fr-FR" }),
  },
  { call: 'formatMoney("1280", "JPY")', result: formatMoney("1280", "JPY") },
  { call: 'formatMoney("42.5", "GBP", { sign: "always" })', result: formatMoney("42.5", "GBP", { sign: "always" }) },
  { call: 'sumMoney(["0.10", "0.20"])', result: sumMoney(["0.10", "0.20"]) },
  { call: 'detectCardBrand("3782")', result: detectCardBrand("3782") ?? "undefined" },
  { call: 'formatCardNumber("378282246310005")', result: formatCardNumber("378282246310005") },
  { call: 'checkIban("DE89 3704 0044 0532 0130 00")', result: checkIban("DE89 3704 0044 0532 0130 00").status },
]

export default function PaymentFormatDemo() {
  return (
    <div className="w-full max-w-lg overflow-hidden rounded-2xl border bg-card text-sm shadow-sm">
      {EXAMPLES.map(({ call, result }) => (
        <div key={call} className="flex items-center justify-between gap-4 border-b px-4 py-2.5 last:border-b-0">
          <code className="truncate font-mono text-xs text-muted-foreground">{call}</code>
          <span className="shrink-0 font-medium tabular-nums">{result}</span>
        </div>
      ))}
    </div>
  )
}
