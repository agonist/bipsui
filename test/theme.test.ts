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

/** The two mixed in OKLab, as `color-mix(in oklab, one share%, other)` does. */
function mix(one: string, other: string, share: number) {
  const [first, second] = [one, other].map((colour) => {
    const [l, c, h] = colour.match(/[\d.]+/g)!.map(Number)
    return [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
  })
  const [l, a, b] = first.map((value, index) => value * share + second[index] * (1 - share))
  const angle = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  return `oklch(${l.toFixed(4)} ${Math.hypot(a, b).toFixed(4)} ${angle.toFixed(2)})`
}

function hue(colour: string) {
  return Number(colour.match(/[\d.]+/g)![2])
}

const MODES = ["light", "dark"] as const
const LOOKS = THEMES.flatMap(({ name }) => MODES.map((mode) => [name, mode] as const))

const SURFACES = ["background", "card", "popover", "muted"]
const TEXTS = ["foreground", "muted-foreground", "positive", "negative"]
/** Words that only ever sit on the one colour made for them. */
const PAIRS = ["primary", "secondary", "accent"].map((surface) => [`${surface}-foreground`, surface])

/** The shares of warning the components mix into the text's colour. */
const CAUTIONS = [
  ...new Set(
    ITEMS.flatMap((item) => item.files ?? [])
      .flatMap(({ path }) => fs.readFileSync(path, "utf8").match(/(?<=var\(--color-warning\)_)\d+(?=%)/g) ?? [])
      .map(Number)
  ),
]

describe.each(LOOKS)("the %s theme, %s", (name, mode) => {
  const values = THEME_VALUES[name][mode]

  it.each([...TEXTS.flatMap((text) => SURFACES.map((surface) => [text, surface])), ...PAIRS])(
    "reads %s on %s",
    (text, surface) => {
      expect(contrast(values[text], values[surface])).toBeGreaterThanOrEqual(4.5)
    }
  )

  it.each(CAUTIONS)("reads words of caution, %d parts warning in 100, without turning them red", (share) => {
    const caution = mix(values.warning, values.foreground, share / 100)
    for (const surface of SURFACES) expect(contrast(caution, values[surface])).toBeGreaterThanOrEqual(4.5)
    expect(Math.abs(hue(caution) - hue(values.warning))).toBeLessThan(Math.abs(hue(caution) - hue(values.negative)))
  })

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
