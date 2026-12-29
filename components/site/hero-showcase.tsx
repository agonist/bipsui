"use client"

import * as React from "react"
import { motion } from "motion/react"
import Link from "next/link"

import LeverageSliderDemo from "@/demos/leverage-slider-demo"
import PaymentCardDemo from "@/demos/payment-card-demo"
import SwapWidgetDemo from "@/demos/swap-widget-demo"
import TransactionListDemo from "@/demos/transaction-list-demo"
import { shadcnCommand, usePackageManager } from "@/lib/package-manager"
import type { Theme } from "@/lib/themes"
import { FADE, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

import { CopyButton } from "./copy-button"
import { SegmentedTabs } from "./segmented-tabs"
import { ThemeSwatches } from "./theme-picker"

const SHOWCASE = {
  Swap: { slug: "swap-widget", title: "Swap Widget", group: "Crypto", Demo: SwapWidgetDemo },
  Card: { slug: "payment-card", title: "Payment Card", group: "Payments", Demo: PaymentCardDemo },
  Statement: { slug: "transaction-list", title: "Transaction List", group: "Payments", Demo: TransactionListDemo },
  Leverage: { slug: "leverage-slider", title: "Leverage Slider", group: "Crypto", Demo: LeverageSliderDemo },
}

const TABS = Object.keys(SHOWCASE) as (keyof typeof SHOWCASE)[]

/** The hero's live example: a few components in one frame, each with its install command, and the themes they can wear. */
export function HeroShowcase({ themes }: { themes: Theme[] }) {
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("Swap")
  const [manager] = usePackageManager()
  const reduceMotion = usePrefersReducedMotion()
  const { slug, title, group, Demo } = SHOWCASE[tab]
  const id = "showcase"

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 sm:justify-between">
        <SegmentedTabs id={id} tabs={TABS} value={tab} onValueChange={setTab} label="Example component" />
        <ThemeSwatches themes={themes} />
      </div>
      <div className="mt-5 rounded-3xl border bg-card">
        {/* One height for every tab, so switching never moves the page. */}
        <div
          id={`${id}-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${tab}`}
          className="preview-canvas grid min-h-[33rem] place-items-center rounded-t-3xl px-3 py-8 sm:min-h-[34rem] sm:px-8"
        >
          <motion.div
            key={tab}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={FADE}
            className="flex w-full justify-center"
          >
            <Demo />
          </motion.div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t py-1.5 pr-2 pl-5">
          <div className="flex min-w-0 items-baseline gap-2 text-sm">
            <span className="font-medium">{title}</span>
            <span className="text-muted-foreground">{group}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <code className="hidden font-mono text-xs text-muted-foreground sm:block">@bipsui/{slug}</code>
            <CopyButton value={shadcnCommand(manager, `add @bipsui/${slug}`)} label="Copy install command" />
            <Link
              href={`/components/${slug}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-sm font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]"
            >
              Docs
              <span aria-hidden className="text-muted-foreground">
                →
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
