import ts from "typescript"

import fs from "node:fs"
import path from "node:path"

export interface SourceField {
  name: string
  required: boolean
}

export interface SourceInterface {
  fields: SourceField[]
  /** What it builds on, as written: `Omit<React.ComponentProps<"div">, "children">`. */
  extends?: string
}

/** What a registry file exports, read from its source: the interfaces with their fields, and the functions. */
export function readExports(file: string) {
  const text = fs.readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), file), "utf8")
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const interfaces = new Map<string, SourceInterface>()
  const functions: string[] = []
  for (const node of source.statements) {
    const exported =
      ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    if (!exported) continue
    if (ts.isFunctionDeclaration(node) && node.name) functions.push(node.name.text)
    if (ts.isInterfaceDeclaration(node)) {
      interfaces.set(node.name.text, {
        extends: node.heritageClauses
          ?.map((clause) => clause.types.map((type) => type.getText()).join(", "))
          .join(", "),
        fields: node.members.flatMap((member) =>
          ts.isPropertySignature(member) && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
            ? [{ name: member.name.text, required: member.questionToken === undefined }]
            : []
        ),
      })
    }
  }
  return { interfaces, functions }
}

/** The interface a table in the docs describes: "SwapWidget" is SwapWidgetProps, "SwapQuote" is itself. */
export function findInterface(file: string, title: string) {
  const { interfaces } = readExports(file)
  return interfaces.get(`${title}Props`) ?? interfaces.get(title)
}
