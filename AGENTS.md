<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# BipsUI

BipsUI is a shadcn registry of fintech UI components (crypto: swaps, wallets, fees,
transactions; payments: cards, bank transfers, statements, one-time codes) plus
the Next.js site that documents and serves it. A hobby project, public and MIT
licensed. Read `README.md` for the layout, the steps to add a component and how
the site deploys.

## Rules for registry code (`registry/bips/`)

- Code here is copied into other people's projects, and not only Next.js
  ones: Vite, React Router and TanStack Start apps too. Keep it free of
  anything specific to this site: no `next/*` imports, no site components, no
  aliases other than `@/lib/utils` and `@/registry/bips/...` (the shadcn CLI
  rewrites those two on install). `pnpm lint` enforces the imports.
- Keep `"use client"` at the top of interactive components. It marks them as
  client components under React Server Components (Next.js App Router) and
  does nothing in other apps.
- Never put a token amount or money through a float. Amounts are decimal
  strings or bigints; use `registry/bips/lib/crypto-format.ts` for tokens and
  `registry/bips/lib/payment-format.ts` for money, cards and IBANs, and add a
  test there for any new formatting rule.
- Colour comes from shadcn tokens (`bg-card`, `text-muted-foreground`…) plus
  `positive`, `negative` and `warning` from the `theme` item. No raw colours
  except token brand colours passed in as data, and a QR code's plate, which
  stays dark on white in both themes so scanners can read it.
- Corners come from `--radius` through `rounded-sm` to `rounded-4xl`, never a size typed by
  hand, so a theme with square corners is square everywhere. A pill (button, chip, bar) is
  `rounded-4xl`; `rounded-full` is for what is round itself: a logo, a dot, a radio.
- Text sizes are in rem (`text-[0.8125rem]`, never `text-[13px]`), so they follow
  the reader's own text size. Icons and logos beside text stay in pixels, which
  leaves the room to the words, and rows wrap rather than cut a number.
- Components must also work right to left: logical classes (`ps-`, `me-`,
  `start-`, `text-end`), and `<bdi>` around anything with a sign or a "<", such
  as an amount, a change or a shortened hash. Card numbers, sliders and bars stay
  left to right with `dir="ltr"`, and use `left-` inside.
- Popovers place themselves with `placePopover` from `motion-presets`, so they
  open where there is room and grow from the button that opened them.
- Motion's layout animations (`layout`, `layoutId`, and so `RollingNumber`) only undo a parent's `x` and `y` in pixels
  or percent. Under a parent that Motion moves in rem, digits fly in from somewhere else: move it with `animate()`.
- A field that formats what is typed (card, IBAN, money, address) sends its clean
  value from a hidden input under `name`, and clears with its form through
  `useFormReset`.
- An amount in large type shrinks with its length instead of wrapping or being cut:
  `min(2.25rem, ${(165 / text.length).toFixed(1)}cqi)` inside a `@container`.
- `positive` and `negative` read at 4.5:1 or more on card, background and muted, in both
  themes; `test/theme.test.ts` checks. On their own tint they don't: mix the text
  towards `var(--foreground)`, as Segmented Control does.
- Focus never falls to the page's body. When a view replaces another, `flushSync` the
  change and focus the new view's title (`tabIndex={-1}`) or the button that opened
  it. A button that turns itself off uses `aria-disabled` and a guard, as `disabled`
  drops the focus.
- What was asked for can arrive after the person has cancelled or moved on: check
  before acting on it.
- While something is being sent, whatever it depends on holds still (`inert`, or
  `aria-disabled` with a guard), so what arrives is what was on the screen. A pointer
  block alone isn't enough: Enter still reaches a button that kept its focus.
- A late answer moves the focus only if it is still where it was asked from. It never
  takes it from a field someone went on typing in.
- Nothing moves under a finger by itself: new rows from a feed go after the ones
  already there, and text that comes later has its room kept.
- Nothing on a screen grows, unfolds or pushes the rest away because of a press. A task
  or more detail opens in a `FlowDialog`, whose steps share one `min-h-[…rem]` with
  the button at the bottom (`mt-auto`). A line that comes and goes keeps its room.
- A component's root is `relative`: its `sr-only` text is placed absolutely, and would
  otherwise add blank room under a scroll area around it.
- A page (`registry/bips/pages/`) is one file that runs with no props. On a wide screen it
  fills the window and lists scroll inside their cards. Sample data and the fake
  requests come last, under a comment that says what to swap. Dates are made
  in the browser, with `loading` until then, as the site is rendered ahead of time.
- Motion: animate transform and opacity, use springs for things people can
  interrupt, skip animation for keyboard-triggered changes, and honour reduced
  motion with `usePrefersReducedMotion()` from `motion-presets` (Motion's own
  `useReducedMotion()` breaks hydration when reduced motion is on).
- Where a change arrives without its event, `fromKeyboard()` says whether to skip the
  motion.
- `pnpm typecheck` also checks registry code with `tsconfig.registry.json`:
  ES2017 target, ES2022 lib, no Node types, the floor of the app templates it
  installs into. Write `BigInt(0)`, not `0n`, and declare any newer `Intl` or
  DOM option yourself rather than raising the lib.

## Rules for the site (`app/`, `components/site/`)

- The site is a static export (`output: "export"`) served by Cloudflare as plain
  files. Every page must render at build time: no cookies, headers, redirects,
  proxy, Server Actions, Cache Components or request-reading route handlers. A
  dynamic route needs `generateStaticParams` and `dynamicParams = false`.
- A theme is a `theme-…` item in `registry.json`, with its font as a `font-…` item loaded under
  the same name in `app/layout.tsx`. `app/themes.mjs` gives the site those values, so they are
  written nowhere else. Look at a changed component in every theme: Terminal's letters are wide.
- URLs come from `lib/site.ts` (`SITE_URL`, `GITHUB_URL`), never typed out.
- Pages that exist only for development end in `.dev.tsx`; `next.config.ts` makes
  them pages under `next dev` only.
- `app/(site)/` has the header and footer. `app/view/<page>` is a page alone, for the
  frame on `/pages/<page>` and the Full page link.
- A new component also gets a `Tile` in the homepage gallery (`app/(site)/page.tsx`);
  the swap widget is the exception, as the showcase above the gallery opens on it.
  The gallery is two columns of rows, and a tile stretches to its row, so pair it
  with a demo of about the same height, or stack two short tiles beside a tall
  one. Live demos sit on the dotted `preview-canvas` (`app/globals.css`).
- Demos open in a state worth looking at: an amount already typed, a quote already
  priced. Token and network logos and currency flags for demos live in `public/logos`;
  a token with no logo there shows the fallback disc, which the Token Icon demo keeps
  on purpose.
- The props tables in `content/docs.ts` are written by hand. `content/docs.test.ts`
  compares them with the types in the code, so a prop added, removed or renamed
  fails `pnpm test` until its row is. Nothing checks a type, default or
  description: update those by hand. It also checks that each registry item lists
  exactly the items and packages its files import.
- A docs page's Examples section shows states and options its main demo doesn't
  (loading, empty, errors, a prop the demo leaves alone). Each example is its own
  file in `demos/examples`, listed in `demos/examples/index.ts`, because its Code
  tab shows that file. Demo controls (replay, simulate a failure) use
  `DemoControls` and `DemoButton` from `demos/demo-controls.tsx`, and a demo that
  ticks on a timer waits until it is on screen (`demos/use-in-view.ts`).

## Before calling work done

When an example page's look changes, take its pictures again (`scripts/page-shots.mjs`).

Run `pnpm test`, `pnpm lint` (oxlint), `pnpm format:check` (oxfmt; `pnpm format`
fixes it), `pnpm typecheck` and `pnpm build`. When a component changes, look at
it on `/dev/worst-case` (dev server only) with the "Worst case" data at the
320px width: long symbols, whale balances, rollup gas, broken logos. Look once
more with the browser's text size at 200%, and with `dir="rtl"` on the page. Add
any new realistic worst case to `demos/worst-case.ts`.

When a registry item changes, also install it into a fresh shadcn app from the local
registry (`registries: { "@bipsui": "http://localhost:<port>/r/{name}.json" }`
in that app's `components.json`) and build that app: this is the only check
that the files work once copied. Use a non-Next app for it
(`shadcn init -t vite`, or `-t react-router` / `-t start` for server
rendering): the docs site already covers Next.js.
