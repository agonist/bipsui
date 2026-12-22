"use client"

import * as React from "react"

/** Follows the theme picked in another tab, or on the page that frames this one. */
export function ThemeSync() {
  React.useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === "theme") document.documentElement.classList.toggle("dark", event.newValue === "dark")
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])
  return null
}
