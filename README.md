# BipsUI

Copy-paste React components for fintech interfaces: swaps, wallets and network fees on
the crypto side; cards, currency conversion, bank transfers, statements and one-time codes on the payments
side. Built with Tailwind CSS v4 and Motion, distributed as a
[shadcn registry](https://ui.shadcn.com/docs/registry), so the source lands in your
project and is yours to change.

Docs and live demos: [bipsui.ifnotempty.workers.dev](https://bipsui.ifnotempty.workers.dev).

Two ideas run through every component:

- **Exact amounts.** Token amounts and money travel as decimal strings or bigints, never
  floats. Extra digits are cut, never rounded up, dust reads `<0.000001` instead of `0`,
  and a day's spending adds up to the cent.
- **Motion with a reason.** Digits roll, tokens travel, checks draw themselves.
  Springs can be interrupted, keyboard actions skip the animation, and reduced motion
  is respected.

## Components

| Item                    | What it is                                                               |
| ----------------------- | ------------------------------------------------------------------------ |
| `swap-widget`           | Token swap card; amounts travel with their tokens when you flip          |
| `rolling-number`        | Number whose digits roll into place, with an optional rise/fall flash    |
| `token-select`          | Searchable token picker with balances and keyboard support               |
| `token-balances`        | A wallet's tokens by value, with the total and its 24h change            |
| `allocation-bar`        | A portfolio's split as one bar and a legend that adds up to exactly 100% |
| `network-select`        | Chain switcher with a wrong-network state; waits on the wallet           |
| `gas-selector`          | Network fee picker with live, rolling fees                               |
| `tx-status`             | Pending → confirmed or failed, with a confirmation ring                  |
| `wallet-address`        | Address pill with generated avatar and copy                              |
| `address-input`         | Recipient field: checks the checksum, resolves ENS, warns of lookalikes  |
| `receive-card`          | Receive screen: a QR code, the full address grouped, the network to use  |
| `slippage-settings`     | Auto, presets or custom slippage, with warnings when risky               |
| `amount-input`          | Amount field for one token; exact paste, USD value, Max that keeps gas   |
| `approve-button`        | Approve, then act: a step track, and wallet and chain states             |
| `mini-chart`            | Small price line for watchlists; slides when a live feed moves along     |
| `health-factor`         | How close a loan is to liquidation, with a now → after preview           |
| `leverage-slider`       | Leverage by drag, mark, − and + or typing; warns near liquidation        |
| `order-book`            | Live bids and asks with depth, spread and exact price grouping           |
| `vesting-schedule`      | A token grant: claimable now, cliff and end on a timeline, next unlock   |
| `token-icon`            | Token logo or coloured fallback disc                                     |
| `card-input`            | Card number, expiry and code in one field, grouped as printed            |
| `payment-card`          | A card face: details reveal and copy, freeze, a tilt that catches light  |
| `payment-method-select` | Saved cards, banks and wallets to pick from; expired ones say so         |
| `transaction-list`      | A statement grouped by day, with exact day totals and live arrivals      |
| `spending-limit`        | A card limit or budget: left, spent and pending, and when it resets      |
| `iban-input`            | IBAN field: groups in fours, names the country, checks the digits        |
| `code-input`            | One-time code cells: fill from a text message, shake when wrong          |
| `money-input`           | Amount in any currency, typed and pasted in the person's own format      |
| `currency-select`       | Currency picker with flags, balances and search by name or country       |
| `currency-converter`    | Send one currency, get another: the fee, the rate and its countdown      |
| `card-brand-icon`       | Card network logos, as a tile or a bare mark                             |
| `crypto-format`         | The token formatting library the crypto components share                 |
| `payment-format`        | Money, card numbers, expiry dates, IBANs and caret-safe regrouping       |
| `motion-presets`        | The easing curves, durations and springs every component shares          |
| `use-form-reset`        | Puts a formatted field back when the form around it is reset             |
| `theme`                 | The `positive`, `negative` and `warning` colour tokens                   |

## Using it in a project

You need React 19, Tailwind CSS v4 and shadcn (`shadcn init`). Next.js, Vite, React
Router and TanStack Start are tested.

Add the registry to your `components.json` once:

```json
{
  "registries": {
    "@bipsui": "https://bipsui.ifnotempty.workers.dev/r/{name}.json"
  }
}
```

Then add components; each brings the BipsUI pieces it builds on and the colour tokens:

```bash
pnpm dlx shadcn@latest add @bipsui/swap-widget
```

## Developing

```bash
pnpm install
pnpm dev          # builds the registry into public/r, then starts the docs site
pnpm test         # vitest: components, formatting, and docs that match the code
pnpm lint         # oxlint
pnpm format       # oxfmt; format:check only reports
pnpm typecheck    # the site, plus registry code against an ES2022 browser setup
pnpm build        # registry + static export of the site into out/
```

`/dev/worst-case` (dev server only) renders every component with realistic
worst-case data, such as an 18-character token symbol, a whale balance, rollup gas
and a broken logo, at phone and desktop widths. The data lives in `demos/worst-case.ts`.
It is a page only under `next dev` (`page.dev.tsx`), so it never ships.

### Layout

```
registry/bips/ui/     components, installed to components/ui/
registry/bips/lib/    shared code, installed to lib/
registry.json         the registry manifest: files, dependencies, theme tokens
demos/                live examples for the docs, one per item
content/docs.ts       usage snippets, notes and API tables
app/                  the docs site
```

### Adding a component

1. Write `registry/bips/ui/<name>.tsx`. Import other BipsUI pieces from
   `@/registry/bips/...` and `cn` from `@/lib/utils`; the CLI rewrites these paths
   on install.
2. Add an item to `registry.json` with its npm `dependencies` and `@bipsui/...`
   `registryDependencies`.
3. Add `demos/<name>-demo.tsx` and register it in `demos/index.ts`.
4. Add its docs entry to `content/docs.ts`. `content/docs.test.ts` fails when the
   prop tables, the registry's dependencies or the demos don't match the code.

## Deploying

The site is a static export: `pnpm build` writes every page, social card and
registry file to `out/`, and any static host can serve it. It runs on Cloudflare
Workers as static assets (`wrangler.jsonc`, with `public/_headers` for caching and
CORS on `/r/*`):

1. In Cloudflare, create a Worker from this repository (Workers Builds), with build
   command `pnpm build`. The deploy command `npx wrangler deploy` picks up
   `wrangler.jsonc`.
2. Set `NEXT_PUBLIC_SITE_URL` in the build's environment, such as
   `https://bipsui.dev`. The install snippets, sitemap and social cards use it, and
   CI builds stop with an error when it is missing.

Or deploy from your machine: `NEXT_PUBLIC_SITE_URL=https://… pnpm build && npx wrangler deploy`.

## Licence

[MIT](LICENSE)
