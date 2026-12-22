import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { CodeBlock } from "@/components/site/code-block"
import { ComponentPreview } from "@/components/site/component-preview"
import { InstallCommand } from "@/components/site/install-command"
import { OnThisPage } from "@/components/site/on-this-page"
import { PropsTable } from "@/components/site/props-table"
import { DOCS, getDoc } from "@/content/docs"
import { DEMOS } from "@/demos"
import { EXAMPLES } from "@/demos/examples"
import { highlight } from "@/lib/highlight"
import { PAGES } from "@/lib/nav"
import { socialMetadata } from "@/lib/og"
import { getItem, installedPath, readSource } from "@/lib/registry"
import { SITE_NAME } from "@/lib/site"
import { findInterface } from "@/lib/source-types"
import { cn } from "@/lib/utils"

function sectionsFor(hasExamples: boolean) {
  return [
    { id: "installation", label: "Installation" },
    { id: "usage", label: "Usage" },
    ...(hasExamples ? [{ id: "examples", label: "Examples" }] : []),
    { id: "api-reference", label: "API reference" },
    { id: "source", label: "Source" },
  ]
}

function requiredFields(file: string, title: string) {
  return findInterface(file, title)
    ?.fields.filter((field) => field.required)
    .map((field) => field.name)
}

// Only the documented components exist: the site is built once into static files.
export const dynamicParams = false

export function generateStaticParams() {
  return DOCS.map((doc) => ({ slug: doc.slug }))
}

export async function generateMetadata({ params }: PageProps<"/components/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const title = getItem(slug)?.title ?? slug
  return {
    title,
    description: getItem(slug)?.description,
    ...socialMetadata(`/components/${slug}/og.png`, `${title}, a ${SITE_NAME} component`),
  }
}

export default async function ComponentPage({ params }: PageProps<"/components/[slug]">) {
  const { slug } = await params
  const doc = getDoc(slug)
  const item = getItem(slug)
  const demo = DEMOS[slug]
  if (!doc || !item || !demo) notFound()

  const demoCode = readSource(demo.file)
  const demoHtml = await highlight(demoCode)
  const Demo = demo.component
  // An item can bring a helper along; the component is the file named after it.
  const mainFile = item.files?.find((file) => file.path.includes(`/${slug}.`))
  const examples = await Promise.all(
    (EXAMPLES[slug] ?? []).map(async (example) => {
      const code = readSource(example.file)
      return { ...example, code, html: await highlight(code) }
    })
  )
  const index = PAGES.findIndex((page) => page.href === `/components/${slug}`)
  const previous = PAGES[index - 1]
  const next = PAGES[index + 1]
  // What the CLI brings along: npm packages, and BipsUI pieces, linked when they have a page.
  const extras = [
    ...(item.dependencies ?? []).map((name) => ({ name, href: undefined, npm: true })),
    ...(item.registryDependencies ?? [])
      .filter((dep) => dep !== "@bipsui/theme")
      .map((dep) => {
        const name = dep.replace("@bipsui/", "")
        const documented = getDoc(name)
        return { name: getItem(name)?.title ?? name, href: documented ? `/components/${name}` : undefined, npm: false }
      }),
  ]

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_11rem] xl:gap-12">
      <article className="min-w-0 pt-6 lg:pt-0">
        <header className="mb-8">
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/components" className="transition-colors hover:text-foreground">
                  Components
                </Link>
              </li>
              <li aria-hidden className="text-muted-foreground/50">
                /
              </li>
              <li>
                <Link
                  href={`/components#${doc.group.toLowerCase()}`}
                  className="transition-colors hover:text-foreground"
                >
                  {doc.group}
                </Link>
              </li>
            </ol>
          </nav>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{item.title}</h1>
          <p className="mt-3 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{item.description}</p>
        </header>

        <ComponentPreview code={demoCode} codeHtml={demoHtml}>
          <Demo />
        </ComponentPreview>

        <Section id="installation" title="Installation">
          <InstallCommand args={`add @bipsui/${slug}`} />
          {extras.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="mr-1">Also installs</span>
              {extras.map((extra) =>
                extra.href ? (
                  <Link
                    key={extra.name}
                    href={extra.href}
                    className="inline-flex h-7 items-center rounded-full border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                  >
                    {extra.name}
                  </Link>
                ) : (
                  <span
                    key={extra.name}
                    className={cn(
                      "inline-flex h-7 items-center rounded-full border bg-card px-3 text-xs text-foreground",
                      extra.npm ? "font-mono" : "font-medium"
                    )}
                  >
                    {extra.name}
                  </span>
                )
              )}
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            First time? Add the BipsUI registry to your <code className="font-mono text-[13px]">components.json</code>{" "}
            once, as the{" "}
            <Link href="/docs/installation" className="font-medium text-foreground underline underline-offset-4">
              installation guide
            </Link>{" "}
            shows.
          </p>
        </Section>

        <Section id="usage" title="Usage">
          <CodeBlock code={doc.usage} />
          {doc.notes && (
            <ul className="space-y-2.5 text-sm leading-6 text-muted-foreground">
              {doc.notes.map((note) => (
                <li key={note} className="flex gap-3">
                  <span className="mt-2.5 size-1 shrink-0 rounded-full bg-muted-foreground/60" />
                  {note}
                </li>
              ))}
            </ul>
          )}
        </Section>

        {examples.length > 0 && (
          <Section id="examples" title="Examples">
            <div className="space-y-12">
              {examples.map((example) => {
                const Example = example.component
                const id = `example-${example.id}`
                return (
                  <div key={example.id} className="space-y-3">
                    <div>
                      <h3 id={id} className="group scroll-mt-20 text-base font-semibold">
                        <a href={`#${id}`} className="inline-flex items-center gap-2">
                          {example.title}
                          <span
                            aria-hidden
                            className="text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                          >
                            #
                          </span>
                        </a>
                      </h3>
                      <p className="mt-1 text-sm text-pretty text-muted-foreground">{example.description}</p>
                    </div>
                    <ComponentPreview code={example.code} codeHtml={example.html} compact>
                      <Example />
                    </ComponentPreview>
                  </div>
                )
              })}
            </div>
          </Section>
        )}

        <Section id="api-reference" title="API reference">
          {doc.api.map((table) => (
            <PropsTable
              key={table.title}
              title={table.title}
              props={table.props}
              required={mainFile && requiredFields(mainFile.path, table.title)}
            />
          ))}
        </Section>

        <Section id="source" title="Source">
          <p className="text-sm text-muted-foreground">Prefer copying by hand? These are the files the CLI writes.</p>
          {(item.files ?? []).map((file) => {
            const source = readSource(file.path)
            return (
              <details key={file.path} className="source-details group rounded-2xl border bg-card open:bg-transparent">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-mono text-[13px] [&::-webkit-details-marker]:hidden">
                  {installedPath(file)}
                  <span className="font-sans text-xs text-muted-foreground">
                    {source.split("\n").length} lines
                    <span className="ml-2 inline-block transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open:rotate-90 motion-reduce:transition-none">
                      ›
                    </span>
                  </span>
                </summary>
                <CodeBlock code={source} className="m-2 mt-0" bodyClassName="max-h-[36rem] overflow-y-auto" />
              </details>
            )
          })}
        </Section>

        <nav aria-label="More components" className="mt-16 grid gap-3 sm:grid-cols-2">
          {previous && <PagerLink href={previous.href} label={previous.label} direction="previous" />}
          {next && <PagerLink href={next.href} label={next.label} direction="next" />}
        </nav>
      </article>

      <aside className="hidden xl:block">
        <div className="sticky top-14 py-8">
          <OnThisPage items={sectionsFor(examples.length > 0)} />
        </div>
      </aside>
    </div>
  )
}

function PagerLink({ href, label, direction }: { href: string; label: string; direction: "previous" | "next" }) {
  const next = direction === "next"
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col gap-0.5 rounded-2xl border bg-card px-4 py-3 transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent/60 active:scale-[0.99]",
        next && "items-end text-right sm:col-start-2"
      )}
    >
      <span className="text-xs text-muted-foreground">{next ? "Next" : "Previous"}</span>
      <span className="text-sm font-medium">{next ? `${label} →` : `← ${label}`}</span>
    </Link>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-16 space-y-4">
      <h2 id={id} className="group scroll-mt-20 text-xl font-semibold tracking-tight">
        <a href={`#${id}`} className="inline-flex items-center gap-2">
          {title}
          <span
            aria-hidden
            className="text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100"
          >
            #
          </span>
        </a>
      </h2>
      {children}
    </section>
  )
}
