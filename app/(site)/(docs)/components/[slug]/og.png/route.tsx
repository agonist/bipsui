import { DOCS, getDoc } from "@/content/docs"
import { ogImage } from "@/lib/og"
import { getItem } from "@/lib/registry"
import { SITE_NAME } from "@/lib/site"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return DOCS.map((doc) => ({ slug: doc.slug }))
}

/** A component's social card, exported as out/components/<slug>/og.png. */
export async function GET(_request: Request, { params }: RouteContext<"/components/[slug]/og.png">) {
  const { slug } = await params
  const item = getItem(slug)
  return ogImage({
    eyebrow: `${getDoc(slug)?.group ?? "Components"} · ${SITE_NAME}`,
    title: item?.title ?? slug,
    description: item?.description,
  })
}
