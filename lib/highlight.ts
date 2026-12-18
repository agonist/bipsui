import { codeToHtml } from "shiki"

// The same snippet appears on more than one page (a demo, its source tab), and the site is
// built once into static files, so each highlighted snippet is kept for the whole build.
const cache = new Map<string, Promise<string>>()

export function highlight(code: string, lang: "tsx" | "ts" | "bash" | "json" = "tsx") {
  const key = `${lang}\u0000${code}`
  let html = cache.get(key)
  if (!html) {
    html = codeToHtml(code, {
      lang,
      themes: { light: "github-light", dark: "github-dark-default" },
      defaultColor: false,
    })
    cache.set(key, html)
  }
  return html
}
