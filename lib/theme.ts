"use client"

import * as React from "react"

declare global {
  interface Window {
    /** Defined by the script that runs before paint (theme-script.ts). */
    paintTheme(name: string | null, dark: boolean): void
  }
}

const isDark = () => document.documentElement.classList.contains("dark")
const themeName = () => document.documentElement.dataset.theme ?? "default"

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] })
  return () => observer.disconnect()
}

/** Whether the page is dark. Null on the server and during hydration, when nobody knows yet. */
export function useDark() {
  return React.useSyncExternalStore(subscribe, isDark, () => null)
}

/** The name of the page's theme. Null on the server and during hydration. */
export function useThemeName() {
  return React.useSyncExternalStore(subscribe, themeName, () => null)
}

/** Puts a theme on the page, light or dark, and remembers it. */
export function setTheme(change: { name?: string; dark?: boolean }) {
  // One clean cut: colours that normally fade on hover would otherwise fade through grey.
  const pause = document.createElement("style")
  pause.textContent = "*,*::before,*::after{transition:none!important}"
  document.head.appendChild(pause)
  window.paintTheme(change.name ?? themeName(), change.dark ?? isDark())
  // Reading a style applies the new colours now, while transitions are still off.
  window.getComputedStyle(document.body).getPropertyValue("color")
  window.setTimeout(() => pause.remove(), 1)
  try {
    if (change.name !== undefined) localStorage.setItem("theme-name", change.name)
    if (change.dark !== undefined) localStorage.setItem("theme", change.dark ? "dark" : "light")
  } catch {
    // Storage can be blocked; the theme then lasts for this visit.
  }
}

/** Follows the theme picked in another tab, or on the page that frames this one. */
export function followTheme() {
  function onStorage({ key, newValue }: StorageEvent) {
    if (key === "theme") window.paintTheme(themeName(), newValue === "dark")
    if (key === "theme-name") window.paintTheme(newValue, isDark())
  }
  window.addEventListener("storage", onStorage)
  return () => window.removeEventListener("storage", onStorage)
}
