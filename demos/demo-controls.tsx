import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Buttons that play the world around a demo: a wallet that refuses, a chain that fails.
 * Dashed and quiet, so they read as part of the demo rather than of the component.
 */
export function DemoControls({ children }: { children: React.ReactNode }) {
  return (
    <div role="group" aria-label="Demo controls" className="flex flex-wrap justify-center gap-2">
      {children}
    </div>
  )
}

/** `pressed` marks a control that stays armed until the demo uses it, such as "Reject the next step". */
export function DemoButton({
  onClick,
  pressed,
  children,
}: {
  onClick: () => void
  pressed?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-7 touch-manipulation rounded-full border border-dashed px-3 text-xs select-none",
        "transition-[scale,color,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        pressed
          ? "border-solid border-foreground/20 bg-accent text-foreground"
          : "border-muted-foreground/35 text-muted-foreground hover:border-solid hover:bg-accent hover:text-foreground"
      )}
    >
      {children}
    </button>
  )
}
