"use client"

import * as React from "react"
import {
  AnimatePresence,
  animate,
  motion,
  useDragControls,
  useIsPresent,
  useMotionValue,
  type HTMLMotionProps,
  type PanInfo,
  type TargetAndTransition,
} from "motion/react"

import { cn } from "@/lib/utils"
import { EASE_OUT, FADE, fromKeyboard, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

export interface FlowDialogProps extends Omit<React.ComponentProps<"div">, "title"> {
  open: boolean
  /** Called with false when the person closes it: the cross, Escape, a press beside it, or a swipe down. */
  onOpenChange: (open: boolean) => void
  /** What it is about. Also its name for screen readers. */
  title: React.ReactNode
  /** A line under the title. */
  description?: React.ReactNode
  /**
   * Name of the step on screen, such as "amount". A new one slides in and takes the focus with it. One that was there
   * before comes back from the other side, scrolled to where it was.
   */
  step?: string
  /** Adds a back button in front of the title. */
  onBack?: () => void
  /** Something is on its way: until it is done there is no closing it and no going back. */
  busy?: boolean
  /**
   * Keeps its size whatever is in it, and scrolls inside: for steps of any length, such as a list and one of its items.
   * Give it an `h-…`; where there is less room it is smaller.
   */
  fixed?: boolean
  /** Takes the focus on closing when what opened the dialog is gone, such as a row that was just removed. */
  returnFocus?: React.RefObject<HTMLElement | null>
  /** Called once it has gone from the screen, for what has to wait for that: until then the page behind can't be used. */
  onClosed?: () => void
}

/**
 * A dialog for a task, such as sending money: centred on a wide screen, a sheet from the bottom on a phone.
 * Give it a `min-h-…` that holds its tallest step and it keeps one size from the first step to the last.
 */
export function FlowDialog({ open, ...props }: FlowDialogProps) {
  // Opened or closed with a key it does so at once. Read as `open` changes, while the focus is still where it was.
  const [last, setLast] = React.useState(() => ({
    open,
    instant: open && typeof document !== "undefined" && fromKeyboard(),
  }))
  if (last.open !== open) setLast({ open, instant: fromKeyboard() })

  return (
    <AnimatePresence custom={last.instant}>
      {open && <Panel key="panel" instant={last.instant} {...props} />}
    </AnimatePresence>
  )
}

/** Steep at first and long to settle, as a sheet on a phone. */
const SHEET_EASE = [0.32, 0.72, 0, 1] as const

// A sheet let go of closes past this share of its height, or when flung faster than this many pixels a second.
const CLOSE_PAST = 0.35
const CLOSE_SPEED = 500
/** One that isn't pulled far enough goes back up. */
const SETTLE = { type: "spring", duration: 0.35, bounce: 0 } as const

/** For this many milliseconds what just appeared takes no second click: it was meant for what was there before. */
const DOUBLE_CLICK = 400

const FIELDS = "input, textarea, select, button, [tabindex]"

function Panel({
  instant,
  onOpenChange,
  title,
  description,
  step,
  onBack,
  busy = false,
  fixed = false,
  returnFocus,
  onClosed,
  className,
  children,
  ...props
}: Omit<FlowDialogProps, "open"> & { instant: boolean }) {
  const id = React.useId().replace(/[^\w-]/g, "")
  const reduceMotion = usePrefersReducedMotion()
  const sheet = useIsPhone()
  const dialog = React.useRef<HTMLDialogElement>(null)
  const panel = React.useRef<HTMLDivElement>(null)
  const drag = useDragControls()
  const y = useMotionValue<number | string>(0)
  const present = useIsPresent()
  // How dark the page behind is: it clears as the sheet is pulled down.
  const dim = useMotionValue(1)
  // The steps up to here, and where the last one comes in from. Steps made with the keyboard, and the first one, are
  // there at once.
  const [view, setView] = React.useState<{ path: (string | undefined)[]; from: From }>({ path: [step], from: null })
  if (view.path.at(-1) !== step) {
    const before = view.path.lastIndexOf(step)
    setView({
      path: before < 0 ? [...view.path, step] : view.path.slice(0, before + 1),
      from: fromKeyboard() ? null : before < 0 ? "end" : "start",
    })
  }
  const scroller = React.useRef<HTMLDivElement>(null)
  /** How far each step was scrolled. */
  const scrolled = React.useRef(new Map<string | undefined, number>())
  /** What was pressed in each step, by its place among everything there that takes the focus. */
  const pressed = React.useRef(new Map<string | undefined, number>())
  const scrolling = {
    ref: scroller,
    onClickCapture: (event: React.MouseEvent<HTMLElement>) => {
      const control = (event.target as Element).closest<HTMLElement>(FIELDS)
      if (control) pressed.current.set(step, findIn(event.currentTarget, FIELDS).indexOf(control))
    },
    onScroll: (event: React.UIEvent) => scrolled.current.set(step, event.currentTarget.scrollTop),
  }

  // Whether it is leaving because it was closed, and not with the page around it.
  const closed = React.useRef<() => void>(undefined)
  React.useLayoutEffect(() => {
    closed.current = present ? undefined : onClosed
  })

  React.useLayoutEffect(() => {
    const node = dialog.current
    if (!node) return
    const unlock = lockScroll()
    const release = keepAboveKeyboard(node)
    node.showModal()
    // Closed before it leaves the page, which is what hands the focus back to the button that opened it.
    return () => {
      node.close()
      release()
      unlock()
      // oxlint-disable-next-line react-hooks/exhaustive-deps -- What is there by then, not what was there on opening
      if (document.activeElement === document.body) returnFocus?.current?.focus({ preventScroll: true })
      // Once React is done with this change. Until then it doesn't hear events, such as those of a field written in.
      // oxlint-disable-next-line react-hooks/exhaustive-deps -- The same: what it is by then
      const then = closed.current
      if (then) queueMicrotask(then)
    }
  }, [returnFocus])

  const changedAt = React.useRef(0)
  const touched = React.useRef(false)

  React.useLayoutEffect(() => {
    changedAt.current = performance.now()
    // Back in a list, it is at the row that was opened.
    const place = pressed.current.get(step)
    const last = scroller.current && place !== undefined ? findIn(scroller.current, FIELDS)[place] : undefined
    if (dialog.current) focusStep(dialog.current, last)
  }, [step])

  React.useLayoutEffect(() => {
    for (const places of [scrolled.current, pressed.current]) {
      for (const one of places.keys()) if (!view.path.includes(one)) places.delete(one)
    }
    const node = scroller.current
    if (!node) return
    const before = node.scrollTop
    node.scrollTop = scrolled.current.get(view.path.at(-1)) ?? 0
    holdLeaving(node, node.scrollTop - before)
  }, [view.path])

  const close = () => {
    if (!busy) onOpenChange(false)
  }
  const goBack = () => {
    if (!busy) onBack?.()
  }

  // What had the focus can go, such as "Try again" once there is an answer. Escape then never gets to the dialog, and
  // would pass for the back gesture.
  const onLostEscape = React.useRef<() => void>(undefined)
  React.useLayoutEffect(() => {
    onLostEscape.current = present ? close : undefined
  })
  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || document.activeElement !== document.body) return
      event.preventDefault()
      onLostEscape.current?.()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  function onDragEnd(_: unknown, { offset, velocity }: PanInfo) {
    const height = panel.current?.offsetHeight ?? 1
    // Far enough and not thrown back up, or thrown down.
    if ((offset.y > height * CLOSE_PAST && velocity.y > -CLOSE_SPEED) || velocity.y > CLOSE_SPEED) {
      // A field with the focus would pass for the keyboard, which closes at once.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      close()
    } else {
      animate(y, 0, { ...SETTLE, velocity: velocity.y })
      animate(dim, 1, SETTLE)
    }
  }

  const away = reduceMotion ? { opacity: 0 } : sheet ? { y: "100%" } : { opacity: 0, scale: 0.97 }
  // The page behind darkens and clears with the panel, as one thing.
  const enter = sheet && !reduceMotion ? { duration: 0.42, ease: SHEET_EASE } : FADE
  const leave = { duration: sheet && !reduceMotion ? 0.24 : 0.16, ease: EASE_OUT }
  const gone = (to: TargetAndTransition) => ({
    gone: (skip: boolean) => ({ ...to, transition: skip ? { duration: 0 } : leave }),
  })

  // A name with a space in it would be two ids.
  const aboutId = `${id}-${step?.replace(/\s/g, "-")}`

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? aboutId : undefined}
      onPointerDownCapture={(event) => {
        touched.current = event.pointerType === "touch"
      }}
      onClickCapture={(event) => {
        // A touch doesn't say whether it is the second of two.
        const second = event.detail > 1 || (event.detail > 0 && touched.current)
        if (!second || performance.now() - changedAt.current > DOUBLE_CLICK) return
        event.preventDefault()
        event.stopPropagation()
      }}
      onKeyDown={(event) => {
        // Something inside, such as an open list, may have used it already.
        if (event.key !== "Escape" || event.defaultPrevented) return
        event.preventDefault()
        close()
      }}
      // The back gesture on Android, which comes without a key. It goes back one step, as anywhere else.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        if (onBack) goBack()
        else close()
      }}
      // The second of two such gestures in a row closes it whatever is said above. As long as it is meant to be open, it
      // opens again, or the page would go on as if it was there.
      onClose={(event) => {
        const node = event.currentTarget
        if (event.target !== node || node.open || !present) return
        node.showModal()
        focusStep(node)
      }}
      className={cn(
        "fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-card-foreground outline-none backdrop:bg-transparent",
        !present && "pointer-events-none"
      )}
    >
      <motion.div
        aria-hidden
        className="absolute inset-0"
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1, transition: enter }}
        variants={gone({ opacity: 0 })}
        exit="gone"
      >
        <motion.div style={{ opacity: dim }} className="size-full bg-black/40 dark:bg-black/60" />
      </motion.div>
      <Backdrop onPress={close} {...(!fixed && scrolling)}>
        <motion.div
          ref={panel}
          initial={instant ? false : away}
          animate={{ opacity: 1, scale: 1, y: 0, transition: enter }}
          variants={gone(away)}
          exit="gone"
          drag={sheet && !busy ? "y" : false}
          dragControls={drag}
          dragListener={false}
          // Pulled down it follows the finger; up it doesn't move.
          dragConstraints={{ top: 0 }}
          dragElastic={0}
          dragMomentum={false}
          style={{ y }}
          onDrag={(_, { offset }) => dim.set(1 - Math.max(0, offset.y) / (panel.current?.offsetHeight ?? 1))}
          onDragEnd={onDragEnd}
          className={cn(
            "relative mx-auto mt-auto w-full rounded-t-4xl border-t bg-card shadow-2xl sm:my-auto sm:max-w-md sm:rounded-4xl sm:border",
            fixed && "flex min-h-0 flex-col"
          )}
        >
          <div
            {...props}
            aria-busy={busy || undefined}
            // Over a keyboard there is no room to keep for the other steps.
            className={cn("flex flex-col", fixed && "min-h-0", className, "in-data-covered:min-h-0!")}
          >
            <header
              onPointerDown={(event) => {
                if (sheet && !busy && !(event.target as Element).closest("button")) drag.start(event)
              }}
              // In a dialog longer than the window it stays at the top, with the way out in it.
              className="sticky -top-8 z-10 shrink-0 rounded-t-4xl bg-card max-sm:touch-none"
            >
              <span
                aria-hidden
                className="mx-auto -mb-1 block h-[5px] w-[36px] translate-y-2 rounded-4xl bg-foreground/15 sm:hidden"
              />
              {/* The title is in the middle, so it stays there when a back button comes or goes. */}
              <div className="flex min-h-16 items-center gap-1 px-[12px] pt-1">
                {onBack ? (
                  <button
                    type="button"
                    aria-label="Back"
                    aria-disabled={busy || undefined}
                    onClick={goBack}
                    className={ICON_BUTTON}
                  >
                    <Icon className="rtl:-scale-x-100">
                      <path d="M14.5 6.5L9 12l5.5 5.5" />
                    </Icon>
                  </button>
                ) : (
                  <span aria-hidden className="size-9 shrink-0" />
                )}
                <div id={`${id}-title`} className="relative min-w-0 flex-1 text-center">
                  <AnimatePresence mode="popLayout" initial={false} custom={!view.from}>
                    <Step key={step} from={view.from && "place"}>
                      <h2
                        data-title
                        tabIndex={-1}
                        className="text-[1.0625rem] leading-6 font-semibold tracking-tight text-balance [overflow-wrap:anywhere] outline-none"
                      >
                        {title}
                      </h2>
                    </Step>
                  </AnimatePresence>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  aria-disabled={busy || undefined}
                  onClick={close}
                  className={ICON_BUTTON}
                >
                  <Icon>
                    <path d="M7 7l10 10M17 7L7 17" />
                  </Icon>
                </button>
              </div>
            </header>
            <div
              {...(fixed && scrolling)}
              className={cn(
                "relative flex flex-1 flex-col px-[20px] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5",
                // A scrollbar that takes room takes it on both sides, also where there is nothing to scroll.
                fixed &&
                  "min-h-0 [scrollbar-width:thin] [scrollbar-gutter:stable_both-edges] overflow-x-hidden overflow-y-auto overscroll-contain"
              )}
            >
              <AnimatePresence mode="popLayout" initial={false} custom={!view.from}>
                <Step key={step} from={view.from}>
                  {description && (
                    <p id={aboutId} className="-mt-1 mb-5 text-center text-sm text-balance text-muted-foreground">
                      {description}
                    </p>
                  )}
                  {children}
                </Step>
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </Backdrop>
    </dialog>
  )
}

/** Without the step on its way out: that is still there, and inert. */
const findIn = (node: HTMLElement, selector: string) =>
  Array.from(node.querySelectorAll<HTMLElement>(selector)).filter((one) => !one.closest("[inert]"))

/**
 * A step starts at the field it marks with `data-autofocus`, or the first one in what it marks. Otherwise where they
 * were in it `last`, or at its title.
 */
function focusStep(dialog: HTMLDialogElement, last?: HTMLElement) {
  const [marked] = findIn(dialog, "[data-autofocus]")
  const field = marked?.matches(FIELDS) ? marked : marked?.querySelector<HTMLElement>(FIELDS)
  const target = field ?? last ?? findIn(dialog, "[data-title]")[0]
  target?.focus({ preventScroll: true })
}

/**
 * The step on its way out stays where it was seen while it fades, although what it is in now stands `by` pixels further.
 * It is done to what is in it, as Motion puts the step itself back.
 */
function holdLeaving(scroller: HTMLElement, by: number) {
  for (const content of scroller.querySelectorAll<HTMLElement>(":scope > * > *")) {
    const leaving = content.parentElement?.inert === true && by !== 0
    content.style.position = leaving ? "relative" : ""
    content.style.top = leaving ? `${by}px` : ""
  }
}

/** Where a step comes in from: a side, or "place" to only fade in. Null when it is there at once. */
type From = "start" | "end" | "place" | null

/** What is there on one step. It comes in over the last one, which fades where it was and is out of reach. */
function Step({
  from,
  children,
  ref,
}: Pick<HTMLMotionProps<"div">, "ref"> & { from: From; children: React.ReactNode }) {
  const present = useIsPresent()
  return (
    <motion.div
      ref={ref}
      inert={!present}
      aria-hidden={!present || undefined}
      animate={{ opacity: 1 }}
      variants={{ replaced: (skip: boolean) => ({ opacity: 0, transition: skip ? { duration: 0 } : FADE }) }}
      exit="replaced"
      className="flex flex-1 flex-col"
    >
      <div
        className={cn(
          "flex flex-1 flex-col",
          from && "transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0",
          from === "end" && "motion-safe:starting:translate-x-4 motion-safe:rtl:starting:-translate-x-4",
          from === "start" && "motion-safe:starting:-translate-x-4 motion-safe:rtl:starting:translate-x-4"
        )}
      >
        {children}
      </div>
    </motion.div>
  )
}

/** The room around the panel. A press that starts and ends on it closes the dialog; the end of a selection doesn't. */
function Backdrop({ onPress, ...props }: React.ComponentProps<"div"> & { onPress: () => void }) {
  const pressed = React.useRef(false)
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- Escape and the cross do the same
    <div
      onPointerDown={(event) => {
        pressed.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressed.current && event.target === event.currentTarget) onPress()
      }}
      // The dialog scrolls, not the panel: a list opened near the panel's edge can hang over it.
      className="relative flex size-full flex-col overflow-x-clip overflow-y-auto overscroll-contain pt-8 max-sm:[scrollbar-width:none] sm:px-6 sm:pb-8"
      {...props}
    />
  )
}

const ICON_BUTTON = cn(
  "relative grid size-9 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-4xl text-muted-foreground select-none aria-disabled:cursor-default",
  // The before: box makes a 44px target of it.
  "before:absolute before:-inset-1",
  "transition-[scale,background-color,color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent hover:text-foreground active:scale-[0.97]",
  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none aria-disabled:opacity-40"
)

function Icon({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5", className)}
    >
      {children}
    </svg>
  )
}

/** Holds the page behind still. Where its scrollbar takes room, that room is kept, so nothing jumps sideways. */
function lockScroll() {
  const { style, clientWidth } = document.documentElement
  const { overflow, scrollbarGutter } = style
  if (window.innerWidth > clientWidth) style.scrollbarGutter = "stable"
  style.overflow = "hidden"
  return () => {
    style.overflow = overflow
    style.scrollbarGutter = scrollbarGutter
  }
}

/**
 * On a phone the keyboard lies over the page without making it smaller. This keeps the dialog in the part
 * that can be seen, so a sheet stands on the keyboard and its button stays in reach.
 */
function keepAboveKeyboard(node: HTMLElement) {
  const view = window.visualViewport
  if (!view) return () => {}
  const fit = () => {
    // Zoomed in, the part that can be seen is smaller for another reason.
    const covered = view.scale === 1 && window.innerHeight - view.height > 80
    node.style.height = covered ? `${view.height}px` : ""
    node.style.top = covered ? `${view.offsetTop}px` : ""
    node.toggleAttribute("data-covered", covered)
  }
  view.addEventListener("resize", fit)
  view.addEventListener("scroll", fit)
  return () => {
    view.removeEventListener("resize", fit)
    view.removeEventListener("scroll", fit)
  }
}

const PHONE_QUERY = "(max-width: 39.99rem)"

function subscribeToPhone(onChange: () => void) {
  const query = window.matchMedia(PHONE_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/** Whether the window is as narrow as a phone's, where the dialog is a sheet. */
function useIsPhone() {
  return React.useSyncExternalStore(
    subscribeToPhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false
  )
}
