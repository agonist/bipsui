import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ThemeSync } from "@/components/site/theme-sync"
import { PAGE_DEMOS } from "@/demos/pages"
import { getItem } from "@/lib/registry"

export const dynamicParams = false

export function generateStaticParams() {
  return Object.keys(PAGE_DEMOS).map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: PageProps<"/view/[slug]">): Promise<Metadata> {
  const { slug } = await params
  return {
    title: getItem(slug)?.title ?? slug,
    description: getItem(slug)?.description,
    // The page about it is the one to find.
    alternates: { canonical: `/pages/${slug}` },
    robots: { index: false },
  }
}

/** One example page on its own, as it looks in an app. The previews on /pages frame it. */
export default async function PageView({ params }: PageProps<"/view/[slug]">) {
  const { slug } = await params
  const Page = PAGE_DEMOS[slug]
  if (!Page) notFound()
  return (
    <>
      <ThemeSync />
      <Page />
    </>
  )
}
