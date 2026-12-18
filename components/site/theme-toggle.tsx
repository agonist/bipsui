"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"

import { THEME_COLORS } from "@/lib/theme-script"
import { iconSwap, usePrefersReducedMotion } from "@/registry/bips/lib/motion-presets"

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
  return () => observer.disconnect()
}

const isDark = () => document.documentElement.classList.contains("dark")

const SUN = (
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </>
)
const MOON = <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />

const ICON = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const

export function ThemeToggle() {
  // Unknown on the server and during hydration: CSS then picks the icon from the class the
  // theme script set before paint, so nothing swaps or animates when the page loads.
  const dark = React.useSyncExternalStore(subscribe, isDark, () => null)
  const reduceMotion = usePrefersReducedMotion()

  function toggle() {
    const next = !isDark()
    // One clean cut: colours that normally fade on hover would otherwise fade through grey.
    const pause = document.createElement("style")
    pause.textContent = "*,*::before,*::after{transition:none!important}"
    document.head.appendChild(pause)
    document.documentElement.classList.toggle("dark", next)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", next ? THEME_COLORS.dark : THEME_COLORS.light)
    // Reading a style applies the new colours now, while transitions are still off.
    window.getComputedStyle(document.body).getPropertyValue("color")
    window.setTimeout(() => pause.remove(), 1)
    try {
      localStorage.setItem("theme", next ? "dark" : "light")
    } catch {
      // Storage can be blocked; the theme then lasts for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark === null ? "Toggle theme" : dark ? "Use light theme" : "Use dark theme"}
      className="grid size-9 place-items-center rounded-full text-muted-foreground transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent hover:text-foreground active:scale-[0.97]"
    >
      {dark === null ? (
        <>
          <svg className="size-[18px] dark:hidden" {...ICON}>
            {SUN}
          </svg>
          <svg className="hidden size-[18px] dark:block" {...ICON}>
            {MOON}
          </svg>
        </>
      ) : (
        <AnimatePresence initial={false} mode="popLayout">
          <motion.svg key={dark ? "moon" : "sun"} className="size-[18px]" {...ICON} {...iconSwap(reduceMotion)}>
            {dark ? MOON : SUN}
          </motion.svg>
        </AnimatePresence>
      )}
    </button>
  )
}
