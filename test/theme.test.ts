import { describe, expect, it } from "vitest"

import fs from "node:fs"

import { ITEMS } from "@/lib/registry"

type Colour = [lightness: number, chroma: number, hue: number]

const CSS = fs.readFileSync("app/globals.css", "utf8")
const THEMES = { light: /:root \{([^}]+)\}/.exec(CSS)![1], dark: /\.dark \{([^}]+)\}/.exec(CSS)![1] }

function colour(theme: keyof typeof THEMES, name: string): Colour {
  const match = new RegExp(`--${name}: oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`).exec(THEMES[theme])!
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** Relative luminance, as WCAG defines it, of an OKLCH colour. */
function luminance([l, c, h]: Colour) {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return (
    0.2126 * clamp(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short) +
    0.7152 * clamp(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short) +
    0.0722 * clamp(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short)
  )
}

function contrast(one: Colour, other: Colour) {
  const [dark, light] = [luminance(one), luminance(other)].toSorted((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

describe("the theme", () => {
  it.each(
    (["light", "dark"] as const).flatMap((theme) =>
      ["positive", "negative", "muted-foreground"].flatMap((text) =>
        ["card", "background", "muted"].map((surface) => [theme, text, surface] as const)
      )
    )
  )("in %s, reads %s text on %s", (theme, text, surface) => {
    expect(contrast(colour(theme, text), colour(theme, surface))).toBeGreaterThanOrEqual(4.5)
  })

  it("installs the colours the site shows", () => {
    const theme = ITEMS.find((item) => item.name === "theme") as unknown as {
      cssVars: Record<"light" | "dark", Record<string, string>>
    }
    for (const mode of ["light", "dark"] as const)
      for (const [name, value] of Object.entries(theme.cssVars[mode]))
        expect(THEMES[mode]).toContain(`--${name}: ${value};`)
  })
})
