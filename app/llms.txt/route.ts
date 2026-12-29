import { DOCS, type ComponentDoc } from "@/content/docs"
import { PAGE_DOCS } from "@/content/pages"
import { getItem } from "@/lib/registry"
import { GITHUB_URL, SITE_NAME, SITE_URL } from "@/lib/site"
import { THEMES } from "@/lib/themes"

export const dynamic = "force-static"

/** Registry items, a line each, with the part of the site their pages are in. */
function list(slugs: string[], section: "components" | "pages") {
  return slugs
    .map((slug) => {
      const item = getItem(slug)
      return `- [${item?.title}](${SITE_URL}/${section}/${slug}): ${item?.description} Add: \`@bipsui/${slug}\``
    })
    .join("\n")
}

const components = (group: ComponentDoc["group"]) =>
  list(
    DOCS.filter((doc) => doc.group === group).map((doc) => doc.slug),
    "components"
  )

/** The site in one plain text file, for coding agents (llmstxt.org): what there is and how to add it. */
export function GET() {
  return new Response(
    `# ${SITE_NAME}

> Fintech components for React, as a shadcn registry: swaps, wallets, cards, payments, statements and chat assistants that act. The source is copied into your project.

They need React 19, Tailwind CSS v4 and shadcn. Add the registry to \`components.json\` once:

\`\`\`json
${JSON.stringify({ registries: { "@bipsui": `${SITE_URL}/r/{name}.json` } }, null, 2)}
\`\`\`

Then add a component: \`npx shadcn@latest add @bipsui/swap-widget\`. It lands in \`components/ui\`, with the pieces it builds on.

Amounts are decimal strings or bigints, never floats. Each page has the props, a usage example and the full source; the source is also in \`${SITE_URL}/r/<name>.json\`.

## Docs

- [Installation](${SITE_URL}/docs/installation): setting up shadcn and the registry.
- [Themes](${SITE_URL}/docs/themes): ${THEMES.length} looks to install, colours, corners and font: ${THEMES.map(({ name }) => `\`@bipsui/theme-${name}\``).join(", ")}.
- [Customising](${SITE_URL}/docs/customising): words, languages, colours, motion, forms and updates.
- [Source on GitHub](${GITHUB_URL})

## Pages

Whole screens made of the components below, with sample data to replace. Each lands in \`components/\` as one file.

${list(
  PAGE_DOCS.map((page) => page.slug),
  "pages"
)}

## Crypto

${components("Crypto")}

## Payments

${components("Payments")}

## Assistant

${components("Assistant")}

## Utilities

${components("Utilities")}
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } }
  )
}
