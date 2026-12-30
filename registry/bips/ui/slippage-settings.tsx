"use client"

import * as React from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"
import { sanitizeAmountInput } from "@/registry/bips/lib/crypto-format"
import { HIGHLIGHT, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

/** Maximum slippage in percent (0.5 means 0.5%), or "auto" to let the app pick per trade. */
export type Slippage = number | "auto"

// Below this, a swap often fails on ordinary price movement.
const LOW = 0.05
// Above this, the difference is worth a bot's while; above HIGH it is a real loss.
const RISKY = 1
const HIGH = 5

export interface SlippageSettingsProps extends Omit<React.ComponentProps<"div">, "children" | "role"> {
  /** The slippage in percent, or "auto". */
  value: Slippage
  onValueChange: (value: Slippage) => void
  /** Quick picks, in percent. */
  presets?: number[]
  /** What Auto picks for this trade, in percent. Null while that isn't known yet; without it there is no Auto option. */
  autoValue?: number | null
  /** Highest slippage that can be typed, in percent. */
  max?: number
  /** Stops the choice, for example while the swap is being signed. */
  disabled?: boolean
  /** Label for screen readers. Default "Max slippage". */
  "aria-label"?: string
}

/**
 * Picks the maximum slippage for a swap: Auto, a preset or a custom value. Warns
 * when it is so low the swap may fail, or so high it could cost real money.
 */
export function SlippageSettings({
  value,
  onValueChange,
  presets = [0.1, 0.5, 1],
  autoValue,
  max = 50,
  disabled = false,
  "aria-label": ariaLabel = "Max slippage",
  className,
  ...props
}: SlippageSettingsProps) {
  const reduceMotion = usePrefersReducedMotion()
  const id = React.useId().replace(/[^\w-]/g, "")
  const messageId = `slippage-${id}-message`
  // As narrow as the longest label allows, so four options and the custom field share one row on a
  // phone. Digits are tabular, 1ch each; the point and the percent sign take about 1.35ch.
  const optionMin = `calc(${Math.max(3.4, ...presets.map((preset) => formatSlippage(preset).replace(/\D/g, "").length + 1.35))}ch + 0.75rem)`
  const radios = React.useRef<(HTMLButtonElement | null)[]>([])
  const [keyboard, setKeyboard] = React.useState(false)
  // The highlight's corner radius in pixels. Motion keeps corners round while the highlight
  // stretches only for a radius it is given as a number, so it is read from the theme.
  const [radius, setRadius] = React.useState<number | undefined>(undefined)

  React.useLayoutEffect(() => {
    const read = () => {
      const first = radios.current[0]
      if (!first) return
      const pixels = parseFloat(getComputedStyle(first).borderTopLeftRadius)
      setRadius(Number.isNaN(pixels) ? undefined : pixels)
    }
    read()
    // A theme picked while the page is open can change it.
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
    return () => observer.disconnect()
  }, [])

  // Keys and pointers are watched on the whole page: Shift+Tab into the custom field starts outside it.
  React.useEffect(() => {
    const onKey = () => setKeyboard(true)
    const onPointer = () => setKeyboard(false)
    document.addEventListener("keydown", onKey, true)
    document.addEventListener("pointerdown", onPointer, true)
    return () => {
      document.removeEventListener("keydown", onKey, true)
      document.removeEventListener("pointerdown", onPointer, true)
    }
  }, [])
  const [customFocused, setCustomFocused] = React.useState(false)

  const hasAuto = autoValue !== undefined || value === "auto"
  const options: Slippage[] = hasAuto ? ["auto", ...presets] : presets
  const isCustom = (candidate: Slippage): candidate is number =>
    typeof candidate === "number" && !options.includes(candidate)

  const [customText, setCustomText] = React.useState(() => (isCustom(value) ? String(value) : ""))
  // Follows a value set from outside, such as a saved setting loaded after the first render.
  const [seen, setSeen] = React.useState(value)
  if (value !== seen) {
    setSeen(value)
    if (isCustom(value) && Number(customText) !== value) setCustomText(String(value))
    if (!isCustom(value) && !customFocused) setCustomText("")
  }

  const customActive = customFocused || customText !== ""
  const selectedIndex = customActive ? -1 : options.indexOf(value)
  const fallback: Slippage = hasAuto ? "auto" : (presets[1] ?? presets[0] ?? 0.5)
  const effective = value === "auto" ? (autoValue ?? undefined) : value

  function pick(index: number) {
    setCustomText("")
    onValueChange(options[index])
  }

  function onRadioKeyDown(event: React.KeyboardEvent) {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0
    if (!step) return
    event.preventDefault()
    if (disabled) return
    const from = Math.max(selectedIndex, 0)
    const next = (from + step + options.length) % options.length
    pick(next)
    radios.current[next]?.focus()
  }

  function onCustomChange(input: HTMLInputElement) {
    const raw = input.value
    let clean = sanitizeAmountInput(raw, 2, customText)
    if (clean !== "" && Number(clean) > max) clean = customText
    keepCaret(input, raw, clean)
    if (clean === customText) return
    setCustomText(clean)
    // "0" and "0." are on their way to a value; only a positive number is one.
    if (Number(clean) > 0) onValueChange(Number(clean))
  }

  function onCustomBlur() {
    setCustomFocused(false)
    const typed = Number(customText)
    if (!(typed > 0)) {
      // Left empty or at zero: go back to the default instead of keeping a value nobody can see.
      setCustomText("")
      if (isCustom(value)) onValueChange(fallback)
    } else if (options.includes(typed)) {
      // A custom value that equals a preset shows as that preset.
      setCustomText("")
    }
  }

  const message = describe(value, effective)
  const highlightTransition = keyboard || reduceMotion ? { duration: 0 } : HIGHLIGHT
  // The highlight is measured only when it moves, not on every keystroke in the custom field.
  const highlighted = customActive ? "custom" : value

  return (
    <div {...props} className={cn("relative w-full", className)}>
      {/* The custom field wraps under the options when the row is too narrow for both. */}
      <div className={cn("flex flex-wrap gap-1 rounded-2xl bg-muted p-1", disabled && "opacity-60")}>
        <div
          role="radiogroup"
          aria-label={ariaLabel}
          aria-describedby={messageId}
          aria-disabled={disabled || undefined}
          className="grid gap-1 text-sm"
          // Options never shrink below their text: the custom field moves to its own line first, then
          // the options wrap onto a second row.
          style={{
            gridTemplateColumns: `repeat(auto-fit, minmax(${optionMin}, 1fr))`,
            flex: `3 1 calc(${options.length} * ${optionMin} + ${options.length - 1} * 0.25rem)`,
          }}
        >
          {options.map((option, index) => {
            const selected = index === selectedIndex
            return (
              <button
                key={String(option)}
                ref={(node) => {
                  radios.current[index] = node
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                // With the custom field in use, the first option keeps the group reachable by Tab.
                tabIndex={selected || (selectedIndex === -1 && index === 0) ? 0 : -1}
                onKeyDown={onRadioKeyDown}
                onClick={() => pick(index)}
                className={cn(
                  "relative h-9 cursor-pointer touch-manipulation rounded-xl px-1.5 font-medium whitespace-nowrap tabular-nums outline-none select-none disabled:cursor-default",
                  "transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.97]",
                  "focus-visible:ring-[3px] focus-visible:ring-ring/50"
                )}
              >
                {selected && (
                  <motion.span
                    layoutId={`${id}-highlight`}
                    layoutDependency={highlighted}
                    aria-hidden
                    className="absolute inset-0 rounded-xl border bg-card shadow-sm"
                    style={{ borderRadius: radius }}
                    transition={highlightTransition}
                  />
                )}
                <span
                  className={cn(
                    "relative",
                    // The label changes colour with the highlight: at once from the keyboard, as the highlight does.
                    !keyboard && !reduceMotion && "transition-colors duration-200",
                    selected ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {option === "auto" ? "Auto" : `${formatSlippage(option)}%`}
                </span>
              </button>
            )
          })}
        </div>
        <label
          className={cn(
            // 16px on touch screens: iOS zooms the page into a smaller field when it takes focus.
            "relative flex h-9 flex-[1_1_4.75rem] cursor-text items-center justify-center gap-0.5 rounded-xl px-2 text-base font-medium pointer-fine:text-sm",
            "has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50"
          )}
        >
          {customActive && (
            <motion.span
              layoutId={`${id}-highlight`}
              layoutDependency={highlighted}
              aria-hidden
              className="absolute inset-0 rounded-xl border bg-card shadow-sm"
              style={{ borderRadius: radius }}
              transition={highlightTransition}
            />
          )}
          <input
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="Custom"
            disabled={disabled}
            aria-label="Custom slippage, in percent"
            aria-describedby={messageId}
            value={customText}
            onChange={(event) => onCustomChange(event.currentTarget)}
            onFocus={() => setCustomFocused(true)}
            onBlur={onCustomBlur}
            className="relative max-w-full min-w-0 bg-transparent text-center tabular-nums outline-none placeholder:text-muted-foreground"
            // As wide as what it holds, so the number and its % sit in the middle together. The label
            // around it takes the clicks.
            style={{ width: customText === "" ? "100%" : `${customText.length + 0.25}ch` }}
          />
          {customText !== "" && <span className="relative text-muted-foreground">%</span>}
        </label>
      </div>
      <p
        id={messageId}
        className={cn(
          "mt-2 flex min-h-5 items-start gap-1.5 px-1 text-[0.8125rem] leading-5",
          message.tone === "danger"
            ? "text-negative"
            : message.tone === "warning"
              ? "text-foreground"
              : "text-muted-foreground"
        )}
      >
        {message.tone !== "info" && <WarningIcon className={message.tone === "danger" ? "" : "text-warning"} />}
        {message.text}
      </p>
      {/* Screen readers hear a warning when it appears, not the explanation on every change. */}
      <span className="sr-only" aria-live="polite">
        {message.tone === "info" ? "" : message.text}
      </span>
    </div>
  )
}

/** A refused keystroke makes React write the value back, which sends the caret to the end. */
function keepCaret(input: HTMLInputElement, raw: string, clean: string) {
  if (clean === raw) return
  const position = Math.max(0, (input.selectionStart ?? clean.length) - (raw.length - clean.length))
  requestAnimationFrame(() => {
    if (document.activeElement === input) input.setSelectionRange(position, position)
  })
}

function describe(
  value: Slippage,
  effective: number | undefined
): { tone: "info" | "warning" | "danger"; text: string } {
  // Auto is the app's own pick, often tight on stable pairs on purpose: only a person's choice gets this warning.
  if (value !== "auto" && effective !== undefined && effective < LOW) {
    return { tone: "warning", text: `Below ${formatSlippage(LOW)}%, the swap may not go through.` }
  }
  if (effective !== undefined && effective > RISKY) {
    return {
      tone: effective > HIGH ? "danger" : "warning",
      text: `You could receive up to ${formatSlippage(effective)}% less than quoted.`,
    }
  }
  if (value === "auto" && effective !== undefined) {
    return { tone: "info", text: `Auto picks ${formatSlippage(effective)}% for this trade.` }
  }
  if (value === "auto") return { tone: "info", text: "Auto picks the slippage once the swap has a price." }
  return { tone: "info", text: "The swap stops if the price moves more than this before it goes through." }
}

function formatSlippage(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value)
}

function WarningIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn("mt-[3px] size-3.5 shrink-0", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01" />
    </svg>
  )
}
