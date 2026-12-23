"use client"

import * as React from "react"

import { formatMoney, sumMoney } from "@/registry/bips/lib/payment-format"
import { FlowDialog } from "@/registry/bips/ui/flow-dialog"
import { MoneyInput } from "@/registry/bips/ui/money-input"

const money = (amount: string) => formatMoney(amount, "EUR", { locale: "en-IE" })
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

export default function FlowDialogDemo() {
  const [saved, setSaved] = React.useState("1240.00")
  // A new `run` starts the steps over, while the one on its way out keeps showing what it had.
  const [dialog, setDialog] = React.useState({ open: false, run: 0 })

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
      <h3 className="text-sm text-muted-foreground">Holiday fund</h3>
      <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{money(saved)}</p>
      <button
        type="button"
        onClick={() => setDialog(({ run }) => ({ open: true, run: run + 1 }))}
        className="mt-5 min-h-12 w-full touch-manipulation rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none select-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97]"
      >
        Add money
      </button>
      <AddMoney
        key={dialog.run}
        open={dialog.open}
        onDismiss={() => setDialog({ ...dialog, open: false })}
        onAdd={(amount) => setSaved((before) => sumMoney([before, amount]))}
      />
    </div>
  )
}

interface AddMoneyProps {
  open: boolean
  onDismiss: () => void
  onAdd: (amount: string) => void
}

type Step = "amount" | "review" | "done"
const TITLES: Record<Step, string> = { amount: "Add money", review: "Check and confirm", done: "Added" }

function AddMoney({ open, onDismiss, onAdd }: AddMoneyProps) {
  const [step, setStep] = React.useState<Step>("amount")
  const [amount, setAmount] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const ready = /[1-9]/.test(amount)

  async function confirm() {
    if (busy) return
    setBusy(true)
    await wait(900)
    onAdd(amount)
    setBusy(false)
    setStep("done")
  }

  return (
    <FlowDialog
      open={open}
      onOpenChange={onDismiss}
      title={TITLES[step]}
      step={step}
      onBack={step === "review" ? () => setStep("amount") : undefined}
      busy={busy}
      // Room for the tallest step, so the button never moves.
      className="min-h-[24rem]"
    >
      {step === "amount" && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (ready) setStep("review")
          }}
          className="flex flex-1 flex-col"
        >
          <MoneyInput
            data-autofocus
            label="Amount"
            value={amount}
            onValueChange={setAmount}
            currency="EUR"
            locale="en-IE"
            hint="From your current account"
            quickAmounts={["20", "50", "100"]}
          />
          <button type="submit" aria-disabled={!ready || undefined} className={BUTTON}>
            {ready ? "Continue" : "Enter an amount"}
          </button>
        </form>
      )}
      {step === "review" && (
        <>
          <dl className="divide-y text-sm">
            <Row label="Amount" value={money(amount)} />
            <Row label="From" value="Current account" />
            <Row label="To" value="Holiday fund" />
            <Row label="Arrives" value="At once" />
          </dl>
          <button type="button" aria-disabled={busy || undefined} onClick={confirm} className={BUTTON}>
            {busy ? "Adding" : `Add ${money(amount)}`}
          </button>
        </>
      )}
      {step === "done" && (
        <>
          <div className="m-auto py-6 text-center">
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{money(amount)}</p>
            <p className="mt-1.5 text-sm text-muted-foreground">is in your holiday fund</p>
          </div>
          <button type="button" onClick={onDismiss} className={BUTTON}>
            Done
          </button>
        </>
      )}
    </FlowDialog>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  )
}

const BUTTON =
  "mt-auto min-h-14 w-full shrink-0 touch-manipulation rounded-2xl bg-primary px-4 text-base font-semibold text-primary-foreground outline-none transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97] aria-disabled:pointer-events-none aria-disabled:bg-muted aria-disabled:text-muted-foreground"
