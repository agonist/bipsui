import fs from "node:fs"
import path from "node:path"

import registry from "@/registry.json"

export interface RegistryItem {
  name: string
  type: string
  title?: string
  description?: string
  dependencies?: string[]
  registryDependencies?: string[]
  files?: { path: string; type: string }[]
}

export const ITEMS = registry.items as RegistryItem[]

export function getItem(name: string) {
  return ITEMS.find((item) => item.name === name)
}

/** Reads a file from the repository and rewrites registry imports to where installers get them. */
export function readSource(file: string) {
  const source = fs.readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), file), "utf8")
  return toInstalledImports(source)
}

export function toInstalledImports(source: string) {
  return source
    .replaceAll("@/registry/bips/ui/", "@/components/ui/")
    .replaceAll("@/registry/bips/lib/", "@/lib/")
    .replaceAll("@/registry/bips/pages/", "@/components/")
}

/** Where a registry file lands in the installer's project. */
export function installedPath(file: { path: string; type: string }) {
  const name = path.basename(file.path)
  if (file.type === "registry:lib") return `lib/${name}`
  return file.type === "registry:component" ? `components/${name}` : `components/ui/${name}`
}
