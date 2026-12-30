"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/** Something to write instead of typing it. */
export interface ChatOption {
  /** Unique in its list. */
  id: string
  label: string
  /** A second line, such as an example or an @name. */
  description?: string
  /** A mark in front of the words: an icon or a face. */
  icon?: React.ReactNode
  /** What it writes. */
  text: string
  /** The part of the text that is an example: it ends up selected, so that typing replaces it. */
  blank?: string
}

export interface ChatOptionGroup {
  /** A heading above them. */
  label?: string
  options: readonly ChatOption[]
}

/** A list that opens while somebody types: everything that can be asked, or people. */
export interface ChatCompletion {
  /** What opens the list when it is typed, such as "/" or "@". */
  trigger: string
  /** Names the list for screen readers. */
  label: string
  /** What there is for what was typed after the trigger. */
  options?: (query: string) => readonly ChatOptionGroup[]
  /** In place of `options`, the same from a server. What comes too late is left out, and when it fails nothing opens. */
  load?: (query: string) => Promise<readonly ChatOptionGroup[]>
  /** Only when the text begins with it, as with commands. Otherwise it can begin any word. */
  atStart?: boolean
  /** Adds a button to the field that opens the same list, for whoever doesn't know the key. `label` is its name. */
  button?: { label: string; icon: React.ReactNode }
  /** Said when nothing matches. Without it, the list then goes away. */
  empty?: string
}

interface Typing {
  completion: ChatCompletion
  /** What a pick takes the place of. */
  start: number
  end: number
  /** What was typed after the trigger. */
  query: string
}

/** What is being typed at the caret, when that opens a list. */
export function findTyping(text: string, caret: number, completions: readonly ChatCompletion[]): Typing | undefined {
  const before = text.slice(0, caret)
  for (const completion of completions) {
    const { trigger, atStart } = completion
    const start = atStart ? (before.startsWith(trigger) ? 0 : -1) : before.lastIndexOf(trigger)
    if (start < 0) continue
    // "ada@example.com" isn't somebody's name.
    if (start > 0 && !/[\s("“]/.test(before[start - 1])) continue
    const query = before.slice(start + trigger.length)
    // A command can be looked for with a few words. Anything else is over at the next space.
    if (atStart ? query.includes("\n") : /\s/.test(query)) continue
    const end = atStart ? text.length : caret + /^\w*/.exec(text.slice(caret))![0].length
    return { completion, start, end, query }
  }
}

/** Without accents or capitals: "Zoé" is found by "zoe". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/** The options in which each word of the query begins a word of the label or the description. */
export function filterOptions(groups: readonly ChatOptionGroup[], query: string): ChatOptionGroup[] {
  return filterBy(groups, query, ({ label, description = "" }) => `${label} ${description}`)
}

function filterBy(groups: readonly ChatOptionGroup[], query: string, wordsOf: (option: ChatOption) => string) {
  const words = plain(query).split(/\s+/).filter(Boolean)
  return groups.flatMap((group) => {
    const options = group.options.filter((option) => {
      const parts = plain(wordsOf(option)).split(/[^\p{L}\p{N}_]+/u)
      return words.every((word) => parts.some((part) => part.startsWith(word)))
    })
    return options.length > 0 ? [{ ...group, options }] : []
  })
}

/** Writes in a field as if it was typed, so that the browser's undo takes it back. Then it selects the `blank`. */
export function write(field: HTMLTextAreaElement, text: string, [start, end]: [number, number], blank?: string) {
  field.focus({ preventScroll: true })
  field.setSelectionRange(start, end)
  // Old, and still the only way in that leaves the undo whole.
  if (!document.execCommand?.("insertText", false, text)) {
    field.setRangeText(text, start, end, "end")
    field.dispatchEvent(new Event("input", { bubbles: true }))
  }
  const at = blank ? start + text.lastIndexOf(blank) : -1
  if (blank && at >= start) field.setSelectionRange(at, at + blank.length)
}

/** Somebody who types quickly asks once. */
const PAUSE_MS = 120

export interface CompletionsOptions {
  completions: readonly ChatCompletion[]
  field: React.RefObject<HTMLTextAreaElement | null>
  /** The field with everything that belongs to it. A press outside closes the list. */
  root: React.RefObject<HTMLElement | null>
  value: string
  /** Where the caret is, or nothing while text is selected. */
  caret: number | undefined
}

/** What Chat Input does with its completions. */
export function useCompletions({ completions, field, root, value, caret }: CompletionsOptions) {
  const id = React.useId()
  /** Opened with the button, whatever is in the field. */
  const [opened, setOpened] = React.useState<{ completion: ChatCompletion; instant: boolean; value: string }>()
  /** Where it was closed with Escape or a press beside it. It stays away for as long as they are typing there. */
  const [closed, setClosed] = React.useState<string>()
  const [loaded, setLoaded] = React.useState<{ trigger: string; query: string; groups: readonly ChatOptionGroup[] }>()
  const [picked, setPicked] = React.useState<{ key: string; index: number }>({ key: "", index: 0 })

  const typed = caret === undefined ? undefined : findTyping(value, caret, completions)
  // It is about the field as it was. Anything typed since then is what they went on with.
  const byButton = opened && opened.value === value ? opened : undefined
  const current = completions.find(({ trigger }) => trigger === byButton?.completion.trigger)
  const typing: Typing | undefined = current ? { completion: current, start: 0, end: value.length, query: "" } : typed
  const trigger = typing?.completion.trigger
  const query = typing?.query ?? ""
  const place = typing ? `${trigger}${typing.start}` : undefined
  const key = `${place}:${query}`
  if (closed !== undefined && closed !== place) setClosed(undefined)

  const load = React.useRef<ChatCompletion["load"]>(undefined)
  React.useLayoutEffect(() => {
    load.current = typing?.completion.load
  })
  const loads = Boolean(typing?.completion.load)
  React.useEffect(() => {
    if (!loads || trigger === undefined) return
    let late = false
    const timer = window.setTimeout(() => {
      load.current?.(query).then(
        (groups) => {
          if (!late) setLoaded({ trigger, query, groups })
        },
        () => {
          if (!late) setLoaded(undefined)
        }
      )
    }, PAUSE_MS)
    return () => {
      late = true
      window.clearTimeout(timer)
    }
  }, [loads, trigger, query])

  let groups: readonly ChatOptionGroup[] | undefined
  if (typing && (byButton || closed !== place)) {
    if (typing.completion.options) groups = typing.completion.options(query)
    // What was found for the letters before is there until the answer for these, as far as it still fits. Whoever types
    // quickly and presses Enter must never get somebody else, such as everybody who is "new to you" for "@n".
    else if (loaded && loaded.trigger === trigger) {
      groups =
        loaded.query === query ? loaded.groups : filterBy(loaded.groups, query, ({ label, text }) => `${label} ${text}`)
    }
  }
  const options = groups?.flatMap((group) => group.options) ?? []
  const known = !typing?.completion.load || loaded?.query === query
  const open = groups !== undefined && (options.length > 0 || (known && Boolean(typing?.completion.empty)))
  // What is written out in full is what they mean, wherever it is in the list: "@ben" isn't the "@benny" above it.
  const written = typing && value.slice(typing.start, typing.end).toLowerCase()
  const exact = options.findIndex(({ text }) => text.toLowerCase() === written)
  const index = picked.key === key ? Math.min(picked.index, options.length - 1) : Math.max(exact, 0)
  // The next time it opens it starts at the top.
  if (!open && picked.key) setPicked({ key: "", index: 0 })
  const listId = `${id}-list`
  const optionId = (at: number) => `${id}-option-${at}`

  const close = React.useCallback(() => {
    setOpened(undefined)
    setClosed(place)
  }, [place])

  React.useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) close()
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [open, close, root])

  function pick(option: ChatOption) {
    const node = field.current
    if (!node || !typing) return
    const { start, end, completion } = typing
    // A word goes on with a space, unless there is one already.
    const space = completion.atStart || /^\s/.test(value.slice(end)) ? "" : " "
    setOpened(undefined)
    write(node, option.text + space, [start, end], option.blank)
  }

  function move(to: number) {
    const next = (to + options.length) % options.length
    setPicked({ key, index: next })
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" })
  }

  /** For the field, before it does anything with the key itself. True when the list has used it. */
  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!open || !typing || event.nativeEvent.isComposing || event.keyCode === 229) return false
    const option = options[index]
    switch (event.key) {
      case "Escape":
        close()
        break
      case "ArrowDown":
      case "ArrowUp":
        if (!option) return false
        move(index + (event.key === "ArrowDown" ? 1 : -1))
        break
      case "Enter":
      case "Tab":
        // Written out already: then Enter is to send it, and Tab to leave.
        if (!option || event.shiftKey || index === exact) return false
        pick(option)
        break
      default:
        return false
    }
    event.preventDefault()
    return true
  }

  return {
    /** The trigger of the list that is open. */
    open: open ? trigger : undefined,
    close,
    onKeyDown,
    /** Opens the list without its trigger, or closes it when it is there. */
    toggle(completion: ChatCompletion, instant: boolean) {
      if (open && trigger === completion.trigger) close()
      else setOpened({ completion, instant, value })
    },
    /** What the field says about the list to screen readers. */
    fieldProps: {
      "aria-autocomplete": completions.length > 0 ? ("list" as const) : undefined,
      "aria-controls": open ? listId : undefined,
      "aria-activedescendant": open && options.length > 0 ? optionId(index) : undefined,
    },
    list: open && typing && groups && (
      <CompletionList
        id={listId}
        optionId={optionId}
        label={typing.completion.label}
        empty={typing.completion.empty}
        groups={groups}
        active={index}
        // It is in the way of nobody who types: only a press on the button gets a motion.
        moves={byButton !== undefined && !byButton.instant}
        onActive={(at) => setPicked({ key, index: at })}
        onPick={pick}
      />
    ),
  }
}

function CompletionList({
  id,
  optionId,
  label,
  empty,
  groups,
  active,
  moves,
  onActive,
  onPick,
}: {
  id: string
  optionId: (index: number) => string
  label: string
  empty?: string
  groups: readonly ChatOptionGroup[]
  active: number
  moves: boolean
  onActive: (index: number) => void
  onPick: (option: ChatOption) => void
}) {
  const count = groups.reduce((sum, { options }) => sum + options.length, 0)
  /** The options of all groups are one list to the arrow keys. */
  const before = (group: number) => groups.slice(0, group).reduce((sum, { options }) => sum + options.length, 0)
  return (
    <div
      // The focus stays in the field, and so does a phone's keyboard.
      onPointerDown={(event) => event.preventDefault()}
      className={cn(
        "absolute inset-x-0 bottom-full z-20 mb-2 cursor-default overflow-hidden rounded-3xl border bg-popover text-popover-foreground shadow-lg",
        moves &&
          "origin-bottom transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.98]"
      )}
    >
      <div
        id={id}
        role="listbox"
        aria-label={label}
        className="@container max-h-[min(26rem,50dvh)] [scrollbar-width:thin] overflow-y-auto overscroll-contain p-1.5"
      >
        {groups.map((group, at) => {
          const heading = group.label ? `${id}-group-${at}` : undefined
          return (
            <div key={group.label ?? at} role="group" aria-labelledby={heading}>
              {group.label && (
                <div id={heading} className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                  {group.label}
                </div>
              )}
              {group.options.map((option, place) => {
                const index = before(at) + place
                return (
                  // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- The keys go to the field, which keeps the focus
                  <div
                    key={option.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === active}
                    // The list can open under a pointer that isn't used: only one that moves counts.
                    onPointerMove={() => {
                      if (index !== active) onActive(index)
                    }}
                    onClick={() => onPick(option)}
                    className={cn(
                      "flex min-h-11 cursor-pointer touch-manipulation scroll-my-1.5 items-center gap-3 rounded-2xl px-3 py-1.5 select-none active:bg-accent",
                      // With the heading above it.
                      group.label && place === 0 && "scroll-mt-9",
                      index === active && "bg-accent text-accent-foreground"
                    )}
                  >
                    {option.icon && (
                      <span aria-hidden className="grid shrink-0 place-items-center">
                        {option.icon}
                      </span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-x-3 @md:flex-row @md:flex-wrap @md:items-baseline">
                      <bdi className="min-w-0 text-sm leading-5 font-medium [overflow-wrap:anywhere]">
                        {option.label}
                      </bdi>
                      {option.description && (
                        <bdi className="max-w-full min-w-0 truncate text-[0.8125rem] leading-5 text-muted-foreground @md:ms-auto">
                          {option.description}
                        </bdi>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          )
        })}
        {count === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">{empty}</p>}
      </div>
      <output className="sr-only">
        {count === 0 ? empty : `${count} ${count === 1 ? "suggestion" : "suggestions"}`}
      </output>
    </div>
  )
}
