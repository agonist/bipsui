"use client"

import * as React from "react"

import { shadcnCommand, usePackageManager } from "@/lib/package-manager"
import { setTheme, useThemeName } from "@/lib/theme"
import type { Theme } from "@/lib/themes"
import { cn } from "@/lib/utils"
import { placePopover } from "@/registry/bips/lib/motion-presets"

import { CopyButton } from "./copy-button"

/** The site's themes behind a button in the header, with the command that installs the one in use. */
export function ThemeMenu({ themes }: { themes: Theme[] }) {
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  const trigger = React.useRef<HTMLButtonElement>(null)
  const name = useThemeName() ?? "default"
  const [manager] = usePackageManager()

  React.useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true })
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", onPointer)
    return () => document.removeEventListener("pointerdown", onPointer)
  }, [open])

  return (
    <div
      ref={root}
      role="presentation"
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return
        setOpen(false)
        trigger.current?.focus()
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label="Theme"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn(
          "grid size-9 place-items-center rounded-4xl text-muted-foreground transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent hover:text-foreground active:scale-[0.97]",
          open && "bg-accent text-foreground"
        )}
      >
        <PaletteIcon />
      </button>
      {open && (
        <div
          ref={placePopover}
          role="dialog"
          aria-label="Theme"
          className="absolute end-0 top-full z-50 mt-2 w-64 rounded-2xl border bg-popover p-1 text-popover-foreground shadow-lg transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.97]"
        >
          <div role="radiogroup" aria-label="Theme">
            {themes.map((theme) => (
              <ThemeOption
                key={theme.name}
                theme={theme}
                group="menu"
                className="flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm font-medium hover:bg-accent has-checked:bg-accent"
              >
                <Swatch name={theme.name} className="size-7 text-xs" />
                {theme.title}
              </ThemeOption>
            ))}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 border-t py-1 ps-2 pe-1">
            <code className="min-w-0 font-mono text-xs [overflow-wrap:anywhere] text-muted-foreground">
              @bipsui/theme-{name}
            </code>
            <CopyButton
              value={shadcnCommand(manager, `add @bipsui/theme-${name}`)}
              label="Copy the command that installs this theme"
              className="shrink-0"
            />
          </div>
        </div>
      )}
    </div>
  )
}

/** The same choice as a row of swatches, beside something worth seeing change. */
export function ThemeSwatches({ themes }: { themes: Theme[] }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="flex items-center gap-1">
      {themes.map((theme) => (
        <ThemeOption
          key={theme.name}
          theme={theme}
          group="swatches"
          title={theme.title}
          className="rounded-xl p-1 ring-foreground transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] has-checked:ring-[1.5px]"
        >
          <span className="sr-only">{theme.title}</span>
          <Swatch name={theme.name} className="size-7 text-xs" />
        </ThemeOption>
      ))}
    </div>
  )
}

function ThemeOption({
  theme,
  group,
  className,
  ...props
}: { theme: Theme; group: string } & React.ComponentProps<"label">) {
  const label = React.useRef<HTMLLabelElement>(null)
  const checked = useThemeName() === theme.name

  function pick() {
    const top = label.current!.getBoundingClientRect().top
    setTheme({ name: theme.name })
    // Another font can take a line more or less above: what was pressed stays under the finger.
    window.scrollBy({ top: label.current!.getBoundingClientRect().top - top, behavior: "instant" })
  }

  return (
    <label
      ref={label}
      {...props}
      className={cn(
        "relative cursor-pointer touch-manipulation select-none has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
        className
      )}
    >
      <input
        type="radio"
        name={`theme-${group}`}
        value={theme.name}
        checked={checked}
        onChange={pick}
        className="sr-only"
      />
      {props.children}
    </label>
  )
}

/** A piece of a theme: it wears that theme's colour, corners and font, whichever the page has. */
function Swatch({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      data-theme={name}
      className={cn(
        "grid shrink-0 place-items-center rounded-lg bg-primary font-sans font-semibold text-primary-foreground",
        className
      )}
    >
      Aa
    </span>
  )
}

function PaletteIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-[18px]"
    >
      <path d="M12 3a9 9 0 1 0 0 18c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6h1.9a4.7 4.7 0 0 0 4.7-4.7C21 6.4 17 3 12 3Z" />
      <path d="M7.5 12h.01M9.5 8h.01M14.5 7.5h.01" strokeWidth="2.5" />
    </svg>
  )
}
