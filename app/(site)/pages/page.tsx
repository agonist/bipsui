import type { Metadata } from "next"

import { PageCard } from "@/components/site/page-card"
import { PAGE_DOCS } from "@/content/pages"

export const metadata: Metadata = {
  title: "Pages",
  description: "Whole fintech screens made of BipsUI components: a wallet, an exchange, a bank account and more.",
}

export default function PagesIndex() {
  return (
    <main id="content" className="mx-auto max-w-7xl px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pages</h1>
        <p className="mt-3 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
          Whole screens made of the components, working from the first tap to the receipt. Each installs as one file
          with sample data at the end, ready for yours.
        </p>
      </header>
      {/* Two wide, then three: the pages with the most in them get the most room. */}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {PAGE_DOCS.map((page, index) => (
          <li key={page.slug} className={index < 2 ? "lg:col-span-3" : "lg:col-span-2"}>
            <PageCard slug={page.slug} />
          </li>
        ))}
      </ul>
    </main>
  )
}
