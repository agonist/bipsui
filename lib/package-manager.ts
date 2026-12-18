"use client"

import * as React from "react"

export const PACKAGE_MANAGERS = ["pnpm", "npm", "yarn", "bun"] as const
export type PackageManager = (typeof PACKAGE_MANAGERS)[number]

const KEY = "bips-package-manager"
const EVENT = "bips-package-manager-change"

function read(): PackageManager {
  try {
    const stored = window.localStorage.getItem(KEY)
    return PACKAGE_MANAGERS.includes(stored as PackageManager) ? (stored as PackageManager) : "pnpm"
  } catch {
    return "pnpm"
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

/** The reader's package manager, remembered across pages and shared by every command block. */
export function usePackageManager() {
  const value = React.useSyncExternalStore(subscribe, read, () => "pnpm" as PackageManager)
  const set = React.useCallback((next: PackageManager) => {
    try {
      window.localStorage.setItem(KEY, next)
    } catch {
      // Private windows can refuse storage; the choice then lasts for this page only.
    }
    window.dispatchEvent(new Event(EVENT))
  }, [])
  return [value, set] as const
}

export function shadcnCommand(manager: PackageManager, args: string) {
  switch (manager) {
    case "pnpm":
      return `pnpm dlx shadcn@latest ${args}`
    case "npm":
      return `npx shadcn@latest ${args}`
    case "yarn":
      return `yarn dlx shadcn@latest ${args}`
    case "bun":
      return `bunx --bun shadcn@latest ${args}`
  }
}
