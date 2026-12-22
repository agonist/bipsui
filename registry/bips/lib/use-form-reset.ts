"use client"

import * as React from "react"

/**
 * Runs `onReset` when the form around a field is reset, by a reset button or `form.reset()`.
 * The browser puts plain inputs back by itself; a field that keeps its own state has to be told.
 */
export function useFormReset(
  field: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  onReset: () => void
) {
  const latest = React.useRef(onReset)
  React.useLayoutEffect(() => {
    latest.current = onReset
  })
  React.useEffect(() => {
    const form = field.current?.form
    if (!form) return
    const handle = (event: Event) => {
      if (!event.defaultPrevented) latest.current()
    }
    form.addEventListener("reset", handle)
    return () => form.removeEventListener("reset", handle)
  }, [field])
}
