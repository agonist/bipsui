import { DOCS, type ComponentDoc } from "@/content/docs"
import { getItem } from "@/lib/registry"
import { GITHUB_URL, SITE_NAME, SITE_URL } from "@/lib/site"

export const dynamic = "force-static"

/** A group's components, a line each. */
function list(group: ComponentDoc["group"]) {
  return DOCS.filter((doc) => doc.group === group)
    .map((doc) => {
      const item = getItem(doc.slug)
      return `- [${item?.title}](${SITE_URL}/components/${doc.slug}): ${item?.description} Add: \`@bipsui/${doc.slug}\``
    })
    .join("\n")
}

/** The site in one plain text file, for coding agents (llmstxt.org): what there is and how to add it. */
export function GET() {
  return new Response(
    `# ${SITE_NAME}

> Fintech components for React, as a shadcn registry: swaps, wallets, cards, payments and statements. The source is copied into your project.

They need React 19, Tailwind CSS v4 and shadcn. Add the registry to \`components.json\` once:

\`\`\`json
${JSON.stringify({ registries: { "@bipsui": `${SITE_URL}/r/{name}.json` } }, null, 2)}
\`\`\`

Then add a component: \`npx shadcn@latest add @bipsui/swap-widget\`. It lands in \`components/ui\`, with the pieces it builds on.

Amounts are decimal strings or bigints, never floats. Each page has the props, a usage example and the full source; the source is also in \`${SITE_URL}/r/<name>.json\`.

## Docs

- [Installation](${SITE_URL}/docs/installation): setting up shadcn and the registry.
- [Customising](${SITE_URL}/docs/customising): words, languages, colours, motion, forms and updates.
- [Source on GitHub](${GITHUB_URL})

## Crypto

${list("Crypto")}

## Payments

${list("Payments")}

## Utilities

${list("Utilities")}
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } }
  )
}
