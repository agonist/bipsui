import type { NavSection } from "@/components/site/sidebar"
import { DOCS, type ComponentDoc } from "@/content/docs"
import { PAGE_DOCS } from "@/content/pages"
import { getItem } from "@/lib/registry"

function linksFor(group: ComponentDoc["group"]) {
  return DOCS.filter((doc) => doc.group === group).map((doc) => ({
    href: `/components/${doc.slug}`,
    label: getItem(doc.slug)?.title ?? doc.slug,
  }))
}

export const NAV: NavSection[] = [
  {
    title: "Getting started",
    links: [
      { href: "/", label: "Introduction" },
      { href: "/docs/installation", label: "Installation" },
      { href: "/docs/themes", label: "Themes" },
      { href: "/docs/customising", label: "Customising" },
      { href: "/components", label: "All components" },
    ],
  },
  { title: "Crypto", links: linksFor("Crypto") },
  { title: "Payments", links: linksFor("Payments") },
  { title: "Assistant", links: linksFor("Assistant") },
  { title: "Utilities", links: linksFor("Utilities") },
]

/** The example pages. They have a layout of their own, so the docs sidebar leaves them out. */
export const PAGES_NAV: NavSection = {
  title: "Pages",
  links: [
    { href: "/pages", label: "All pages" },
    ...PAGE_DOCS.map((page) => ({ href: `/pages/${page.slug}`, label: getItem(page.slug)?.title ?? page.slug })),
  ],
}

/** Every docs page in reading order, for previous and next links. */
export const READING_ORDER = NAV.flatMap((section) => section.links)
