"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { cn } from "@/lib/utils"

export interface SearchItem {
  href: string
  label: string
  group: string
  description?: string
}

/**
 * Search across every docs page, opened from the header or with ⌘K / Ctrl K. It opens and
 * closes without animation: people reach for it many times a session, mostly from the keyboard.
 */
export function CommandMenu({ items }: { items: SearchItem[] }) {
  const router = useRouter()
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState(0)
  const shortcut = React.useSyncExternalStore(
    noSubscription,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K"),
    () => "⌘K"
  )
  const listId = React.useId()

  const groups = React.useMemo(() => groupBy(search(items, query)), [items, query])
  // The order on screen, which is the order the arrow keys walk.
  const results = React.useMemo(() => groups.flatMap(([, groupItems]) => groupItems), [groups])

  const open = React.useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    setQuery("")
    setActive(0)
    dialog.showModal()
    inputRef.current?.focus()
  }, [])

  const close = React.useCallback(() => dialogRef.current?.close(), [])

  React.useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      if (dialogRef.current?.open) close()
      else open()
    }
    window.addEventListener("keydown", onShortcut)
    return () => window.removeEventListener("keydown", onShortcut)
  }, [open, close])

  function go(item: SearchItem | undefined) {
    if (!item) return
    close()
    router.push(item.href)
  }

  function move(to: number) {
    if (results.length === 0) return
    const next = (to + results.length) % results.length
    setActive(next)
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" })
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1 }
    if (event.key in moves) {
      event.preventDefault()
      move(moves[event.key])
    } else if (event.key === "Enter") {
      event.preventDefault()
      go(results[active])
    }
  }

  // Where each group starts in the flat list, so every option knows its position.
  const starts = groups.map((_, group) => groups.slice(0, group).reduce((sum, [, before]) => sum + before.length, 0))

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label="Search components"
        aria-keyshortcuts="Meta+K Control+K"
        className={cn(
          "inline-flex h-9 touch-manipulation items-center gap-2 rounded-4xl text-sm text-muted-foreground select-none",
          "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "w-9 justify-center hover:bg-accent hover:text-foreground",
          "md:w-60 md:justify-start md:border md:bg-card md:pr-1.5 md:pl-3 md:hover:bg-card"
        )}
      >
        <SearchIcon className="size-4 shrink-0" />
        <span className="hidden min-w-0 truncate md:inline">Search components…</span>
        <kbd className="ml-auto hidden h-6 shrink-0 items-center rounded-4xl border bg-muted px-2 font-sans text-[11px] font-medium md:inline-flex">
          {shortcut}
        </kbd>
      </button>

      {/* A click on the backdrop lands on the dialog itself, as its content fills the box. Esc closes it natively. */}
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the backdrop is a pointer-only way out */}
      <dialog
        ref={dialogRef}
        aria-label="Search components"
        onClick={(event) => event.target === event.currentTarget && close()}
        className="mx-auto mt-[12dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border bg-popover p-0 text-popover-foreground shadow-2xl backdrop:bg-black/30 dark:backdrop:bg-black/60"
      >
        <div className="flex items-center gap-2.5 border-b px-4">
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results.length > 0 ? `${listId}-${active}` : undefined}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="Search components"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          />
          <kbd className="hidden h-6 items-center rounded-4xl border bg-muted px-2 font-sans text-[11px] font-medium text-muted-foreground sm:inline-flex">
            Esc
          </kbd>
        </div>

        <div id={listId} role="listbox" aria-label="Pages" className="max-h-[min(60dvh,26rem)] overflow-y-auto p-2">
          {results.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-pretty text-muted-foreground">
              Nothing matches &ldquo;{query}&rdquo;.
            </p>
          )}
          {groups.map(([group, groupItems], groupIndex) => (
            <div key={group} role="group" aria-label={group} className="pb-1">
              <div className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">{group}</div>
              {groupItems.map((item, itemIndex) => {
                const position = starts[groupIndex] + itemIndex
                const selected = position === active
                return (
                  <Link
                    key={item.href}
                    id={`${listId}-${position}`}
                    href={item.href}
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    onPointerMove={() => setActive(position)}
                    onClick={close}
                    className={cn(
                      "flex items-baseline gap-3 rounded-xl px-3 py-2 text-sm",
                      selected ? "bg-accent text-accent-foreground" : "text-foreground"
                    )}
                  >
                    <span className="shrink-0 font-medium">{item.label}</span>
                    {item.description && (
                      <span className="truncate text-xs text-muted-foreground">{item.description}</span>
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </div>
      </dialog>
    </>
  )
}

function noSubscription() {
  return () => {}
}

/** Every word of the query must appear; titles that start with it come first. */
function search(items: SearchItem[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return items
  return items
    .map((item, order) => {
      const label = item.label.toLowerCase()
      const haystack = `${label} ${item.group} ${item.description ?? ""}`.toLowerCase()
      if (!words.every((word) => haystack.includes(word))) return null
      const rank = label.startsWith(words[0]) ? 0 : label.includes(words[0]) ? 1 : 2
      return { item, rank, order }
    })
    .filter((match) => match !== null)
    .toSorted((a, b) => a.rank - b.rank || a.order - b.order)
    .map((match) => match.item)
}

/** Groups in order of their best result. */
function groupBy(items: SearchItem[]) {
  const groups = new Map<string, SearchItem[]>()
  for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item])
  return [...groups]
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}
