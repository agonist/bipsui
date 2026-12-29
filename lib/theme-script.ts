import { toHex } from "./colour"
import { THEME_VALUES } from "./themes"

/** The page background of each theme, light then dark, for the browser bar on phones. */
export const THEME_COLORS = Object.fromEntries(
  Object.entries(THEME_VALUES).map(([name, { light, dark }]) => [
    name,
    [toHex(light.background), toHex(dark.background)],
  ])
)

/**
 * Runs before paint so the page never flashes the wrong theme. `paintTheme` stays on the window, so
 * a theme picked later (theme.ts) is put on the page by the same lines.
 */
export const THEME_SCRIPT = `(function(){var c=${JSON.stringify(THEME_COLORS)};window.paintTheme=function(n,d){if(!c[n])n="default";var r=document.documentElement;r.dataset.theme=n;r.classList.toggle("dark",d);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",c[n][d?1:0])};var n,t;try{n=localStorage.getItem("theme-name");t=localStorage.getItem("theme")}catch(e){}paintTheme(n,t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)})()`
