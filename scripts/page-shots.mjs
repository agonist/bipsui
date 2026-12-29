// Takes the pictures of the example pages that the site's cards show, in every theme, light and dark.
//
//   pnpm build && (cd out && python3 -m http.server 8080)
//   node scripts/page-shots.mjs http://localhost:8080
//
// Uses the Chrome on this computer. Run it again when a page's look or a theme changes.
import { execFile } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"

const base = process.argv[2]
if (!base) throw new Error("Give the address of the built site, such as http://localhost:8080")

const run = promisify(execFile)
const { items } = JSON.parse(fs.readFileSync("registry.json", "utf8"))
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "page-shots-"))
fs.mkdirSync("public/pages", { recursive: true })

async function take({ page, theme, mode }) {
  const name = `${page}-${theme}-${mode}`
  const shot = path.join(folder, `${name}.png`)
  // What the theme picker would have stored.
  const storage = path.join(folder, `${name}.json`)
  const localStorage = Object.entries({ theme: mode, "theme-name": theme }).map(([key, value]) => ({
    name: key,
    value,
  }))
  fs.writeFileSync(storage, JSON.stringify({ cookies: [], origins: [{ origin: new URL(base).origin, localStorage }] }))
  const size = ["--viewport-size", "1280,800"]
  const options = ["--channel", "chrome", "--load-storage", storage, "--wait-for-timeout", "2500", ...size]
  await run("pnpm", ["dlx", "playwright", "screenshot", ...options, `${base}/view/${page}.html`, shot])
  await run("pnpm", ["dlx", "sharp-cli", "-i", shot, "-o", `public/pages/${name}.webp`, "-q", "82"])
}

const pages = items.filter(({ type }) => type === "registry:block").map(({ name }) => name)
const themes = items.filter(({ name }) => name.startsWith("theme-")).map(({ name }) => name.replace("theme-", ""))
const shots = pages.flatMap((page) =>
  themes.flatMap((theme) => ["light", "dark"].map((mode) => ({ page, theme, mode })))
)

// A few at a time: each opens a browser of its own.
async function worker() {
  for (let shot = shots.shift(); shot; shot = shots.shift()) await take(shot)
}
await Promise.all(Array.from({ length: 5 }, worker))
fs.rmSync(folder, { recursive: true })
