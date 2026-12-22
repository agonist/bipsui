import { PAGE_DOCS } from "@/content/pages"
import { ogImage } from "@/lib/og"
import { getItem } from "@/lib/registry"
import { SITE_NAME } from "@/lib/site"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return PAGE_DOCS.map((page) => ({ slug: page.slug }))
}

/** An example page's social card, exported as out/pages/<slug>/og.png. */
export async function GET(_request: Request, { params }: RouteContext<"/pages/[slug]/og.png">) {
  const { slug } = await params
  const item = getItem(slug)
  return ogImage({ eyebrow: `Pages · ${SITE_NAME}`, title: item?.title ?? slug, description: item?.description })
}
