"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const LINKS = [
  { href: "/components", label: "Components", section: "/components", className: "" },
  { href: "/pages", label: "Pages", section: "/pages", className: "max-[22rem]:hidden" },
  // On a phone the docs carry their own row of links, so the header does without this one.
  { href: "/docs/installation", label: "Docs", section: "/docs", className: "hidden sm:block" },
]

export function HeaderNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Main" className="flex items-center gap-4 text-sm sm:gap-5">
      {LINKS.map((link) => {
        const current = pathname === link.section || pathname.startsWith(`${link.section}/`)
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "py-3 transition-colors duration-150",
              current ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              link.className
            )}
          >
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
