// Takes the pictures of the example pages that the site's cards show, in both themes.
//
//   pnpm build && (cd out && python3 -m http.server 8080)
//   node scripts/page-shots.mjs http://localhost:8080
//
// Uses the Chrome on this computer. Run it again when a page's look changes.
import { execFile } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"

const base = process.argv[2]
if (!base) throw new Error("Give the address of the built site, such as http://localhost:8080")

// The one-column pages are taken on a smaller window, so they aren't lost in the middle of it.
const SIZES = { "transfer-page": "960,600", "checkout-page": "1100,688" }

const run = promisify(execFile)
const { items } = JSON.parse(fs.readFileSync("registry.json", "utf8"))
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "page-shots-"))
fs.mkdirSync("public/pages", { recursive: true })

async function take(name, theme) {
  const shot = path.join(folder, `${name}-${theme}.png`)
  const size = ["--viewport-size", SIZES[name] ?? "1280,800"]
  const options = ["--channel", "chrome", "--color-scheme", theme, "--wait-for-timeout", "2500", ...size]
  await run("pnpm", ["dlx", "playwright", "screenshot", ...options, `${base}/view/${name}.html`, shot])
  await run("pnpm", ["dlx", "sharp-cli", "-i", shot, "-o", `public/pages/${name}-${theme}.webp`, "-q", "82"])
}

for (const { name, type } of items) {
  if (type === "registry:block") await Promise.all([take(name, "light"), take(name, "dark")])
}
fs.rmSync(folder, { recursive: true })
