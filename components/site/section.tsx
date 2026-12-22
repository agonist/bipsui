import Link from "next/link"

import { installedPath, readSource, type RegistryItem } from "@/lib/registry"

import { CodeBlock } from "./code-block"

/** A part of a page about a component, with a heading that links to itself. */
export function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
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

/** Under an install command, for readers who haven't added the registry yet. */
export function FirstTime() {
  return (
    <p className="text-sm text-muted-foreground">
      First time? Add the BipsUI registry to your <code className="font-mono text-[13px]">components.json</code> once,
      as the{" "}
      <Link href="/docs/installation" className="font-medium text-foreground underline underline-offset-4">
        installation guide
      </Link>{" "}
      shows.
    </p>
  )
}

/** What the CLI writes, to read or copy by hand. */
export function SourceFiles({ files }: { files: NonNullable<RegistryItem["files"]> }) {
  return files.map((file) => {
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
  })
}
