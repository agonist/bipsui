"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { cn } from "@/lib/utils"
import { FADE_OUT, REVEAL, REVEAL_OUT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"
import { compareMoney, formatMoney, fromMinorUnits, toMinorUnits } from "@/registry/bips/lib/payment-format"
import { RollingNumber } from "@/registry/bips/ui/rolling-number"

export interface PaymentLine {
  /** Stable id, so a line that comes or goes moves the others along. */
  id: string
  /** What it is for: "Delivery", "2 × Olive oil, 500 ml". */
  label: React.ReactNode
  /** Decimal string in the summary's currency. Below zero for a discount: "-5.00". */
  amount: string
  /** A second line under the label. */
  description?: React.ReactNode
  /** What it looks like: a photo or a drawing, cut to a rounded square in front of the label. */
  picture?: React.ReactNode
  /** Already part of the other amounts, such as VAT in shop prices: shown under the total, not added to it. */
  included?: boolean
  /** What this line says when it costs nothing, instead of the summary's `freeLabel`: "–" for a discount not used. */
  freeLabel?: string
}

export interface PaymentSummaryProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** What makes up the total, in the order to list it. */
  lines: readonly PaymentLine[]
  /** ISO 4217 code, such as "EUR". Amounts keep its own precision. */
  currency: string
  /** Default "Total". */
  totalLabel?: React.ReactNode
  /** What a line that costs nothing says. Default "Free". */
  freeLabel?: string
  /** Between the lines and the total, such as a field for a promo code. */
  children?: React.ReactNode
  /** BCP 47 locale for the amounts. Default "en-US". */
  locale?: string
}

/**
 * What a payment is made of, and what it comes to. The total is added up here, to the cent, from the
 * amounts as they are shown: it can't disagree with the lines above it.
 */
export function PaymentSummary({
  lines,
  currency,
  totalLabel = "Total",
  freeLabel = "Free",
  children,
  locale = "en-US",
  className,
  ...props
}: PaymentSummaryProps) {
  const reduceMotion = usePrefersReducedMotion()
  const added = lines.filter((line) => !line.included)
  const included = lines.filter((line) => line.included)
  const total = totalOf(lines, currency)
  const money = (value: string | number) => formatMoney(value, currency, { locale })
  const mark = new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === "decimal")?.value

  return (
    <div {...props} className={cn("@container relative w-full text-sm", className)}>
      <dl>
        <AnimatePresence initial={false}>
          {added.map((line, index) => {
            const sign = compareMoney(line.amount, "0")
            return (
              <motion.div
                key={line.id}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto", transition: REVEAL }}
                exit={
                  reduceMotion
                    ? { opacity: 0, transition: FADE_OUT }
                    : { opacity: 0, height: 0, transition: REVEAL_OUT }
                }
                className="overflow-hidden"
              >
                <div
                  className={cn(
                    "flex flex-wrap justify-between gap-x-4 leading-5",
                    line.picture ? "items-center py-2" : "py-1.5",
                    // Set apart from the things above it.
                    !line.picture && added[index - 1]?.picture && "pt-4"
                  )}
                >
                  <dt className={cn("min-w-0 flex-1 basis-24", line.picture && "flex basis-44 items-center gap-3.5")}>
                    {line.picture && (
                      <span
                        aria-hidden
                        className="grid size-[56px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-muted *:size-full *:object-cover"
                      >
                        {line.picture}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "text-pretty [overflow-wrap:break-word]",
                          line.picture ? "font-medium" : "text-muted-foreground"
                        )}
                      >
                        {line.label}
                      </span>
                      {line.description && (
                        <span className="block text-[0.8125rem] text-pretty text-muted-foreground tabular-nums">
                          {line.description}
                        </span>
                      )}
                    </span>
                  </dt>
                  <dd
                    className={cn("ms-auto tabular-nums", line.picture && "font-medium", sign < 0 && "text-positive")}
                    style={{ fontSize: fit(money(line.amount), 0.875) }}
                  >
                    <bdi>{sign === 0 ? (line.freeLabel ?? freeLabel) : money(line.amount)}</bdi>
                  </dd>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
        {children && <div className="py-2">{children}</div>}
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 border-t pt-3.5">
          <dt className="text-base font-semibold">{totalLabel}</dt>
          <dd className="ms-auto font-semibold tracking-tight" style={{ fontSize: fit(money(total), 1.25) }}>
            <RollingNumber value={total} format={money} decimalSeparator={mark} />
          </dd>
        </div>
        {included.map((line) => (
          <div
            key={line.id}
            className="mt-0.5 flex flex-wrap justify-end gap-x-1 text-end text-[0.8125rem] leading-5 text-muted-foreground"
          >
            <dt>{line.label}</dt>
            <dd className="tabular-nums">
              <bdi>{money(line.amount)}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** The text size for an amount: `rem`, or smaller when it is too long for the card, so it never runs off. */
function fit(amount: string, rem: number) {
  return `min(${rem}rem, ${(165 / amount.length).toFixed(1)}cqi)`
}

/**
 * What the lines come to, as a decimal string: `totalOf([{ id: "a", label: "A", amount: "0.10" }, …], "EUR")`
 * → `"0.30"`. Included lines are left out. Each amount is cut to the currency's precision first, as it is
 * shown, so the total is the sum of what people read.
 */
export function totalOf(lines: readonly PaymentLine[], currency: string): string {
  const total = lines
    .filter((line) => !line.included)
    .reduce((sum, line) => sum + toMinorUnits(line.amount, currency), BigInt(0))
  return fromMinorUnits(total, currency)
}
