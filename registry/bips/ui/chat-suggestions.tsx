"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

export interface ChatSuggestion {
  /** What the button says. */
  label: string
  /** What it sends, when that is more than what it says. */
  text?: string
  /** A small mark in front of the words. */
  icon?: React.ReactNode
}

export interface ChatSuggestionsProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Things to say, as text or with a shorter label. Three or four are enough. */
  suggestions: readonly (string | ChatSuggestion)[]
  /** Called with what to send. `shown` is what the button says, for the conversation on the screen. */
  onPick: (text: string, details: { shown: string }) => void
  /** Names the group for screen readers. Default "Suggestions". */
  label?: string
  /** Nothing can be sent now: they stay, and do nothing. */
  held?: boolean
}

/** Things to say with one press: to start a conversation, or as answers to what the assistant asked. */
export function ChatSuggestions({
  suggestions,
  onPick,
  label = "Suggestions",
  held = false,
  className,
  ...props
}: ChatSuggestionsProps) {
  return (
    <div
      role="group"
      aria-label={label}
      {...props}
      className={cn(
        // Out of reach until they can be seen.
        "relative flex flex-wrap gap-2 transition-[opacity,visibility] delay-200 duration-200 group-data-[live]/chat:starting:invisible group-data-[live]/chat:starting:opacity-0",
        className
      )}
    >
      {suggestions.map((suggestion) => {
        const { label: words, text = words, icon } = typeof suggestion === "string" ? { label: suggestion } : suggestion
        return (
          <button
            key={text}
            type="button"
            aria-disabled={held || undefined}
            onClick={() => {
              if (!held) onPick(text, { shown: words })
            }}
            className={cn(
              "relative inline-flex min-h-9 max-w-full cursor-pointer touch-manipulation items-center gap-2 rounded-2xl border bg-card px-3.5 py-1.5 text-start text-[0.8125rem] leading-5 font-medium text-card-foreground select-none before:absolute before:-inset-x-1 before:-inset-y-1 hover:bg-accent aria-disabled:cursor-default",
              "transition-[scale,background-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none aria-disabled:opacity-50"
            )}
          >
            {icon && (
              <span aria-hidden className="grid size-4 shrink-0 place-items-center text-muted-foreground *:size-full">
                {icon}
              </span>
            )}
            <bdi className="min-w-0 [overflow-wrap:anywhere]">{words}</bdi>
          </button>
        )
      })}
    </div>
  )
}
