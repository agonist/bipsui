import { formatAmount, formatFiat, formatUnits, shortenAddress } from "@/registry/bips/lib/crypto-format"

const EXAMPLES: { call: string; result: string }[] = [
  { call: "formatUnits(2481937402000000000n, 18)", result: formatUnits(BigInt("2481937402000000000"), 18) },
  { call: 'formatAmount("1234567.9999999")', result: formatAmount("1234567.9999999") },
  { call: 'formatAmount("0.0000000042")', result: formatAmount("0.0000000042") },
  { call: 'formatAmount("1234.5", { locale: "de-DE" })', result: formatAmount("1234.5", { locale: "de-DE" }) },
  { call: 'formatAmount("1250000", { compact: true })', result: formatAmount("1250000", { compact: true }) },
  { call: "formatFiat(0.004)", result: formatFiat(0.004) },
  { call: 'shortenAddress("0x8a3F…B19d")', result: shortenAddress("0x8a3F1e7C29b04D6c5E0a91Bf7d24C6e3A5f0B19d") },
]

export default function CryptoFormatDemo() {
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
