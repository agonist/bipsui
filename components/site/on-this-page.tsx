"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/** The page's sections, with the one being read marked as the reader scrolls. */
export function OnThisPage({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = React.useState(items[0]?.id)

  React.useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      // The last section whose heading has passed under the header, or the first one.
      let current = items[0]?.id
      for (const item of items) {
        const heading = document.getElementById(item.id)
        if (heading && heading.getBoundingClientRect().top < 140) current = item.id
      }
      // At the very bottom, the last section counts even if its heading never reached the top.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = items[items.length - 1]?.id
      }
      setActive(current)
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.cancelAnimationFrame(frame)
    }
  }, [items])

  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="mb-3 text-xs font-medium text-muted-foreground">On this page</p>
      <ul className="border-l">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={item.id === active ? "location" : undefined}
              className={cn(
                "-ml-px block border-l py-1.5 pl-3 transition-colors duration-150",
                item.id === active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
