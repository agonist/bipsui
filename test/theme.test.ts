import { describe, expect, it } from "vitest"

import fs from "node:fs"

import { linearRgb, toHex } from "@/lib/colour"
import { ITEMS } from "@/lib/registry"
import { THEME_VALUES, THEMES } from "@/lib/themes"

/** Relative luminance, as WCAG defines it. */
function luminance(colour: string) {
  const [red, green, blue] = linearRgb(colour)
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(one: string, other: string) {
  const [dark, light] = [luminance(one), luminance(other)].toSorted((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

const MODES = ["light", "dark"] as const
const LOOKS = THEMES.flatMap(({ name }) => MODES.map((mode) => [name, mode] as const))

const SURFACES = ["background", "card", "popover", "muted"]
const TEXTS = ["foreground", "muted-foreground", "positive", "negative"]
/** Words that only ever sit on the one colour made for them. */
const PAIRS = ["primary", "secondary", "accent"].map((surface) => [`${surface}-foreground`, surface])

describe.each(LOOKS)("the %s theme, %s", (name, mode) => {
  const values = THEME_VALUES[name][mode]

  it.each([...TEXTS.flatMap((text) => SURFACES.map((surface) => [text, surface])), ...PAIRS])(
    "reads %s on %s",
    (text, surface) => {
      expect(contrast(values[text], values[surface])).toBeGreaterThanOrEqual(4.5)
    }
  )

  it("shows where the focus is", () => {
    expect(contrast(values.ring, values.background)).toBeGreaterThanOrEqual(3)
  })

  it("sets every colour, so nothing is left over from the theme before it", () => {
    expect(Object.keys(values).toSorted()).toEqual(Object.keys(THEME_VALUES.default[mode]).toSorted())
  })
})

describe("the themes", () => {
  it("come with a font the site has loaded under the same name", () => {
    const layout = fs.readFileSync("app/layout.tsx", "utf8")
    for (const { name } of THEMES) {
      const { registryDependencies } = ITEMS.find((item) => item.name === `theme-${name}`)!
      const [font, ...others] = registryDependencies!.map((item) => item.replace("@bipsui/", "")).filter(isFont)
      expect(others).toEqual([])
      expect(ITEMS.find((item) => item.name === font)?.type).toBe("registry:font")
      expect(layout).toContain(`variable: "--${font}"`)
    }
  })

  it("are written in colours a phone's browser bar can take", () => {
    expect(toHex("oklch(0.985 0 0)")).toBe("#fafafa")
    expect(toHex("oklch(0.145 0 0)")).toBe("#0a0a0a")
  })
})

function isFont(name: string) {
  return name.startsWith("font-")
}
