import { ITEMS } from "./registry"

/** One of the looks a reader can give the site, and install. */
export interface Theme {
  /** What `data-theme` says, and `@bipsui/theme-…` installs. */
  name: string
  title: string
  description: string
}

interface ThemeItem {
  cssVars: Record<"light" | "dark", Record<string, string>>
}

const THEME_ITEMS = ITEMS.filter((item) => item.name.startsWith("theme-"))

export const THEMES: Theme[] = THEME_ITEMS.map((item) => ({
  name: item.name.replace("theme-", ""),
  title: item.title!,
  description: item.description!,
}))

/** Every theme's values in both modes, with the three that all of them share unless they set their own. */
export const THEME_VALUES = Object.fromEntries(
  THEME_ITEMS.map((item) => {
    const shared = (ITEMS.find(({ name }) => name === "theme") as unknown as ThemeItem).cssVars
    const own = (item as unknown as ThemeItem).cssVars
    const values = { light: { ...shared.light, ...own.light }, dark: { ...shared.dark, ...own.dark } }
    return [item.name.replace("theme-", ""), values]
  })
)
