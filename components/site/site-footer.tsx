import Link from "next/link"

import { GITHUB_URL } from "@/lib/site"

import { Logo } from "./site-header"

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Docs",
    links: [
      { href: "/", label: "Introduction" },
      { href: "/docs/installation", label: "Installation" },
      { href: "/docs/customising", label: "Customising" },
      { href: "/components", label: "All components" },
      { href: "/pages", label: "Example pages" },
    ],
  },
  {
    title: "Start with",
    links: [
      { href: "/components/swap-widget", label: "Swap Widget" },
      { href: "/components/payment-card", label: "Payment Card" },
      { href: "/components/transaction-list", label: "Transaction List" },
      { href: "/components/amount-input", label: "Amount Input" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: GITHUB_URL, label: "GitHub" },
      { href: `${GITHUB_URL}/blob/main/LICENSE`, label: "MIT licence" },
      { href: "/r/registry.json", label: "Registry index" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-10 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <Logo />
            <p className="mt-3 max-w-64 text-sm text-pretty text-muted-foreground">
              Fintech components for React. A hobby project: copy it, change it, ship it.
            </p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title} className="text-sm">
              <h2 className="font-medium">{column.title}</h2>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.href.startsWith("/") && !link.href.endsWith(".json") ? (
                      <Link href={link.href} className="text-muted-foreground transition-colors hover:text-foreground">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="text-muted-foreground transition-colors hover:text-foreground">
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-12 border-t pt-6 text-xs text-muted-foreground">
          © 2026 Agonist. Free to use under the MIT licence.
        </p>
      </div>
    </footer>
  )
}
