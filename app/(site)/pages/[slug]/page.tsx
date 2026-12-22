import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { CodeBlock } from "@/components/site/code-block"
import { InstallCommand } from "@/components/site/install-command"
import { PageCard, pieces } from "@/components/site/page-card"
import { PagePreview } from "@/components/site/page-preview"
import { FirstTime, Section, SourceFiles } from "@/components/site/section"
import { PAGE_DOCS } from "@/content/pages"
import { socialMetadata } from "@/lib/og"
import { getItem } from "@/lib/registry"
import { SITE_NAME } from "@/lib/site"

export const dynamicParams = false

export function generateStaticParams() {
  return PAGE_DOCS.map((page) => ({ slug: page.slug }))
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const title = getItem(slug)?.title ?? slug
  return {
    title: `${title} page`,
    description: getItem(slug)?.description,
    ...socialMetadata(`/pages/${slug}/og.png`, `${title}, a page made of ${SITE_NAME} components`),
  }
}

/** wallet-page → WalletPage */
const componentName = (slug: string) => slug.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())

export default async function ExamplePage({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params
  const index = PAGE_DOCS.findIndex((page) => page.slug === slug)
  const page = PAGE_DOCS[index]
  const item = getItem(slug)
  if (!page || !item) notFound()

  const name = componentName(slug)
  const others = [1, 2, 3].map((step) => PAGE_DOCS[(index + step) % PAGE_DOCS.length])

  return (
    <main id="content" className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:pt-10">
      <header className="mb-8">
        <nav aria-label="Breadcrumb">
          <Link href="/pages" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Pages
          </Link>
        </nav>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{item.title}</h1>
        <p className="mt-3 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{item.description}</p>
      </header>

      <PagePreview slug={slug} title={item.title ?? slug} />

      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <Section id="installation" title="Installation">
            <InstallCommand args={`add @bipsui/${slug}`} />
            <FirstTime />
          </Section>

          <Section id="usage" title="Usage">
            <CodeBlock
              code={`import { ${name} } from "@/components/${slug}"\n\nexport default function Page() {\n  return <${name} />\n}`}
            />
            <ul className="space-y-2.5 text-sm leading-6 text-muted-foreground">
              {page.notes.map((note) => (
                <li key={note} className="flex gap-3">
                  <span className="mt-2.5 size-1 shrink-0 rounded-full bg-muted-foreground/60" />
                  {note}
                </li>
              ))}
            </ul>
          </Section>

          <Section id="source" title="Source">
            <SourceFiles files={item.files ?? []} />
          </Section>
        </div>

        <Section id="made-of" title="Made of">
          <ul className="flex flex-wrap gap-2 lg:block lg:space-y-1">
            {pieces(slug).map((piece) => (
              <li key={piece}>
                <Link
                  href={`/components/${piece}`}
                  className="group relative flex min-h-9 items-center justify-between gap-3 rounded-full border bg-card px-3.5 text-sm font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-1 hover:bg-accent lg:-mx-3 lg:rounded-xl lg:border-0 lg:bg-transparent lg:px-3"
                >
                  {getItem(piece)?.title}
                  <span
                    aria-hidden
                    className="text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5 max-lg:hidden"
                  >
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section id="more" title="More pages">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((other, place) => (
            // Two columns fit two.
            <li key={other.slug} className={place === 2 ? "sm:max-lg:hidden" : undefined}>
              <PageCard slug={other.slug} />
            </li>
          ))}
        </ul>
      </Section>
    </main>
  )
}
