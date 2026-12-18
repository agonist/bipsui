"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

import { CopyButton } from "./copy-button"
import { HighlightedCode } from "./highlighted-code"
import { SegmentedTabs } from "./segmented-tabs"

const TABS = ["Preview", "Code"] as const

export function ComponentPreview({
  children,
  code,
  codeHtml,
  compact = false,
  className,
}: {
  children: React.ReactNode
  code: string
  codeHtml: string
  /** A shorter stage, for the smaller examples further down a page. */
  compact?: boolean
  className?: string
}) {
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("Preview")
  // Bumping the key mounts the example again, so its entrance and first state can be seen twice.
  const [run, setRun] = React.useState(0)
  const id = React.useId().replace(/[^\w-]/g, "")
  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <SegmentedTabs id={id} tabs={TABS} value={tab} onValueChange={setTab} label="Example" />
        {tab === "Preview" && (
          <button
            type="button"
            onClick={() => setRun((current) => current + 1)}
            className="inline-flex h-8 touch-manipulation items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-accent hover:text-foreground active:scale-[0.97]"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-3.5"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            Restart
          </button>
        )}
      </div>
      <div className="relative rounded-3xl border bg-card">
        <div
          id={`${id}-panel-Preview`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-Preview`}
          hidden={tab !== "Preview"}
          className={cn(
            "preview-canvas flex items-center justify-center rounded-3xl p-4 sm:p-10",
            compact ? "min-h-[14rem] sm:min-h-[16rem]" : "min-h-[18rem] sm:min-h-[22rem]"
          )}
        >
          <React.Fragment key={run}>{children}</React.Fragment>
        </div>
        {tab === "Code" && (
          // The copy button sits outside the scrolling box, so it stays in reach while the code scrolls.
          <div id={`${id}-panel-Code`} role="tabpanel" aria-labelledby={`${id}-tab-Code`} className="relative">
            <div className="absolute top-0 right-0 z-10 rounded-tr-3xl bg-card p-2 shadow-[-14px_0_10px_var(--color-card)]">
              <CopyButton value={code} label="Copy example code" />
            </div>
            <div className="max-h-[32rem] overflow-y-auto rounded-3xl">
              <HighlightedCode html={codeHtml} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
