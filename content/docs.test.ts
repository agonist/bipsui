import { describe, expect, it } from "vitest"

import fs from "node:fs"

import { DOCS } from "@/content/docs"
import { PAGE_DOCS } from "@/content/pages"
import { DEMOS } from "@/demos"
import { PAGE_DEMOS } from "@/demos/pages"
import { getItem, ITEMS, type RegistryItem } from "@/lib/registry"
import { readExports } from "@/lib/source-types"
import { THEMES } from "@/lib/themes"

const COMPONENTS = DOCS.filter((doc) => doc.group !== "Utilities")
const LIBRARIES = DOCS.filter((doc) => doc.group === "Utilities")

/** Small pieces the fields are built from: exported, but not worth a line in the docs. */
const INTERNAL = new Set([
  "cardBrandInfo",
  "cardDigits",
  "cardNumberMaxLength",
  "formatExpiry",
  "isExpiryPrefix",
  "isIbanPrefix",
  "luhnCheck",
  "normalizeIban",
])

type Doc = (typeof DOCS)[number]

/** Where a component's prop tables and its source disagree, one line each. */
function drift(doc: Doc) {
  const { interfaces } = readExports(`registry/bips/ui/${doc.slug}.tsx`)
  return doc.api.flatMap((table) => {
    const type = interfaces.get(`${table.title}Props`) ?? interfaces.get(table.title)
    // A function's table, such as getVesting(terms, now).
    if (!type) return table.title.includes("(") ? [] : [`${table.title} isn't exported`]
    const documented = table.props.map((prop) => prop.name)
    const fields = type.fields.map((field) => field.name)
    return [
      ...fields.filter((name) => !documented.includes(name)).map((name) => `${table.title}.${name} isn't documented`),
      // What a type extends can be documented too: a native prop worth a line, or another type's fields.
      ...documented
        .filter((name) => !type.extends && !fields.includes(name))
        .map((name) => `${table.title}.${name} is gone from the code`),
    ]
  })
}

const OWNERS = new Map(
  ITEMS.flatMap((item) => (item.files ?? []).map((file) => [file.path.replace(/\.tsx?$/, ""), item.name] as const))
)

/** What an item's files import: other BipsUI items, and npm packages. */
function imports(item: RegistryItem) {
  const pieces = new Set<string>()
  const packages = new Set<string>()
  for (const file of item.files ?? []) {
    const source = fs.readFileSync(file.path, "utf8")
    for (const [, from] of source.matchAll(/^(?:import|export|\}) .*?from "([^"]+)"$/gm)) {
      if (from.startsWith("@/registry/")) {
        const owner = OWNERS.get(from.replace("@/", ""))
        if (owner !== item.name) pieces.add(`@bipsui/${owner ?? `(${from} isn't in the registry)`}`)
      } else if (!/^(@\/lib\/utils|react|react-dom)$/.test(from)) {
        packages.add(from.split("/")[0])
      }
    }
  }
  return { pieces: [...pieces].toSorted(), packages: [...packages].toSorted() }
}

function usesThemeColours(item: RegistryItem) {
  return (item.files ?? []).some(
    (file) =>
      file.path.endsWith(".tsx") &&
      /(?:-|--color-)(?:positive|negative|warning)\b/.test(fs.readFileSync(file.path, "utf8"))
  )
}

describe("the docs", () => {
  it("have a page for every component", () => {
    const components = ITEMS.filter((item) => item.type === "registry:ui").map((item) => item.name)
    expect(components.toSorted()).toEqual(COMPONENTS.map((doc) => doc.slug).toSorted())
  })

  it("have a demo and a description on every page", () => {
    expect(DOCS.filter((doc) => !DEMOS[doc.slug] || !getItem(doc.slug)?.description)).toEqual([])
  })

  it.each(COMPONENTS.map((doc) => [doc.slug, doc] as const))("list the props %s really has", (_, doc) => {
    expect(drift(doc)).toEqual([])
  })

  it.each(LIBRARIES.map((doc) => [doc.slug, doc] as const))("list the functions %s really has", (slug, doc) => {
    const documented = doc.api[0].props.map((prop) => prop.name.replace(/\(.*/, ""))
    const { functions } = readExports(`registry/bips/lib/${slug}.ts`)
    expect(documented.toSorted()).toEqual(functions.filter((name) => !INTERNAL.has(name)).toSorted())
  })
})

describe("the example pages", () => {
  const slugs = PAGE_DOCS.map((page) => page.slug)

  it("are the registry's blocks, each with a demo and a description", () => {
    const blocks = ITEMS.filter((item) => item.type === "registry:block")
    expect(blocks.map((item) => item.name).toSorted()).toEqual(slugs.toSorted())
    expect(Object.keys(PAGE_DEMOS).toSorted()).toEqual(slugs.toSorted())
    expect(blocks.filter((item) => !item.description)).toEqual([])
  })

  it("have a picture in every theme, light and dark", () => {
    const looks = THEMES.flatMap(({ name }) => [`${name}-dark`, `${name}-light`])
    const pictures = slugs.flatMap((slug) => looks.map((look) => `${slug}-${look}.webp`))
    expect(fs.readdirSync("public/pages").toSorted()).toEqual(pictures.toSorted())
  })
})

describe("the registry", () => {
  const withFiles = ITEMS.filter((item) => item.files)
  it.each(withFiles.map((item) => [item.name, item] as const))("installs exactly what %s imports", (_, item) => {
    const listed = (item.registryDependencies ?? []).filter((dependency) => dependency !== "@bipsui/theme")
    expect({ pieces: listed.toSorted(), packages: (item.dependencies ?? []).toSorted() }).toEqual(imports(item))
  })

  it("brings the theme with every component that uses its colours", () => {
    const without = withFiles.filter((item) => !item.registryDependencies?.includes("@bipsui/theme"))
    expect(without.filter(usesThemeColours)).toEqual([])
  })
})
