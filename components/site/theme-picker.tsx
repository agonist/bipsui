"use client"

import * as React from "react"
import Link from "next/link"

import { shadcnCommand, usePackageManager } from "@/lib/package-manager"
import { setTheme, useThemeName } from "@/lib/theme"
import type { Theme } from "@/lib/themes"
import { cn } from "@/lib/utils"
import { placePopover } from "@/registry/bips/lib/motion-presets"

import { CopyButton } from "./copy-button"

/** The site's themes behind a button in the header, on every page. */
export function ThemeMenu({ themes }: { themes: Theme[] }) {
  const [open, setOpen] = React.useState(false)
  // Opened from the keyboard it is there at once: only a press gets the entrance.
  const [instant, setInstant] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  const trigger = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true })
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    // On the page, not the menu: a click on the menu's edge leaves the focus on neither.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div
      ref={root}
      role="presentation"
      className="relative"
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
        onClick={(event) => {
          setInstant(event.detail === 0)
          setOpen(!open)
        }}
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
          className={cn(
            "absolute end-0 top-full z-50 mt-2 w-64 rounded-2xl border bg-popover p-1 text-popover-foreground shadow-lg",
            !instant &&
              "transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.97]"
          )}
        >
          <div role="radiogroup" aria-label="Theme">
            {themes.map((theme) => (
              <ThemeOption
                key={theme.name}
                theme={theme}
                group="menu"
                className="group flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm font-medium not-has-checked:hover:bg-accent/60 has-checked:bg-accent"
              >
                <Swatch name={theme.name} className="size-7 text-xs" />
                {theme.title}
                <CheckIcon className="ms-auto me-1 hidden size-4 shrink-0 text-positive group-has-checked:block" />
              </ThemeOption>
            ))}
          </div>
          <Link
            href="/docs/themes"
            onClick={() => setOpen(false)}
            className="mt-1 flex min-h-11 items-center justify-between gap-2 border-t px-2 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            Compare and install
            <span aria-hidden>→</span>
          </Link>
        </div>
      )}
    </div>
  )
}

/** The same choice as a row of swatches, beside something worth seeing change. */
export function ThemeSwatches({ themes }: { themes: Theme[] }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="flex items-center gap-1 pointer-coarse:gap-2">
      {themes.map((theme) => (
        <ThemeOption
          key={theme.name}
          theme={theme}
          group="swatches"
          title={theme.title}
          className="rounded-xl p-1 ring-foreground transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] before:absolute before:-inset-x-0.5 before:-inset-y-1 active:scale-[0.97] has-checked:ring-[1.5px] pointer-coarse:before:-inset-x-1"
        >
          <span className="sr-only">{theme.title}</span>
          <Swatch name={theme.name} className="size-7 text-xs" />
        </ThemeOption>
      ))}
    </div>
  )
}

/** Under a theme on the Themes page: put it on the site, or copy the command that installs it. */
export function ThemeActions({ name, title }: { name: string; title: string }) {
  const [manager] = usePackageManager()
  const inUse = useThemeName() === name
  return (
    <div className="flex items-center justify-between gap-2 border-t py-1.5 ps-5 pe-2">
      <div className="flex min-w-0 items-center gap-1">
        <code className="min-w-0 truncate font-mono text-xs text-muted-foreground">@bipsui/theme-{name}</code>
        <CopyButton
          value={shadcnCommand(manager, `add @bipsui/theme-${name}`)}
          label={`Copy the command that installs @bipsui/theme-${name}`}
          className="shrink-0"
        />
      </div>
      {/* Both labels hold the width, so nothing moves when it is pressed. Read out, it has one name: which
          theme, and pressed or not. */}
      <button
        type="button"
        aria-pressed={inUse}
        onClick={(event) => setThemeInPlace(name, event.currentTarget)}
        className="relative grid h-8 shrink-0 touch-manipulation items-center justify-items-end rounded-lg px-2.5 text-sm font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none before:absolute before:-inset-1.5 hover:bg-accent active:scale-[0.97]"
      >
        <span className="sr-only">{title}: try it on the site</span>
        <span aria-hidden className={cn("col-start-1 row-start-1", inUse && "invisible")}>
          Try it on the site
        </span>
        <span aria-hidden className={cn("col-start-1 row-start-1 text-muted-foreground", !inUse && "invisible")}>
          On the site
        </span>
      </button>
    </div>
  )
}

/** Another font can take a line more or less above: what was pressed stays under the finger. */
function setThemeInPlace(name: string, pressed: HTMLElement) {
  // Its row is measured, as the press itself shrinks what was pressed.
  const row = pressed.parentElement!
  const top = row.getBoundingClientRect().top
  setTheme({ name })
  window.scrollBy({ top: row.getBoundingClientRect().top - top, behavior: "instant" })
}

function ThemeOption({
  theme,
  group,
  className,
  ...props
}: { theme: Theme; group: string } & React.ComponentProps<"label">) {
  const label = React.useRef<HTMLLabelElement>(null)
  const checked = useThemeName() === theme.name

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
        onChange={() => setThemeInPlace(theme.name, label.current!)}
        className="sr-only"
      />
      {props.children}
    </label>
  )
}

/** A piece of a theme: it wears that theme's colour, corners and font, whichever the page has. */
function Swatch({ name, className }: { name: string; className?: string }) {
  // Its font waits until the page works: four of them ahead of the scripts would hold those up on a slow line.
  const ready = useThemeName() !== null
  return (
    <span
      aria-hidden
      data-theme={name}
      className={cn(
        "grid shrink-0 place-items-center rounded-lg bg-primary font-semibold text-primary-foreground",
        ready && "font-sans",
        className
      )}
    >
      Aa
    </span>
  )
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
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
