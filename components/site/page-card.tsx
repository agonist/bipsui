import Link from "next/link"

import { getItem } from "@/lib/registry"
import { cn } from "@/lib/utils"

/** How many of its pieces are components with a page of their own. */
export function pieces(slug: string) {
  return (getItem(slug)?.registryDependencies ?? [])
    .map((name) => name.replace("@bipsui/", ""))
    .filter((name) => getItem(name)?.type === "registry:ui")
}

/** An example page: its picture in the reader's theme, name and description. The whole card is the link. */
export function PageCard({ slug, className }: { slug: string; className?: string }) {
  const item = getItem(slug)
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-3xl border bg-card transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] has-[a:active]:scale-[0.99] has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50",
        className
      )}
    >
      <div className="aspect-[16/10] overflow-hidden border-b bg-background">
        {(["light", "dark"] as const).map((theme) => (
          // A plain image: the site is exported, so there is no server to resize it. The other
          // theme's stays unloaded, as a lazy image that isn't displayed is never fetched.
          // oxlint-disable-next-line next/no-img-element
          <img
            key={theme}
            src={`/pages/${slug}-${theme}.webp`}
            alt=""
            width={1280}
            height={800}
            loading="lazy"
            decoding="async"
            className={cn("size-full object-cover", theme === "light" ? "dark:hidden" : "hidden dark:block")}
          />
        ))}
      </div>
      <div className="flex flex-1 flex-col p-5 transition-colors duration-150 group-hover:bg-accent/60">
        <h3 className="font-semibold">
          <Link
            href={`/pages/${slug}`}
            className="flex items-center justify-between gap-3 outline-none after:absolute after:inset-0 after:content-['']"
          >
            {item?.title ?? slug}
            <span
              aria-hidden
              className="text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5"
            >
              →
            </span>
          </Link>
        </h3>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{item?.description}</p>
        <p className="mt-auto pt-3 text-xs text-muted-foreground">Made of {pieces(slug).length} components</p>
      </div>
    </article>
  )
}
