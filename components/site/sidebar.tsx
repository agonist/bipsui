"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

export interface NavSection {
  title: string
  links: { href: string; label: string }[]
}

export function Sidebar({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname()
  const navRef = React.useRef<HTMLElement>(null)

  // The list is taller than a laptop screen: when the current page's link sits below the fold,
  // or under the fade at the bottom, the sidebar scrolls it to the middle.
  React.useLayoutEffect(() => {
    const scroller = navRef.current?.parentElement
    const link = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!scroller || !link) return
    const top = link.getBoundingClientRect().top - scroller.getBoundingClientRect().top
    if (top < 0 || top + link.offsetHeight > scroller.clientHeight - 48) {
      scroller.scrollTop += top - (scroller.clientHeight - link.offsetHeight) / 2
    }
  }, [pathname])

  return (
    <nav ref={navRef} aria-label="Docs" className="space-y-5 text-sm">
      {sections.map((section) => (
        <div key={section.title}>
          <div className="mb-1.5 px-2.5 text-xs font-medium text-muted-foreground">{section.title}</div>
          <ul>
            {section.links.map((link) => {
              const active = pathname === link.href
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block rounded-lg px-2.5 py-1 transition-colors duration-150",
                      active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/** On small screens the sidebar becomes a row of chips that scrolls sideways. */
export function MobileNav({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname()
  const links = sections.flatMap((section) => section.links)
  const navRef = React.useRef<HTMLElement>(null)

  // The current page's chip scrolls into view, centred: on a phone it can be far along the row.
  React.useLayoutEffect(() => {
    const nav = navRef.current
    const chip = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (nav && chip) nav.scrollLeft = chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2
  }, [pathname])

  return (
    <nav
      ref={navRef}
      aria-label="Docs"
      className="relative -mx-4 overflow-x-auto overscroll-x-contain px-4 pb-1 lg:hidden"
    >
      <ul className="flex w-max gap-1.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={cn(
                "block rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-colors",
                pathname === link.href
                  ? "bg-foreground text-background"
                  : "bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
