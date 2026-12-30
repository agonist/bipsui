"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { useCompletions, write, type ChatCompletion } from "@/registry/bips/ui/chat-completions"

/** What the rest of the page can do with the field. */
export interface ChatInputActions {
  /** Puts a text in it to look at and send, in place of what was there. The `blank` in it is selected, to fill in. */
  write: (text: string, blank?: string) => void
  /** Opens the list of a completion, by its trigger. */
  open: (trigger: string) => void
}

const NONE: readonly ChatCompletion[] = []

export interface ChatInputProps extends Omit<React.ComponentProps<"form">, "children" | "onSubmit"> {
  /** Called with the text. Return false to leave it in the field, as it couldn't be sent now. */
  onSend: (text: string) => boolean | void
  /** The text. Pass it with `onValueChange` to control the field. */
  value?: string
  /** The starting text when the field keeps its own state. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Default "Ask or do something". */
  placeholder?: string
  /** Names the field for screen readers. Default "Message". */
  label?: string
  /** An answer is being written: the button stops it. */
  busy?: boolean
  /** Called by the stop button. */
  onStop?: () => void
  /** Nothing can be sent now, such as while a payment is on its way. The person can go on typing. */
  held?: boolean
  /** Names the button for screen readers. Default "Send". */
  sendLabel?: string
  /** Its name while an answer is being written. Default "Stop". */
  stopLabel?: string
  /** Lists that open while the person types, such as everything they can ask on "/", or people on "@". */
  completions?: readonly ChatCompletion[]
  /** For buttons elsewhere on the page that write in the field, or open one of its lists. */
  actionsRef?: React.Ref<ChatInputActions>
}

// The field and the copy that gives it its height break their lines at the same places.
const TEXT =
  "col-start-1 row-start-1 min-w-0 py-3 pe-1 text-base leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]"

const BUTTON = cn(
  "relative m-[5px] grid size-9 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-2xl select-none before:absolute before:-inset-1.5 aria-disabled:cursor-default",
  "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
  "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:active:scale-100"
)

/** The button is two buttons in one place. A press this soon after it changed was meant for the other, in milliseconds. */
const SETTLE_MS = 400

/**
 * Where the person writes. It starts as one line and takes the lines it needs, up to six. Enter sends,
 * Shift and Enter starts a new line, and what is typed while an answer comes in is kept for after it.
 */
export function ChatInput({
  onSend,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  placeholder = "Ask or do something",
  label = "Message",
  busy = false,
  onStop,
  held = false,
  sendLabel = "Send",
  stopLabel = "Stop",
  completions = NONE,
  actionsRef,
  className,
  ref,
  ...props
}: ChatInputProps) {
  const [own, setOwn] = React.useState(defaultValue)
  const value = valueProp ?? own
  const field = React.useRef<HTMLTextAreaElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const root = React.useRef<HTMLFormElement>(null)
  React.useImperativeHandle(ref, () => root.current as HTMLFormElement)
  // What opens a list isn't a message yet.
  const empty = value.trim() === "" || completions.some(({ trigger }) => value.trim() === trigger)
  const off = busy ? !onStop : empty || held

  const changedAt = React.useRef(-SETTLE_MS)
  const was = React.useRef(busy)
  /** What the button did when the press began. */
  const pressed = React.useRef(busy)
  React.useLayoutEffect(() => {
    if (was.current === busy) return
    was.current = busy
    changedAt.current = performance.now()
  }, [busy])

  const [caret, setCaret] = React.useState<number>()
  const lookAt = ({ selectionStart, selectionEnd }: HTMLTextAreaElement) =>
    setCaret(selectionStart === selectionEnd ? selectionStart : undefined)
  const { list, open, close, toggle, onKeyDown, fieldProps } = useCompletions({
    completions,
    field,
    root,
    value,
    caret,
  })
  const withButton = completions.filter((completion) => completion.button)
  const text = cn(TEXT, withButton.length > 0 ? "ps-1.5" : "ps-5")

  function openList(completion: ChatCompletion, instant: boolean) {
    toggle(completion, instant)
    // To choose with the arrow keys. A phone would bring up its keyboard, over the list.
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) field.current?.focus({ preventScroll: true })
  }
  React.useImperativeHandle(actionsRef, () => ({
    write(next, blank) {
      const node = field.current
      if (node) write(node, next, [0, node.value.length], blank)
    },
    open(trigger) {
      const completion = completions.find((one) => one.trigger === trigger)
      // Pressed with a key, it is there at once.
      if (completion && !open) openList(completion, document.activeElement?.matches(":focus-visible") ?? false)
    },
  }))

  function change(next: string) {
    if (valueProp === undefined) setOwn(next)
    onValueChange?.(next)
  }

  function send() {
    if (empty || busy || held) return
    if (onSend(value.trim()) === false) return
    close()
    change("")
    // Sent with the button from the keyboard: the next thing to do is to write.
    if (document.activeElement === button.current) field.current?.focus({ preventScroll: true })
  }

  return (
    <form
      {...props}
      ref={root}
      onSubmit={(event) => {
        event.preventDefault()
        send()
      }}
      // The whole of it is the field, for a finger that lands beside the text.
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        field.current?.focus()
      }}
      className={cn(
        "relative flex w-full cursor-text items-end rounded-3xl border bg-card text-card-foreground shadow-xs",
        // It has the focus for most of a conversation: its edge says so, without a ring around it.
        "transition-[border-color] duration-150 focus-within:border-ring",
        className
      )}
    >
      {list}
      {withButton.map((completion) => {
        const isOpen = open === completion.trigger
        // What is chosen takes the place of the text, so it waits until what they were writing is gone.
        const inTheWay = !empty && !isOpen
        return (
          <button
            key={completion.trigger}
            type="button"
            aria-label={completion.button?.label}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-disabled={inTheWay || undefined}
            onPointerDown={(event) => event.preventDefault()}
            onClick={(event) => inTheWay || openList(completion, event.detail === 0)}
            className={cn(
              BUTTON,
              "me-0 text-muted-foreground transition-[scale,background-color,color,opacity] hover:bg-accent hover:text-foreground aria-disabled:bg-transparent aria-disabled:text-muted-foreground aria-disabled:opacity-40 aria-expanded:bg-accent aria-expanded:text-foreground"
            )}
          >
            {completion.button?.icon}
          </button>
        )
      })}
      <div className="grid max-h-[10.5rem] min-w-0 flex-1 [scrollbar-width:none] overflow-y-auto rounded-s-[inherit]">
        {/* The same text, unseen, is what makes the field as tall as its lines. */}
        <div aria-hidden className={cn(text, "invisible")}>
          {value}{" "}
        </div>
        <textarea
          ref={field}
          aria-label={label}
          rows={1}
          value={value}
          placeholder={placeholder}
          enterKeyHint="send"
          autoComplete="off"
          {...fieldProps}
          onChange={(event) => {
            change(event.target.value)
            lookAt(event.target)
          }}
          onSelect={(event) => lookAt(event.currentTarget)}
          onKeyDown={(event) => {
            if (onKeyDown(event)) return
            // Enter also picks a word in a Japanese or Chinese keyboard: that isn't sending. Safari says so with 229.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229)
              return
            event.preventDefault()
            send()
          }}
          className={cn(
            text,
            "size-full resize-none overflow-hidden bg-transparent outline-none placeholder:truncate placeholder:text-muted-foreground"
          )}
        />
      </div>
      <button
        ref={button}
        type={busy ? "button" : "submit"}
        aria-label={busy ? stopLabel : sendLabel}
        aria-disabled={off || undefined}
        // Keeps the focus, and a phone's keyboard, where it is.
        onPointerDown={(event) => {
          event.preventDefault()
          pressed.current = busy
        }}
        onClick={(event) => {
          // Not a key: a double press on Send mustn't stop the answer, nor a press on Stop send what is typed.
          const stray = pressed.current !== busy || performance.now() - changedAt.current < SETTLE_MS
          if (event.detail > 0 && stray) event.preventDefault()
          else if (busy) onStop?.()
        }}
        className={cn(
          BUTTON,
          off ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground hover:bg-primary/90"
        )}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-[18px] *:origin-center *:transition-[opacity,scale] *:duration-150 *:ease-[cubic-bezier(0.23,1,0.32,1)]"
        >
          <path d="M12 19V5m0 0l-6 6m6-6l6 6" className={cn(busy && "scale-90 opacity-0")} />
          <rect
            x="6"
            y="6"
            width="12"
            height="12"
            rx="2.5"
            fill="currentColor"
            stroke="none"
            className={cn(!busy && "scale-90 opacity-0")}
          />
        </svg>
      </button>
    </form>
  )
}
