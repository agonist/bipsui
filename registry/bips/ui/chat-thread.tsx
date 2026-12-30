"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { EASE_OUT_CSS, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface ChatThreadProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Messages, activity lines and cards, oldest first. */
  children?: React.ReactNode
  /** Shown while there is nothing yet: a greeting, and suggestions to start from. */
  empty?: React.ReactNode
  /** Classes for the messages' column. In a wide window, "mx-auto max-w-2xl" keeps the lines short. */
  contentClassName?: string
  /** Names the conversation for screen readers. Default "Conversation". */
  label?: string
  /** Names the button back to the end for screen readers. Default "Go to the latest message". */
  latestLabel?: string
}

/** Room above the first message, in pixels: a new question stops this far from the top. */
const ROOM = 20
/** This close to the end counts as being there, in pixels. */
const NEAR = 24
/** The button back shows up from this far, in pixels. */
const FAR = 80
const GLIDE_MS = 240

/**
 * A conversation that holds still. A new question goes to the top and its answer fills the room under it,
 * so nothing moves while it is read. A longer answer is followed, until the person scrolls up to read.
 * Give it a height, or put it in a flex column that has one.
 */
export function ChatThread({
  children,
  empty,
  label = "Conversation",
  latestLabel = "Go to the latest message",
  contentClassName,
  className,
  ...props
}: ChatThreadProps) {
  const reduceMotion = usePrefersReducedMotion()
  const box = React.useRef<HTMLDivElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const news = React.useRef<HTMLSpanElement>(null)
  const [away, setAway] = React.useState(false)
  const [live, setLive] = React.useState(false)
  /** The person's last message. Undefined until there is a conversation to look at. */
  const question = React.useRef<Element | null | undefined>(undefined)
  /** The question the room under it was made for. None for a conversation that was already there. */
  const asked = React.useRef<HTMLElement | null>(null)
  /** Staying at the end, as the person hasn't scrolled up. */
  const following = React.useRef(true)
  const lastTop = React.useRef(0)
  /** The window's size at the last look. */
  const size = React.useRef("")
  /** Something in the conversation has the focus. */
  const focused = React.useRef(false)
  const told = React.useRef(new WeakMap<Element, string>())
  const isEmpty = React.Children.toArray(children).length === 0

  const place = React.useCallback(
    ({ toEnd = false, still = false }: { toEnd?: boolean; still?: boolean } = {}) => {
      const view = box.current
      const content = list.current
      if (!view || !content) return
      const first = question.current === undefined
      const questions = content.querySelectorAll<HTMLElement>("[data-from=person]")
      const latest = questions[questions.length - 1] ?? null
      const isNew = !first && latest !== null && latest !== question.current
      // Whatever an empty thread is filled with is where it starts, such as a conversation that has loaded.
      question.current = isEmpty ? undefined : latest
      if (isNew) asked.current = latest
      if (!latest) asked.current = null
      if (isNew || toEnd || isEmpty) following.current = true

      const height = asked.current ? `${asked.current.offsetTop - ROOM + view.clientHeight}px` : ""
      if (content.style.minHeight !== height) content.style.minHeight = height

      const from = view.scrollTop
      // Not scrollHeight: it counts the glide.
      const end = Math.max(0, content.offsetHeight - view.clientHeight)
      if (following.current && Math.abs(end - from) >= 1) view.scrollTop = end
      lastTop.current = view.scrollTop
      setAway(!following.current && below(view, content) > FAR)

      // A window that changed, such as for a phone's keyboard, moves things itself.
      const now = `${view.clientWidth} ${view.clientHeight}`
      const resized = now !== size.current
      size.current = now

      // It is where it should be already; the way there is drawn. Never further than one screen.
      const distance = Math.min(view.scrollTop - from, view.clientHeight)
      if (distance < 1 || first || resized || still || reduceMotion || typeof content.animate !== "function") return
      // Added to a glide that is still going, so words that come in quickly make one movement.
      content.animate([{ transform: `translateY(${distance}px)` }, { transform: "translateY(0px)" }], {
        duration: GLIDE_MS,
        easing: EASE_OUT_CSS,
        composite: "add",
      })
    },
    [reduceMotion, isEmpty]
  )

  // Before the browser paints, whatever changed.
  React.useLayoutEffect(() => {
    place()
    // What had the focus is gone, such as a suggestion that was picked: it stays in the conversation.
    if (focused.current && document.activeElement === document.body) box.current?.focus({ preventScroll: true })
  })

  // Words that arrive, a picture that loads, a keyboard that opens: sizes change between renders too.
  React.useEffect(() => {
    const observer = new ResizeObserver(() => place())
    if (box.current) observer.observe(box.current)
    if (list.current) observer.observe(list.current)
    return () => observer.disconnect()
  }, [place])

  // What a conversation opens with doesn't come in: only what is added from then on.
  React.useEffect(() => {
    if (isEmpty) return
    const frame = requestAnimationFrame(() => setLive(true))
    return () => {
      cancelAnimationFrame(frame)
      setLive(false)
    }
  }, [isEmpty])

  // Reads out what is new once it is whole, rather than word by word.
  const opened = React.useRef(false)
  React.useEffect(() => {
    const fresh: string[] = []
    for (const node of Array.from(list.current?.querySelectorAll("[data-announce]") ?? [])) {
      const text = node.getAttribute("data-announce") ?? ""
      if (told.current.get(node) === text) continue
      told.current.set(node, text)
      if (opened.current && text) fresh.push(text)
    }
    opened.current = !isEmpty
    if (fresh.length > 0 && news.current) news.current.textContent = fresh.join("\n")
  })

  return (
    <div
      {...props}
      data-live={live || undefined}
      className={cn("group/chat relative flex min-h-0 w-full flex-1 flex-col", className)}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- It only watches where the focus is */}
      <div
        ref={box}
        role="log"
        // Said by the line below instead: a log would read out every word as it arrives.
        aria-live="off"
        aria-label={label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Scrolled with the arrow keys
        tabIndex={0}
        onScroll={(event) => {
          const view = event.currentTarget
          const content = list.current
          if (!content) return
          const { scrollTop } = view
          const gap = content.offsetHeight - view.clientHeight - scrollTop
          // However slowly they go up, they aren't pulled back.
          if (gap <= 1) following.current = true
          else if (scrollTop < lastTop.current) following.current = false
          else if (scrollTop > lastTop.current && gap < NEAR) following.current = true
          lastTop.current = scrollTop
          setAway(!following.current && below(view, content) > FAR)
        }}
        onFocus={() => {
          focused.current = true
        }}
        // Not called for what is taken away with the focus still on it.
        onBlur={() => {
          focused.current = false
        }}
        className={cn(
          "min-h-0 flex-1 [scrollbar-width:thin] overflow-x-hidden overflow-y-auto overscroll-contain outline-none [overflow-anchor:none]",
          // Text fades under both edges, on any background.
          "[mask-image:linear-gradient(to_bottom,transparent,black_1.25rem,black_calc(100%-1.25rem),transparent)]"
        )}
      >
        <div
          ref={list}
          className={cn(
            "relative flex min-h-full flex-col gap-3 px-5 pt-[20px] pb-6 [&>[data-from=person]:not(:first-child)]:mt-5",
            contentClassName
          )}
        >
          {isEmpty ? empty : children}
        </div>
      </div>
      {/* The ring is drawn here, as the fading edges would fade it too. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-1 rounded-2xl ring-ring/50 [[role=log]:focus-visible+&]:ring-[3px]"
      />
      <button
        type="button"
        aria-label={latestLabel}
        inert={!away}
        // A message being written keeps the focus, and a phone its keyboard.
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => {
          place({ toEnd: true, still: event.detail === 0 })
          if (document.activeElement === event.currentTarget) box.current?.focus({ preventScroll: true })
        }}
        className={cn(
          "absolute bottom-3 left-1/2 grid size-10 -translate-x-1/2 cursor-pointer touch-manipulation place-items-center rounded-4xl border bg-card text-card-foreground shadow-md select-none hover:bg-accent",
          "transition-[opacity,scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
          !away && "scale-95 opacity-0"
        )}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-[18px]"
        >
          <path d="M12 5v14m0 0l-6-6m6 6l6-6" />
        </svg>
      </button>
      <span ref={news} aria-live="polite" className="sr-only" />
    </div>
  )
}

/** How much of the conversation is out of sight under the edge, in pixels. The room kept for an answer isn't. */
function below(view: HTMLElement, content: HTMLElement) {
  const last = content.lastElementChild
  return last instanceof HTMLElement ? last.offsetTop + last.offsetHeight - view.scrollTop - view.clientHeight : 0
}
