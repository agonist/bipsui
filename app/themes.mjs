import plugin from "tailwindcss/plugin"

import fs from "node:fs"

// Tailwind loads this from globals.css. The themes are written once, in registry.json, so the site
// shows the values the CLI installs. Restart `pnpm dev` after a change there.
const { items } = JSON.parse(fs.readFileSync(new URL("../registry.json", import.meta.url), "utf8"))
const shared = items.find((item) => item.name === "theme")

const declarations = (values) => Object.fromEntries(Object.entries(values).map(([name, value]) => [`--${name}`, value]))

export default plugin(({ addBase }) => {
  addBase({ "[data-picture]": { display: "none" } })
  for (const theme of items.filter((item) => item.name.startsWith("theme-"))) {
    const name = theme.name.replace("theme-", "")
    const font = theme.registryDependencies.map((dependency) => dependency.replace("@bipsui/", "")).find(isFont)
    // On any element, not only the page: a swatch in the theme picker wears its own theme.
    const here = `[data-theme="${name}"]`
    const first = name === "default"
    addBase({
      [first ? `:root, ${here}` : here]: {
        ...declarations({ ...shared.cssVars.light, ...theme.cssVars.light }),
        "--site-font": `var(--${font})`,
      },
      [first ? `.dark, .dark ${here}` : `.dark${here}, .dark ${here}`]: declarations({
        ...shared.cssVars.dark,
        ...theme.cssVars.dark,
      }),
      // An example page has a picture in every theme (page-card.tsx). Only this one shows, and as a lazy
      // image that isn't displayed is never fetched, only this one is loaded.
      [`:root[data-theme="${name}"]:not(.dark) [data-picture="${name}-light"]`]: { display: "block" },
      [`:root[data-theme="${name}"].dark [data-picture="${name}-dark"]`]: { display: "block" },
    })
  }
})

function isFont(name) {
  return name.startsWith("font-")
}
