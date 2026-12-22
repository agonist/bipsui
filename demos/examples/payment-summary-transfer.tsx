"use client"

import { PaymentSummary } from "@/registry/bips/ui/payment-summary"

export default function PaymentSummaryTransfer() {
  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <PaymentSummary
        currency="JPY"
        locale="ja-JP"
        totalLabel="You pay"
        lines={[
          { id: "sent", label: "Amount sent", amount: "84500" },
          { id: "fee", label: "Transfer fee", description: "0.4%, at least ¥120", amount: "338" },
          { id: "first", label: "First transfer is on us", amount: "-338" },
        ]}
      />
    </div>
  )
}
