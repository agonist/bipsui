export const SITE_NAME = "BipsUI"

export const GITHUB_URL = "https://github.com/agonist/bipsui"

const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL

// A deploy built without the URL would tell people to install from localhost, so CI builds
// (Cloudflare's included) stop here instead. Local builds fall back to the dev server.
if (!configuredUrl && (process.env.CI || process.env.WORKERS_CI || process.env.CF_PAGES)) {
  throw new Error(
    "Set NEXT_PUBLIC_SITE_URL to the site's public URL, such as https://bipsui.dev. The install snippets, sitemap and social cards use it."
  )
}

/** Where the site and its registry are served, without a trailing slash. */
export const SITE_URL = (configuredUrl ?? "http://localhost:3000").replace(/\/$/, "")
