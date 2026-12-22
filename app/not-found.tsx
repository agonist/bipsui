import Link from "next/link"

import { SiteFrame } from "@/components/site/site-frame"

export default function NotFound() {
  return (
    <SiteFrame>
      <main id="content" className="mx-auto flex max-w-xl flex-col items-center px-4 py-28 text-center sm:py-36">
        <p className="font-mono text-sm text-muted-foreground tabular-nums">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance">This page isn&apos;t here</h1>
        <p className="mt-3 text-balance text-muted-foreground">
          It may have moved, or the address has a typo. The components are all one click away.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/components"
            className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-primary/90 active:scale-[0.97]"
          >
            Browse components
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full border bg-card px-5 text-sm font-semibold transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.97]"
          >
            Home
          </Link>
        </div>
      </main>
    </SiteFrame>
  )
}
