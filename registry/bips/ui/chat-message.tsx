"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { plainChatText, readChatText, type ChatTextPiece } from "@/registry/bips/lib/chat-text"
import { usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface ChatMessageProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Who says it: the person, in a bubble at the end, or the assistant, in plain text at the start. */
  from: "person" | "assistant"
  /**
   * What is said. The assistant's text can have paragraphs, lists, **bold**, *italic* and `code`.
   * Anything that isn't text, such as a chart, is shown as it is.
   */
  children?: React.ReactNode
  /** More is on its way: words appear at an even pace, whatever the network does. A dot breathes until the first one. */
  writing?: boolean
  /** Said before the message by screen readers. Default "You" or "Assistant". */
  speaker?: string
}

/**
 * One thing said in a conversation. Words take their place as they are received and fade in one after the
 * other, so a line never moves once it is there, and neither does what is under it.
 */
export function ChatMessage({
  from,
  children,
  writing = false,
  speaker = from === "person" ? "You" : "Assistant",
  className,
  ...props
}: ChatMessageProps) {
  const person = from === "person"
  const text = typeof children === "string" ? children : undefined
  const answer = !person && text !== undefined

  return (
    <div
      {...props}
      data-from={from}
      // ChatThread reads this out, once it is whole.
      data-announce={answer && !writing ? plainChatText(text) : undefined}
      className={cn(
        "relative min-w-0 text-[0.9375rem] leading-6 [overflow-wrap:anywhere]",
        // New messages come in. The ones that were there when the page opened just are.
        "transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
        "group-data-[live]/chat:starting:opacity-0 motion-safe:group-data-[live]/chat:starting:translate-y-1.5",
        person && "ms-auto w-fit max-w-[85%] rounded-[1.25rem] rounded-ee-md bg-muted px-4 py-2.5",
        className
      )}
    >
      <span className="sr-only">{speaker}: </span>
      {answer ? (
        <Answer text={text} writing={writing} />
      ) : text !== undefined ? (
        <p dir="auto" className="whitespace-pre-wrap">
          {text}
        </p>
      ) : (
        children
      )}
      {writing && !text?.trim() && (children === undefined || text !== undefined) && (
        <span aria-hidden className="flex h-6 items-center">
          {/* It waits a moment: an answer that comes at once needs no sign that it is coming. */}
          <span className="block transition-opacity delay-150 duration-300 group-data-[live]/chat:starting:opacity-0">
            <span className="block size-2.5 animate-pulse rounded-full bg-foreground/70 [animation-duration:1.4s]" />
          </span>
        </span>
      )}
    </div>
  )
}

/** The assistant's text, with its lists and its bold. */
function Answer({ text, writing }: { text: string; writing: boolean }) {
  const lines = React.useMemo(() => layLines(text, writing), [text, writing])
  const until = useWordsIn(lines, writing)

  return (
    <div className="space-y-2.5">
      {lines.map(({ block, items }, index) => {
        if (block.type !== "list") {
          return (
            <p
              key={index}
              dir="auto"
              className={cn("whitespace-pre-line", block.type === "heading" && "font-semibold")}
            >
              <Line pieces={items[0]} until={until} />
            </p>
          )
        }
        const List = block.ordered ? "ol" : "ul"
        return (
          <List
            key={index}
            dir="auto"
            start={block.ordered && block.start !== 1 ? block.start : undefined}
            className={cn("space-y-1 ps-5", block.ordered ? "list-decimal" : "list-disc")}
          >
            {items.map((pieces, position) => (
              <li
                key={position}
                className={cn(
                  "ps-1 whitespace-pre-line marker:tabular-nums marker:transition-colors marker:duration-300",
                  // Its mark comes with its first word.
                  until !== undefined && (pieces[0]?.words[0]?.end ?? 0) > until
                    ? "marker:text-transparent"
                    : "marker:text-muted-foreground"
                )}
              >
                <Line pieces={pieces} until={until} />
              </li>
            ))}
          </List>
        )
      })}
    </div>
  )
}

/** `until`: how much of the text to show, in characters. All of it when there is none. */
function Line({ pieces, until }: { pieces: Piece[]; until?: number }) {
  return pieces.map(({ text, words, bold, italic, code }, index) => {
    const content =
      until === undefined
        ? text
        : words.map((word) => (
            <span
              key={word.end}
              className={cn("transition-opacity duration-300 ease-out", word.end > until && "opacity-0")}
            >
              {word.text}
            </span>
          ))
    if (code) {
      return (
        <code key={index} dir="ltr" className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.875em]">
          {content}
        </code>
      )
    }
    if (bold) {
      return (
        <strong key={index} className="font-semibold">
          {content}
        </strong>
      )
    }
    if (italic) return <em key={index}>{content}</em>
    return <React.Fragment key={index}>{content}</React.Fragment>
  })
}

interface Piece extends ChatTextPiece {
  /** Its words, and where each one ends, counted in characters from the start of the message. */
  words: { text: string; end: number }[]
}

/** The text as blocks, with every word's place in the message. */
function layLines(text: string, open: boolean) {
  let end = 0
  const lay = (piece: ChatTextPiece): Piece => ({
    ...piece,
    // Each with the space after it. A very long one, such as an address or a line of Japanese, comes in parts.
    words: (piece.text.match(/\S{1,24}\s*|\s+/gu) ?? []).map((word) => ({ text: word, end: (end += word.length) })),
  })
  return readChatText(text, { open }).map((block) => ({
    block,
    items: (block.type === "list" ? block.items : [block.pieces]).map((pieces) => pieces.map(lay)),
  }))
}

/** How long it takes to catch up with most of what has arrived, in milliseconds. */
const CATCH_UP_MS = 180
/** It never goes slower than this, in characters a second. */
const SLOWEST = 80
/** The last words are still fading in for this long, in milliseconds. */
const FADE_MS = 350

/**
 * How far to show the text, in characters. Text comes in bursts, and this goes at an even pace, a whole word
 * at a time. It is never far behind: the more there is to catch up with, the faster it goes. Once the last
 * word is in there is no limit, and it is ordinary text: easy to select, and to find on the page.
 */
function useWordsIn(lines: ReturnType<typeof layLines>, writing: boolean) {
  const reduceMotion = usePrefersReducedMotion()
  const [arriving, setArriving] = React.useState(writing)
  if (writing && !arriving) setArriving(true)
  const [shown, setShown] = React.useState(0)
  /** The same between two words. */
  const position = React.useRef(0)

  React.useEffect(() => {
    if (!arriving) return
    const ends = lines.flatMap(({ items }) => items.flat().flatMap(({ words }) => words.map((word) => word.end)))
    const goal = ends[ends.length - 1] ?? 0
    // The last word may not be whole yet.
    if (writing) ends.pop()

    let timer: number | undefined
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const elapsed = Math.max(0, now - last)
      last = now
      const from = Math.min(position.current, goal)
      const even = (SLOWEST * elapsed) / 1000
      const behind = (goal - from) * (1 - Math.exp(-elapsed / CATCH_UP_MS))
      const at = reduceMotion ? goal : Math.min(goal, from + Math.max(even, behind))
      position.current = at
      setShown(Math.max(0, ...ends.filter((end) => end <= at)))
      // At the end of what there is: more text starts this again.
      if (at < goal) frame = requestAnimationFrame(step)
      else if (!writing) timer = window.setTimeout(() => setArriving(false), FADE_MS)
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [lines, writing, arriving, reduceMotion])

  return arriving ? shown : undefined
}
