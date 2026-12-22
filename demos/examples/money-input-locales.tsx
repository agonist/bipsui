"use client"

import { MoneyInput } from "@/registry/bips/ui/money-input"

export default function MoneyInputLocales() {
  return (
    <div className="w-full max-w-sm space-y-2 rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <MoneyInput label="Betrag" locale="de-DE" currency="EUR" defaultValue="1234.5" balance="2140.50" />
      <MoneyInput label="金額" locale="ja-JP" currency="JPY" defaultValue="128000" />
      <MoneyInput label="Betrag" locale="de-CH" currency="CHF" defaultValue="4950.75" />
    </div>
  )
}
