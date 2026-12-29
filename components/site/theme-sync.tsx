"use client"

import * as React from "react"

import { followTheme } from "@/lib/theme"

/** Follows the theme picked in another tab, or on the page that frames this one. */
export function ThemeSync() {
  React.useEffect(followTheme, [])
  return null
}
