import type { Metadata } from "next"
import Link from "next/link"

import { DOCS, type ComponentDoc } from "@/content/docs"
import { DEMOS } from "@/demos"
import { getItem } from "@/lib/registry"
import { cn } from "@/lib/utils"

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
              {DOCS.filter((doc) => doc.group === group).map((doc) => (
                <ComponentCard key={doc.slug} slug={doc.slug} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </article>
  )
}

// Demos that keep room free below for their popover, which never opens here.
const POPOVER_DEMOS = new Set(["token-select", "network-select"])

/**
 * The live demo, shrunk and inert, above the name and description. The whole card is the link;
 * a demo taller than the preview shows its top, which is where each one starts.
 */
function ComponentCard({ slug }: { slug: string }) {
  const item = getItem(slug)
  const Demo = DEMOS[slug]?.component
  return (
    <li className="group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] has-[a:active]:scale-[0.99] has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50">
      {Demo && (
        <div inert className="preview-canvas relative h-44 overflow-hidden border-b select-none">
          <div
            className={cn(
              "absolute top-0 left-1/2 flex h-[17.6rem] w-[44rem] origin-top -translate-x-1/2 scale-[0.625] [align-items:safe_center] justify-center p-6",
              POPOVER_DEMOS.has(slug) && "*:min-h-0 *:pt-0"
            )}
          >
            <Demo />
          </div>
        </div>
      )}
      <div className="flex flex-1 flex-col p-4 transition-colors duration-150 group-hover:bg-accent/60">
        <Link
          href={`/components/${slug}`}
          className="flex items-center justify-between gap-3 text-sm font-semibold outline-none after:absolute after:inset-0 after:content-['']"
        >
          {item?.title ?? slug}
          <span
            aria-hidden
            className="text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5"
          >
            →
          </span>
        </Link>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{item?.description}</p>
      </div>
    </li>
  )
}
