import type { Metadata } from "next"
import Link from "next/link"

import { DOCS, type ComponentDoc } from "@/content/docs"
import { getItem } from "@/lib/registry"

export const metadata: Metadata = {
  title: "Components",
  description: "Every BipsUI component: crypto, payments and the formatting libraries they share.",
}

const GROUPS: { group: ComponentDoc["group"]; body: string }[] = [
  { group: "Crypto", body: "Swaps, wallets, fees and transactions." },
  { group: "Payments", body: "Cards, bank transfers, statements and codes." },
  { group: "Utilities", body: "The exact formatting the components share, usable on its own." },
]

export default function ComponentsIndex() {
  return (
    <article className="pt-6 lg:pt-0">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight">Components</h1>
        <p className="mt-2 max-w-2xl text-pretty text-muted-foreground">
          Each one installs with the shadcn CLI, brings the pieces it builds on, and lands in your project as source you
          own.
        </p>
      </header>

      <div className="space-y-12">
        {GROUPS.map(({ group, body }) => (
          <section key={group} aria-labelledby={group.toLowerCase()}>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id={group.toLowerCase()} className="scroll-mt-20 text-xl font-semibold tracking-tight">
                {group}
                <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
                  {DOCS.filter((doc) => doc.group === group).length}
                </span>
              </h2>
              <p className="text-sm text-muted-foreground">{body}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {DOCS.filter((doc) => doc.group === group).map((doc) => {
                const item = getItem(doc.slug)
                return (
                  <li key={doc.slug}>
                    <Link
                      href={`/components/${doc.slug}`}
                      className="group flex h-full flex-col rounded-2xl border bg-card p-4 transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent/60 active:scale-[0.99]"
                    >
                      <span className="flex items-center justify-between gap-3 text-sm font-semibold">
                        {item?.title ?? doc.slug}
                        <span
                          aria-hidden
                          className="text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5"
                        >
                          →
                        </span>
                      </span>
                      <span className="mt-1 text-sm text-pretty text-muted-foreground">{item?.description}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </article>
  )
}
