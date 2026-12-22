import type { Metadata } from "next"
import Link from "next/link"

import { CodeBlock } from "@/components/site/code-block"
import { InstallCommand } from "@/components/site/install-command"
import { SITE_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Installation",
  description: "Add the BipsUI registry to a shadcn project and install your first component.",
}

export default function InstallationPage() {
  return (
    <article className="max-w-2xl pt-6 lg:pt-0">
      <header className="mb-10">
        <div className="text-sm text-muted-foreground">Getting started</div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight">Installation</h1>
        <p className="mt-2 text-pretty text-muted-foreground">
          BipsUI is a shadcn registry. Components land in your project as source you own: no package to update, nothing
          to eject.
        </p>
      </header>

      <ol className="space-y-12">
        <Step number={1} title="Set up shadcn">
          <p>
            BipsUI needs React 19, Tailwind CSS v4 and shadcn. Any framework works: Next.js, Vite, React Router and
            TanStack Start are tested. If you already use shadcn components, skip this step.
          </p>
          <InstallCommand args="init" />
        </Step>

        <Step number={2} title="Add the BipsUI registry">
          <p>
            Tell the CLI where <code className="font-mono text-[13px]">@bipsui</code> components live, in{" "}
            <code className="font-mono text-[13px]">components.json</code>. Once, per project:
          </p>
          <CodeBlock
            lang="json"
            title="components.json"
            code={JSON.stringify({ registries: { "@bipsui": `${SITE_URL}/r/{name}.json` } }, null, 2)}
          />
        </Step>

        <Step number={3} title="Add a component">
          <p>
            The CLI copies the component, the BipsUI pieces it builds on and the colour tokens, and installs{" "}
            <code className="font-mono text-[13px]">motion</code> when the component animates.
          </p>
          <InstallCommand args="add @bipsui/swap-widget" />
        </Step>

        <Step number={4} title="Use it">
          <CodeBlock
            code={`import { SwapWidget } from "@/components/ui/swap-widget"

export default function Page() {
  return <SwapWidget tokens={tokens} />
}`}
          />
          <p>
            Every component page has a live example, its props and the full source.{" "}
            <Link href="/components/swap-widget" className="font-medium text-foreground underline underline-offset-4">
              Browse components
            </Link>
            .
          </p>
        </Step>
      </ol>

      <section className="mt-16 space-y-3 rounded-2xl border bg-card p-5 text-sm">
        <h2 className="font-semibold">About &quot;use client&quot;</h2>
        <p className="text-muted-foreground">
          Interactive components start with <code className="font-mono text-[13px]">&quot;use client&quot;</code>. It is
          a React directive, not a Next.js one: where React Server Components are on, such as the Next.js App Router, it
          marks the component as client-side. Everywhere else it does nothing, so you can keep it or delete it.
        </p>
      </section>

      <section className="mt-4 space-y-3 rounded-2xl border bg-card p-5 text-sm">
        <h2 className="font-semibold">What the theme adds</h2>
        <p className="text-muted-foreground">
          Components use the standard shadcn tokens (<code className="font-mono text-[13px]">background</code>,{" "}
          <code className="font-mono text-[13px]">muted</code>, <code className="font-mono text-[13px]">primary</code>…)
          plus three of their own, written to your CSS the first time you add a component:
        </p>
        <ul className="flex flex-wrap gap-2">
          {[
            ["positive", "bg-positive"],
            ["negative", "bg-negative"],
            ["warning", "bg-warning"],
          ].map(([name, swatch]) => (
            <li key={name} className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs">
              <span className={`size-2.5 rounded-full ${swatch}`} />
              --{name}
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <li className="relative pl-11">
      <span className="absolute top-0 left-0 grid size-7 place-items-center rounded-full border bg-card text-xs font-semibold tabular-nums">
        {number}
      </span>
      <h2 className="text-lg leading-7 font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-4 text-sm leading-6 text-muted-foreground">{children}</div>
    </li>
  )
}
