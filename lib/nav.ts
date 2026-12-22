import type { NavSection } from "@/components/site/sidebar"
import { DOCS, type ComponentDoc } from "@/content/docs"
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
      { href: "/docs/customising", label: "Customising" },
      { href: "/components", label: "All components" },
    ],
  },
  { title: "Crypto", links: linksFor("Crypto") },
  { title: "Payments", links: linksFor("Payments") },
  { title: "Utilities", links: linksFor("Utilities") },
]

/** Every docs page in reading order, for previous and next links. */
export const PAGES = NAV.flatMap((section) => section.links)
