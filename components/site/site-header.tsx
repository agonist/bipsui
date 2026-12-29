import Link from "next/link"

import { NAV, PAGES_NAV } from "@/lib/nav"
import { getItem } from "@/lib/registry"
import { GITHUB_URL, SITE_NAME } from "@/lib/site"
import { THEMES } from "@/lib/themes"

import { CommandMenu, type SearchItem } from "./command-menu"
import { HeaderNav } from "./header-nav"
import { ThemeMenu } from "./theme-picker"
import { ThemeToggle } from "./theme-toggle"

const SEARCH_ITEMS: SearchItem[] = [...NAV, PAGES_NAV].flatMap((section) =>
  section.links.map((link) => {
    const slug = /^\/(?:components|pages)\/(.+)/.exec(link.href)?.[1]
    return { ...link, group: section.title, description: slug && getItem(slug)?.description }
  })
)

export function Logo() {
  return (
    <Link
      href="/"
      aria-label={`${SITE_NAME} home`}
      className="inline-flex items-center gap-1 text-[17px] font-semibold tracking-tight"
    >
      <span aria-hidden>
        bips<span className="text-muted-foreground">ui</span>
      </span>
      <span aria-hidden className="mt-1 inline-flex size-1.5 rounded-full bg-positive" />
    </Link>
  )
}

export function GitHubLink({ className }: { className?: string }) {
  return (
    <a
      href={GITHUB_URL}
      aria-label={`${SITE_NAME} on GitHub`}
      className={
        className ??
        "grid size-9 place-items-center rounded-4xl text-muted-foreground transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent hover:text-foreground active:scale-[0.97]"
      }
    >
      <GitHubMark className="size-[18px]" />
    </a>
  )
}

export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  )
}

export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-40 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Logo />
        <HeaderNav />
        <div className="ml-auto flex items-center gap-1">
          <div className="sm:mr-1">
            <CommandMenu items={SEARCH_ITEMS} />
          </div>
          <div className="hidden sm:block">
            <GitHubLink />
          </div>
          <ThemeMenu themes={THEMES} />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
