import type { Metadata } from "next"
import Link from "next/link"

import { CodeBlock } from "@/components/site/code-block"
import { ThemeActions } from "@/components/site/theme-picker"
import AmountInputDemo from "@/demos/amount-input-demo"
import MiniChartDemo from "@/demos/mini-chart-demo"
import { THEMES } from "@/lib/themes"

export const metadata: Metadata = {
  title: "Themes",
  description: "The same BipsUI components in five looks: colours, corners and font. Install one, or write your own.",
}

export default function ThemesPage() {
  return (
    <article className="pt-6 lg:pt-0">
      <header className="mb-10 max-w-2xl">
        <div className="text-sm text-muted-foreground">Getting started</div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight">Themes</h1>
        <p className="mt-2 text-pretty text-muted-foreground">
          The same components in five looks. Colours, corners and the font all come from your theme, so a component
          never has to be edited to fit in.
        </p>
      </header>

      <div className="grid gap-4 xl:grid-cols-2">
        {THEMES.map((theme) => (
          // Everything inside wears this theme, whichever the page has.
          <section
            key={theme.name}
            data-theme={theme.name}
            aria-labelledby={theme.name}
            className="flex min-w-0 flex-col rounded-3xl border bg-background font-sans text-foreground"
          >
            <div className="px-5 pt-4">
              <h2 id={theme.name} className="scroll-mt-20 text-lg leading-7 font-semibold tracking-tight">
                {theme.title}
              </h2>
              <p className="mt-0.5 min-h-10 text-sm leading-5 text-pretty text-muted-foreground">{theme.description}</p>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-3 py-6 sm:px-8">
              <AmountInputDemo />
              <MiniChartDemo />
            </div>
            <ThemeActions name={theme.name} title={theme.title} />
          </section>
        ))}

        <section aria-labelledby="your-own" className="flex min-w-0 flex-col rounded-3xl border bg-card px-5 pt-4 pb-5">
          <h2 id="your-own" className="scroll-mt-20 text-lg leading-7 font-semibold tracking-tight">
            Yours
          </h2>
          <div className="mt-0.5 space-y-4 text-sm leading-6 text-muted-foreground">
            <p>
              Any shadcn theme works, the one you have included. These do most of the work, in the CSS file shadcn set
              up:
            </p>
            <CodeBlock
              title="globals.css"
              code={`:root {
  --radius: 0.625rem; /* every corner */
  --background: oklch(0.985 0 0);
  --card: oklch(1 0 0);
  --muted: oklch(0.965 0 0);
  --primary: oklch(0.2 0 0); /* the main button */
  --positive: oklch(0.525 0.14 155); /* money in */
  --negative: oklch(0.56 0.2 25);
}`}
            />
            <p>
              Installing a theme replaces the colours, corners and font your project has, so commit first. Components
              you add later leave them alone. More in{" "}
              <Link
                href="/docs/customising#colours"
                className="font-medium text-foreground underline underline-offset-4"
              >
                Customising
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </article>
  )
}
