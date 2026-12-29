import type { MetadataRoute } from "next"

import { DOCS } from "@/content/docs"
import { PAGE_DOCS } from "@/content/pages"
import { SITE_URL } from "@/lib/site"

export const dynamic = "force-static"

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, priority: 1 },
    { url: `${SITE_URL}/docs/installation`, priority: 0.8 },
    { url: `${SITE_URL}/docs/themes`, priority: 0.7 },
    { url: `${SITE_URL}/docs/customising`, priority: 0.6 },
    { url: `${SITE_URL}/components`, priority: 0.8 },
    { url: `${SITE_URL}/pages`, priority: 0.8 },
    ...PAGE_DOCS.map((page) => ({ url: `${SITE_URL}/pages/${page.slug}`, priority: 0.7 })),
    ...DOCS.map((doc) => ({ url: `${SITE_URL}/components/${doc.slug}`, priority: 0.7 })),
  ]
}
