import ts from "typescript"
import { expect, it } from "vitest"

import fs from "node:fs"

import { ITEMS } from "@/lib/registry"

/** The text of a className, with what each constant of the file it uses says. */
function words(node: ts.Node | undefined, constants: Map<string, ts.Node>): string {
  if (!node) return ""
  let found = node.getText()
  const visit = (part: ts.Node) => {
    if (ts.isIdentifier(part)) found += ` ${words(constants.get(part.text), constants)}`
    part.forEachChild(visit)
  }
  visit(node)
  return found
}

// Tailwind leaves the arrow on buttons, and people install these in projects that don't change that.
it("shows a hand over everything that takes a click", () => {
  const arrows: string[] = []
  let buttons = 0
  const files = new Set(
    ITEMS.flatMap((item) => (item.files ?? []).map((file) => file.path)).filter((path) => path.endsWith(".tsx"))
  )
  for (const path of files) {
    const source = ts.createSourceFile(path, fs.readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true)
    const constants = new Map<string, ts.Node>()
    for (const statement of source.statements)
      if (ts.isVariableStatement(statement))
        for (const { name, initializer } of statement.declarationList.declarations)
          if (initializer) constants.set(name.getText(), initializer)

    const visit = (node: ts.Node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const attribute = (name: string) =>
          node.attributes.properties.filter(ts.isJsxAttribute).find((one) => one.name.getText() === name)?.initializer
        if (
          /^(motion\.)?(button|select|summary)$/.test(node.tagName.getText()) ||
          attribute("role")?.getText() === '"option"'
        ) {
          buttons++
          if (!/(?<![\w:-])cursor-pointer/.test(words(attribute("className"), constants)))
            arrows.push(`${path}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`)
        }
      }
      node.forEachChild(visit)
    }
    visit(source)
  }
  expect(buttons).toBeGreaterThan(80)
  expect(arrows).toEqual([])
})
