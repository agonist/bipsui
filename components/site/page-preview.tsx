"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

import { SegmentedTabs } from "./segmented-tabs"

const SIZES = {
  Desktop: { width: 1280, height: 860 },
  Tablet: { width: 820, height: 900 },
  Phone: { width: 390, height: 800 },
} as const

type Size = keyof typeof SIZES

const NAMES = Object.keys(SIZES) as Size[]

/**
 * A page running in a frame as wide as the screen it stands for, shrunk to fit. A frame, and not the
 * page itself, so its breakpoints answer to that width and not to the reader's window.
 */
export function PagePreview({ slug, title }: { slug: string; title: string }) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const stage = React.useRef<HTMLDivElement>(null)
  const [room, setRoom] = React.useState<number>()
  // Until one is picked, a phone shows the phone and anything wider the desktop.
  const [picked, setPicked] = React.useState<Size>()
  const [run, setRun] = React.useState(0)
  const size = picked ?? (room !== undefined && room < 640 ? "Phone" : "Desktop")
  const { width, height } = SIZES[size]
  const scale = Math.min(1, (room ?? width) / width)

  React.useLayoutEffect(() => {
    const node = stage.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedTabs id={id} tabs={NAMES} value={size} onValueChange={setPicked} label="Screen size" />
        <div className="flex items-center">
          <button type="button" onClick={() => setRun((current) => current + 1)} className={ACTION}>
            <Icon>
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </Icon>
            Restart
          </button>
          <a href={`/view/${slug}`} target="_blank" className={ACTION}>
            <Icon>
              <path d="M14 4h6v6" />
              <path d="M20 4l-9 9" />
              <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
            </Icon>
            Full page
          </a>
        </div>
      </div>
      <div
        id={`${id}-panel-${size}`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${size}`}
        className={cn("preview-canvas rounded-3xl border", size !== "Desktop" && "sm:py-8")}
      >
        {/* As tall as the shrunk frame before it is measured too, so the text below stays put. */}
        <div
          ref={stage}
          className={cn(
            "relative flex justify-center overflow-hidden rounded-[1.4rem]",
            room === undefined && "max-sm:h-[46rem] sm:aspect-[1280/860]"
          )}
          style={room === undefined ? undefined : { height: Math.ceil(height * scale) }}
        >
          {room !== undefined && (
            // oxlint-disable-next-line react/iframe-missing-sandbox -- this site's own page, which keeps its theme in storage
            <iframe
              key={run}
              src={`/view/${slug}`}
              title={`${title}, running`}
              width={width}
              height={height}
              className={cn(
                "absolute top-0 max-w-none origin-top bg-background",
                size === "Desktop" ? "rounded-[1.4rem]" : "rounded-[1.4rem] border sm:rounded-[2rem]"
              )}
              style={{ scale }}
            />
          )}
        </div>
      </div>
    </div>
  )
}

const ACTION =
  "relative inline-flex h-8 touch-manipulation before:absolute before:inset-x-0 before:-inset-y-1.5 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-accent hover:text-foreground active:scale-[0.97]"

function Icon({ children }: { children: React.ReactNode }) {
  return (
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
      {children}
    </svg>
  )
}
