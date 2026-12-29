export interface PropDoc {
  name: string
  type: string
  default?: string
  description: string
}

export interface ComponentDoc {
  /** Registry item name, also the URL slug. */
  slug: string
  /** Sidebar group. */
  group: "Crypto" | "Payments" | "Assistant" | "Utilities"
  usage: string
  api: { title: string; props: PropDoc[] }[]
  /** Notes shown under the usage example. */
  notes?: string[]
}

export const DOCS: ComponentDoc[] = [
  {
    slug: "swap-widget",
    group: "Crypto",
    usage: `import { SwapWidget } from "@/components/ui/swap-widget"

export function Swap() {
  return (
    <SwapWidget
      tokens={tokens}
      defaultFrom="ETH"
      getQuote={async ({ from, to, amountIn }) => {
        const quote = await fetchQuote(from, to, amountIn)
        return { amountOut: quote.amountOut, priceImpact: quote.impact, networkFeeUsd: quote.gasUsd }
      }}
      onSwap={async ({ from, to, amountIn, quote }) => {
        await sendSwap(from, to, amountIn, quote)
      }}
    />
  )
}`,
    notes: [
      "Without getQuote, the widget estimates from each token's usdPrice. That is for demos: pass your own quote source in a real app.",
      "The price is asked for again every 15 seconds while the page is in view, and once more on the way back to it. Set refreshInterval to change that.",
      "The corner and the button are yours to replace: pass settings to open your own slippage settings, and action for Connect wallet or an ApproveButton. onChange tells you what they need to know.",
      "Picking the token that is already on the other side flips the pair, as people expect.",
      "Amounts are never cut off: the type shrinks to fit, so 72 million SHIB still reads in full on a phone.",
    ],
    api: [
      {
        title: "SwapWidget",
        props: [
          {
            name: "tokens",
            type: "TokenOption[]",
            description: "Tokens the person can swap between, with optional balance, usdPrice and reserve.",
          },
          {
            name: "defaultFrom",
            type: "string",
            default: "first token",
            description: "Address or symbol of the token to pay with at first.",
          },
          {
            name: "defaultTo",
            type: "string",
            default: "second token",
            description: "Address or symbol of the token to receive at first.",
          },
          {
            name: "defaultAmount",
            type: "string",
            description: "Amount to pay at first, as a decimal string. It is priced as soon as the widget mounts.",
          },
          {
            name: "getQuote",
            type: "(request) => SwapQuote | Promise<SwapQuote>",
            default: "usdPrice estimate",
            description: "Prices a swap, 250 ms after typing stops.",
          },
          {
            name: "onSwap",
            type: "(request & { quote }) => void | Promise<void>",
            description: "Runs the swap. The button shows progress until it settles.",
          },
          {
            name: "slippage",
            type: "number",
            default: "0.5",
            description: "Maximum slippage in percent, used for Minimum received.",
          },
          {
            name: "refreshInterval",
            type: "number",
            default: "15000; 0 never does",
            description: "Asks for the price again this often, in milliseconds, while the page is visible.",
          },
          {
            name: "onChange",
            type: "(state: SwapState) => void",
            description: "Called after the first render and when the pair, the amount or the price changes.",
          },
          {
            name: "title",
            type: "ReactNode",
            default: '"Swap"',
            description: "Text at the top. Null leaves the row out where something else says it, such as a dialog.",
          },
          {
            name: "settings",
            type: "ReactNode",
            description:
              "Replaces the slippage shown in the corner, for example with a button that opens SlippageSettings.",
          },
          {
            name: "action",
            type: "ReactNode",
            description: 'Replaces the Swap button, for example with "Connect wallet" or an ApproveButton.',
          },
        ],
      },
      {
        title: "SwapQuote",
        props: [
          { name: "amountOut", type: "string", description: "Amount received, as a decimal string." },
          {
            name: "priceImpact",
            type: "number",
            description:
              "Price impact in percent. From 1% it shows beside the amount received, amber, then red from 3%.",
          },
          { name: "networkFeeUsd", type: "number", description: "Network fee in USD." },
        ],
      },
      {
        title: "SwapState",
        props: [
          { name: "from", type: "TokenOption | null", description: "The token to pay with." },
          { name: "to", type: "TokenOption | null", description: "The token to receive." },
          {
            name: "amountIn",
            type: "string",
            description: "Amount to pay, as a decimal string. Empty while nothing is typed.",
          },
          {
            name: "quote",
            type: "SwapQuote | null",
            description: "The price for exactly this pair and amount. Null while there is none to swap at.",
          },
        ],
      },
    ],
  },
  {
    slug: "rolling-number",
    group: "Crypto",
    usage: `import { RollingNumber } from "@/components/ui/rolling-number"
import { formatFiat } from "@/lib/crypto-format"

<RollingNumber value={price} format={(value) => formatFiat(Number(value))} flash />`,
    notes: [
      "Digits are keyed by their distance from the decimal mark, so 9.99 → 10.00 rolls the fraction and slides a new digit in on the left.",
      "Screen readers get the full formatted value once, not each digit.",
      "With reduced motion, digits crossfade in place instead of rolling.",
      "The number never wraps or truncates. Size the text for the longest value at your narrowest width, for example with a container query unit.",
    ],
    api: [
      {
        title: "RollingNumber",
        props: [
          {
            name: "value",
            type: "number | string",
            description: "The value. Pass a decimal string to keep every digit.",
          },
          {
            name: "format",
            type: "(value) => string",
            default: "en-US, 2 decimals",
            description:
              "Turns the value into the text on screen. Without it, a number gets two decimals and a string shows as it is.",
          },
          {
            name: "flash",
            type: "boolean",
            default: "false",
            description:
              "Tints green or red for a moment when the value rises or falls. Without it, the number changes colour with its parent, at once.",
          },
          {
            name: "decimalSeparator",
            type: "string",
            default: '"."',
            description: "The decimal mark your format uses.",
          },
          {
            name: "transition",
            type: "Transition",
            default: "spring 0.3s, no bounce",
            description: "Motion transition for the digits.",
          },
          {
            name: "animated",
            type: "boolean",
            default: "true",
            description:
              "Set false while the value follows typing, such as a quote under the field someone types in: the number then changes in place.",
          },
        ],
      },
    ],
  },
  {
    slug: "token-select",
    group: "Crypto",
    usage: `import { TokenSelect, type TokenOption } from "@/components/ui/token-select"

const [token, setToken] = React.useState<TokenOption | null>(null)

<TokenSelect tokens={tokens} value={token} onValueChange={setToken} />`,
    notes: [
      "Tokens you hold come first, ordered by value. Search matches symbol, name or a pasted address.",
      "Arrow keys move, Enter picks, Escape closes and returns focus. Opening from the keyboard skips the animation.",
      "A full token list opens fast: the first 100 matches show, and typing narrows the rest.",
      "The list opens in place, not in a portal. Inside a parent with a transform, a z-index or overflow hidden, lift that parent while the list is open, for example with has-[[role=dialog]]:z-20, as SwapWidget does.",
    ],
    api: [
      {
        title: "TokenSelect",
        props: [
          { name: "tokens", type: "TokenOption[]", description: "Every token the person can pick." },
          { name: "value", type: "TokenOption | null", description: "The selected token." },
          {
            name: "onValueChange",
            type: "(token: TokenOption, details: { keyboard: boolean }) => void",
            description:
              "Called with the picked token, and whether it was picked with the keyboard, so what it changes can skip animating.",
          },
          {
            name: "quickPicks",
            type: "TokenOption[]",
            default: "first four",
            description: "Tokens shown as chips above the list.",
          },
          {
            name: "align",
            type: '"start" | "end"',
            default: '"start"',
            description: "Which edge of the trigger the list lines up with.",
          },
          {
            name: "placeholder",
            type: "string",
            default: '"Select token"',
            description: "Trigger text when nothing is selected.",
          },
          { name: "disabled", type: "boolean", default: "false", description: "Turns the trigger off." },
          {
            name: "onQueryChange",
            type: "(query: string) => void",
            description: "Called as the person searches, to look a token up elsewhere and add it to tokens.",
          },
          {
            name: "loading",
            type: "boolean",
            description: 'Tokens are on their way: shows placeholders instead of "No tokens match".',
          },
        ],
      },
      {
        title: "TokenOption",
        props: [
          { name: "symbol", type: "string", description: "The token's ticker." },
          { name: "name", type: "string", description: "Its full name." },
          { name: "decimals", type: "number", description: "Decimals of its base unit: 18 for ETH, 6 for USDC." },
          { name: "address", type: "string", description: "Contract address. Used as identity when present." },
          { name: "logo", type: "string", description: "URL of the logo." },
          { name: "color", type: "string", description: "Colour of the disc that stands in for a missing logo." },
          {
            name: "network",
            type: "TokenNetwork",
            description: "The network it is on, for a wallet that spans several. Shown as a badge on the logo.",
          },
          { name: "balance", type: "string", description: "Amount held, as a decimal string." },
          { name: "usdPrice", type: "number", description: "Price of one token in USD." },
          {
            name: "reserve",
            type: "string",
            description: "Amount Max leaves behind for the network fee. Set it on the chain's own token.",
          },
        ],
      },
    ],
  },
  {
    slug: "token-balances",
    group: "Crypto",
    usage: `import { TokenBalances } from "@/components/ui/token-balances"

<TokenBalances
  tokens={[
    { symbol: "ETH", name: "Ether", decimals: 18, balance: "2.481937402", usdPrice: 3412.55, change24h: 1.81 },
    { symbol: "USDC", name: "USD Coin", decimals: 6, balance: "1250.5", usdPrice: 1 },
  ]}
  onTokenClick={(token) => router.push(\`/token/\${token.symbol}\`)}
/>`,
    notes: [
      "Tokens are sorted by value. Ones with no balance are left out, and ones without a price go last, out of the total, with a line saying how many.",
      "Balances under $1, and tokens with no price (mostly spam airdrops), open in a dialog, so the list keeps its length.",
      "From 40rem wide each token gets columns: its price, its last day as a line when you pass history, its share, and its value.",
      "The total rolls when prices move. Its 24h change is worked out from each token's own change.",
      "Long lists show a page at a time, 50 more per click, so a wallet with a thousand airdrops stays quick.",
      "loading shows placeholder rows; they pulse only for people who haven't asked for less motion.",
    ],
    api: [
      {
        title: "TokenBalances",
        props: [
          {
            name: "tokens",
            type: "TokenBalance[]",
            description: "Tokens with balance (decimal string), usdPrice and change24h (percent).",
          },
          {
            name: "smallBelow",
            type: "number",
            default: "1",
            description: "Dollar value under which a balance counts as small.",
          },
          { name: "pageSize", type: "number", default: "8", description: "Rows shown before Show more." },
          { name: "loading", type: "boolean", default: "false", description: "Shows placeholder rows." },
          { name: "onTokenClick", type: "(token) => void", description: "Makes each row a button." },
          {
            name: "showTotal",
            type: "boolean",
            default: "true",
            description: "The total and its change above the list. Turn it off when the page already says it.",
          },
          { name: "label", type: "ReactNode", default: '"Total balance"', description: "Shown above the total." },
        ],
      },
      {
        title: "TokenBalance",
        props: [
          {
            name: "balance",
            type: "string",
            description: "Amount held, as a decimal string. Tokens with none are left out.",
          },
          {
            name: "usdPrice",
            type: "number",
            description: "Price of one token in USD. Without it the token shows no value and stays out of the total.",
          },
          {
            name: "change24h",
            type: "number",
            description: "Price change over 24 hours, in percent: 1.8 means +1.8%.",
          },
          {
            name: "history",
            type: "number[]",
            description: "Its price over the last day, oldest first: a small line where the list is wide enough.",
          },
        ],
      },
    ],
  },
  {
    slug: "allocation-bar",
    group: "Crypto",
    usage: `import { AllocationBar, type Allocation } from "@/components/ui/allocation-bar"

const holdings: Allocation[] = [
  { id: "eth", label: "ETH", value: "8469.74", color: "#627EEA", logo: "/tokens/eth.svg" },
  { id: "wbtc", label: "WBTC", value: "4092.56", color: "#F09242", logo: "/tokens/wbtc.svg" },
  { id: "usdc", label: "USDC", value: "1250.50", color: "#2775CA", logo: "/tokens/usdc.svg" },
]

<AllocationBar items={holdings} label="Wallet value" />`,
    notes: [
      "Holdings are sorted by value, largest first. Ones worth zero or less are left out.",
      "Past maxSegments, and under minPercent, the smallest holdings join Other, which comes last and says how many it holds. Other needs two: a lone small holding keeps its own name. The largest holding always keeps its name, so the bar is never only Other.",
      "Percentages are worked out exactly from the decimal strings and split by largest remainder, so they add up to exactly 100 as shown and none is more than a step off. A holding that rounds to 0.0% reads <0.1% instead, and adds nothing to the 100.",
      "Hovering a legend row, or tabbing to it, lights up its segment and dims the others; hovering the bar, or sliding a finger along it, lights up the row. Whichever moved last, pointer or keyboard, wins. The legend is a list for screen readers, and the bar a picture whose text gives the split; Other's row also reads out the holdings it groups.",
      "When values change, the segments slide to their new places, and a legend row that changes place slides there with them. A holding that appears grows in from its start. Each segment is two layers that only translate, so the round ends and the 2px gaps stay crisp at any width. With reduced motion they move at once, and a highlight from the keyboard shows without a fade.",
      "Without a color, segments take greys from the theme, darkest for the largest. Other is always the lightest. A sliver too thin to see is drawn a little wider; the legend keeps the true number.",
      "splitAllocation is exported, for a table or a chart of your own that needs the same split. Its percentages add up to exactly 100 at the precision shown: round each to percentDecimals before adding, as floats may come to 99.99999999999999.",
    ],
    api: [
      {
        title: "AllocationBar",
        props: [
          {
            name: "items",
            type: "Allocation[]",
            description: "Holdings with id, label and value (decimal string); color and logo optional.",
          },
          {
            name: "maxSegments",
            type: "number",
            default: "5",
            description: "Most segments drawn, Other included. At least 2.",
          },
          {
            name: "minPercent",
            type: "number",
            default: "1",
            description: "Holdings under this share, in percent, join Other.",
          },
          {
            name: "percentDecimals",
            type: "number",
            default: "1",
            description: "Decimals in the percentages, from 0 to 3.",
          },
          { name: "showTotal", type: "boolean", default: "true", description: "Shows the total above the bar." },
          { name: "label", type: "ReactNode", default: '"Total"', description: "Shown above the total." },
          {
            name: "format",
            type: "(value: string) => string",
            default: "US dollars",
            description:
              "Formats values and the total; it gets the exact decimal string. The default cuts to the cent and shortens from $1M in the legend, $1B in the total.",
          },
          {
            name: "locale",
            type: "string",
            default: '"en-US"',
            description: "Locale for the percentages and the default format.",
          },
          {
            name: "emptyMessage",
            type: "ReactNode",
            default: '"Nothing held yet."',
            description: "Shown when nothing is held.",
          },
          {
            name: "currency",
            type: "string",
            default: '"USD"',
            description: "ISO 4217 code of the currency the values are in.",
          },
        ],
      },
      {
        title: "Allocation",
        props: [
          { name: "id", type: "string", description: "Stable id: segments are matched by it when values change." },
          { name: "label", type: "string", description: 'What the holding is called, such as "ETH" or "Cash".' },
          {
            name: "value",
            type: "string",
            description: 'What it is worth, as a decimal string: "8469.74". Zero or less leaves it out.',
          },
          {
            name: "color",
            type: "string",
            default: "a theme grey",
            description: "Segment colour, such as a brand colour.",
          },
          { name: "logo", type: "string", description: "Logo URL for the legend; a lettered disc if it fails." },
        ],
      },
    ],
  },
  {
    slug: "network-select",
    group: "Crypto",
    usage: `import { NetworkSelect } from "@/components/ui/network-select"

// With wagmi: useChainId() for the value, switchChainAsync for the switch.
const chainId = useChainId()
const { switchChainAsync } = useSwitchChain()

<NetworkSelect
  networks={[
    { id: 1, name: "Ethereum", logo: "/chains/ethereum.svg" },
    { id: 8453, name: "Base", logo: "/chains/base.svg" },
  ]}
  value={chainId}
  onValueChange={(network) => switchChainAsync({ chainId: network.id })}
/>`,
    notes: [
      "A chain id that is not in networks reads Wrong network, in red, and the list says which chain the wallet is on.",
      "Return the wallet's request from onValueChange: the row shows Confirm in wallet until it settles, and a rejection shows under the list.",
      "Arrow keys, Home and End move through the list, and a letter jumps to the next network that starts with it. Opened from the keyboard, it appears without animating.",
      "Testnets are listed apart, under their own heading. compact shows only the icon, for a tight header.",
      "The list opens in place, not in a portal. Inside a parent with a transform, a z-index or overflow hidden, lift that parent while the list is open, for example with has-[[role=listbox]]:z-20.",
    ],
    api: [
      {
        title: "NetworkSelect",
        props: [
          {
            name: "networks",
            type: "Network[]",
            description: "The networks the app supports: id, name, logo, color, testnet.",
          },
          { name: "value", type: "number | null", description: "Chain id the wallet is on." },
          {
            name: "onValueChange",
            type: "(network) => void | Promise",
            description: "Called with the network picked. Return the wallet's switch request to wait on it.",
          },
          { name: "compact", type: "boolean", default: "false", description: "Only the icon in the trigger." },
          {
            name: "align",
            type: '"start" | "end"',
            default: '"start"',
            description: "Which edge the list lines up with.",
          },
          { name: "disabled", type: "boolean", default: "false", description: "Turns the trigger off." },
        ],
      },
      {
        title: "Network",
        props: [
          { name: "id", type: "number", description: "Chain id: 1 for Ethereum, 8453 for Base." },
          { name: "name", type: "string", description: 'Name shown in the list, such as "Base".' },
          {
            name: "logo",
            type: "string",
            description: "URL of the network's logo. Without one, a coloured disc with the first letter stands in.",
          },
          { name: "color", type: "string", description: "Colour of the fallback disc." },
          { name: "testnet", type: "boolean", description: 'Listed apart, under "Testnets".' },
        ],
      },
    ],
  },
  {
    slug: "gas-selector",
    group: "Crypto",
    usage: `import { GasSelector } from "@/components/ui/gas-selector"

<GasSelector
  options={[
    { id: "slow", label: "Slow", feeUsd: 1.31, gwei: 2.5, eta: "~2 min" },
    { id: "standard", label: "Standard", feeUsd: 2.18, gwei: 4.2, eta: "~30 sec" },
    { id: "fast", label: "Fast", feeUsd: 3.27, gwei: 6.3, eta: "~12 sec" },
  ]}
  value={speed}
  onValueChange={setSpeed}
/>`,
    notes: [
      "Fees and gwei roll when your options change, so live gas prices read calmly.",
      "Gas reads right at any scale, from 0.0031 gwei on a rollup to 1,285 gwei during a mint. Four or more speeds sit two by two on a phone.",
    ],
    api: [
      {
        title: "GasSelector",
        props: [
          {
            name: "options",
            type: "GasOption[]",
            description: "Speeds to pick from: id, label, feeUsd, gwei and eta.",
          },
          { name: "value", type: "string", description: "The id of the selected option." },
          { name: "onValueChange", type: "(id: string) => void", description: "Called with the picked option's id." },
          { name: "aria-label", type: "string", default: '"Network fee"', description: "Label for screen readers." },
          {
            name: "disabled",
            type: "boolean",
            description: "Stops the choice, for example while the transaction is being signed.",
          },
        ],
      },
      {
        title: "GasOption",
        props: [
          { name: "id", type: "string", description: 'Stable identifier, such as "fast".' },
          { name: "label", type: "string", description: 'Name shown on the option, such as "Fast".' },
          { name: "feeUsd", type: "number", description: "Fee in USD for this speed." },
          { name: "gwei", type: "number", description: "Gas price in gwei." },
          { name: "eta", type: "string", description: 'Rough wait, such as "~12 sec".' },
        ],
      },
    ],
  },
  {
    slug: "tx-status",
    group: "Crypto",
    usage: `import { TxStatus } from "@/components/ui/tx-status"

<TxStatus
  status="pending"
  title="Swap 1.5 ETH for 5,103.42 USDC"
  hash={hash}
  confirmations={4}
  requiredConfirmations={12}
  explorerUrl={\`https://etherscan.io/tx/\${hash}\`}
/>`,
    notes: [
      "It works on its own or as the body of a toast, for example with Sonner's toast.custom().",
      "Titles wrap and are never cut. On narrow screens the hash steps aside; the explorer link still has it.",
    ],
    api: [
      {
        title: "TxStatus",
        props: [
          { name: "status", type: '"pending" | "confirmed" | "failed"', description: "Where the transaction is." },
          { name: "title", type: "ReactNode", description: "What the transaction does." },
          { name: "hash", type: "string", description: "Transaction hash, shown shortened." },
          { name: "confirmations", type: "number", default: "0", description: "Confirmations so far. Fills the ring." },
          {
            name: "requiredConfirmations",
            type: "number",
            default: "12",
            description: "Confirmations needed to count as final.",
          },
          { name: "error", type: "string", description: "Why it failed, shown when status is failed." },
          { name: "explorerUrl", type: "string", description: "Link to the transaction on a block explorer." },
        ],
      },
    ],
  },
  {
    slug: "wallet-address",
    group: "Crypto",
    usage: `import { WalletAddress } from "@/components/ui/wallet-address"

<WalletAddress address="0x8a3f1e7c29B04D6C5e0A91bf7d24C6E3A5F0B19d" name="mara.eth" />`,
    notes: [
      "The avatar is generated from the address, so the same wallet always looks the same. AddressAvatar is exported on its own too.",
    ],
    api: [
      {
        title: "WalletAddress",
        props: [
          { name: "address", type: "string", description: "The full address. This is what gets copied." },
          { name: "name", type: "string", description: "A readable name, such as an ENS name." },
          {
            name: "chars",
            type: "number",
            default: "4",
            description: "Characters kept at each end of the short form.",
          },
          { name: "hideAvatar", type: "boolean", default: "false", description: "Hides the generated avatar." },
          { name: "onCopy", type: "(address: string) => void", description: "Called after the address is copied." },
        ],
      },
      {
        title: "AddressAvatar",
        props: [
          { name: "address", type: "string", description: "The address the colours are worked out from." },
          { name: "size", type: "number", default: "24", description: "Diameter in pixels." },
        ],
      },
    ],
  },
  {
    slug: "wallet-picker",
    group: "Crypto",
    usage: `import { WalletPicker } from "@/components/ui/wallet-picker"

// With wagmi, which finds the wallets in this browser (EIP-6963):
const { connectors, connectAsync } = useConnect()

<WalletPicker
  wallets={connectors.map(({ id, name, icon, type }) => ({
    id,
    name,
    icon,
    detected: type === "injected",
  }))}
  recent={lastWalletId}
  onConnect={({ id }) => connectAsync({ connector: connectors.find((connector) => connector.id === id)! })}
/>`,
    notes: [
      "The wallet used last time comes first, then the ones in this browser, then the rest in the order you give them.",
      "Everything happens on the wallet's own row: Approve in MetaMask while it waits, the reason when it fails, a check once connected. There is no second screen to come back from.",
      "Closing the request is a choice, so it reads You closed the request (EIP-1193 code 4001). A request already waiting (code -32002) says to open the wallet. Anything else says the wallet didn't answer; the error itself is yours to log.",
      "Picking another wallet aborts the first one's signal, and its answer is ignored if it comes in late. A second press on a wallet that is waiting does nothing, so requests don't queue up behind its window.",
      "A wallet with an installUrl that isn't in this browser links there instead, in a new tab.",
      "It brings no wallet library: onConnect is any promise, so it works with wagmi, a plain EIP-1193 provider or a wallet of another chain.",
    ],
    api: [
      {
        title: "WalletPicker",
        props: [
          { name: "wallets", type: "WalletOption[]", description: "The wallets to offer." },
          {
            name: "onConnect",
            type: "(wallet: WalletOption, options: { signal: AbortSignal }) => Promise<unknown>",
            description: "Connects a wallet. Its row waits until the promise settles, and says so when it rejects.",
          },
          {
            name: "recent",
            type: "string",
            description: "Id of the wallet used last time. It comes first, marked Recent.",
          },
          {
            name: "children",
            type: "ReactNode",
            description: "Under the list, such as a link for people without a wallet.",
          },
        ],
      },
      {
        title: "WalletOption",
        props: [
          { name: "id", type: "string", description: "Stable id, such as a connector's id or an EIP-6963 rdns." },
          { name: "name", type: "string", description: "The wallet's name." },
          {
            name: "icon",
            type: "string",
            description: "URL or data URI of its icon. Without one, or if it fails to load, its first letter.",
          },
          { name: "color", type: "string", description: "CSS colour behind the letter." },
          { name: "detected", type: "boolean", description: "Found in this browser." },
          {
            name: "installUrl",
            type: "string",
            description: "Where to get it, offered when it isn't detected.",
          },
          { name: "description", type: "string", description: "A second line, such as Scan with your phone." },
        ],
      },
    ],
  },
  {
    slug: "address-input",
    group: "Crypto",
    usage: `import { AddressInput, type AddressDetails } from "@/components/ui/address-input"

const [recipient, setRecipient] = React.useState<AddressDetails | null>(null)

<AddressInput
  known={contacts}
  self={account.address}
  // With viem, on Ethereum mainnet.
  resolveName={(name) => client.getEnsAddress({ name: normalize(name) })}
  onAddressChange={(_, details) => setRecipient(details)}
/>
<button aria-disabled={recipient?.status !== "valid"}>Send</button>`,
    notes: [
      "A mixed-case address carries a checksum in its capitals. It is checked with keccak-256, so one mistyped character is caught before the money leaves. An address in one case has none, and is accepted.",
      "Scammers send dust from addresses that start and end like one you know, hoping you copy theirs from your history. When the address looks like one in known but isn't, the field says so, and Compare opens the two under each other with what differs marked.",
      "The address is never shortened in the field: it wraps, and the ends that people check stand out once it is complete.",
      "Names resolve once typing pauses. An answer that comes after the text has changed is ignored, and a failed lookup offers to try again.",
      "A pasted link gives its address: a block explorer's page, or a payment request. For a token request that is the person paid, not the token's contract.",
    ],
    api: [
      {
        title: "AddressInput",
        props: [
          { name: "value", type: "string", description: "What the field holds: an address or a name." },
          {
            name: "defaultValue",
            type: "string",
            description: "The starting text when the field keeps its own state.",
          },
          {
            name: "onValueChange",
            type: "(value: string) => void",
            description: "Called with the text on every edit.",
          },
          {
            name: "onAddressChange",
            type: "(address: string | undefined, details: AddressDetails) => void",
            description:
              "Called when the address to send to changes: undefined until there is one. Names resolve after the last keystroke, so read the recipient here, not from onValueChange.",
          },
          {
            name: "resolveName",
            type: "(name: string) => Promise<string | null | undefined>",
            description:
              'Looks up a name such as "mara.eth". Resolve to null when nobody has it. Without this, only addresses are accepted.',
          },
          {
            name: "known",
            type: "KnownAddress[]",
            description:
              "Addresses the person knows. The field names them, offers them while it is empty, and warns about lookalikes.",
          },
          {
            name: "self",
            type: "string",
            description: "The sender's own address, to say so when it is the one entered.",
          },
          { name: "label", type: "ReactNode", default: '"To"', description: "Text above the field." },
          {
            name: "error",
            type: "string",
            description: 'A problem your app found, such as "This address can\'t receive USDC."',
          },
          {
            name: "name",
            type: "string",
            description:
              "Submits the address with a form under this name: the one a name leads to, not the name. Empty until there is one.",
          },
        ],
      },
      {
        title: "AddressDetails",
        props: [
          {
            name: "status",
            type: "AddressInputStatus",
            description: 'Where the field stands. There is an address to send to only when it is "valid".',
          },
          {
            name: "address",
            type: "string",
            description: 'The address to send to, in its checksummed form. Only when the status is "valid".',
          },
          { name: "name", type: "string", description: 'The name that was typed and looked up, such as "mara.eth".' },
          { name: "known", type: "KnownAddress", description: "The known address this one is, when it is one." },
          {
            name: "lookalike",
            type: "KnownAddress",
            description: "The known address this one imitates: same start and end, different middle.",
          },
        ],
      },
      {
        title: "KnownAddress",
        props: [
          { name: "address", type: "string", description: "The full address." },
          { name: "name", type: "string", description: 'What the person calls it: "Mara Okafor", "Ledger".' },
        ],
      },
    ],
  },
  {
    slug: "receive-card",
    group: "Crypto",
    usage: `import { ReceiveCard } from "@/components/ui/receive-card"
// For the payment request below; crypto-format is its own item.
import { parseUnits } from "@/lib/crypto-format"

<ReceiveCard
  address="0x8a3f1e7c29B04D6C5e0A91bf7d24C6E3A5F0B19d"
  name="mara.eth"
  network={{ name: "Base", logo: "/chains/base.svg" }}
  token={{ symbol: "USDC", logo: "/tokens/usdc.svg" }}
/>

// A payment request: the code holds an EIP-681 link for 25 USDC on Base.
<ReceiveCard
  address={address}
  value={\`ethereum:\${usdcOnBase}@8453/transfer?address=\${address}&uint256=\${parseUnits("25", 6)}\`}
  network={base}
/>`,
    notes: [
      "The QR code is drawn as one SVG path, so it stays sharp at any size and grows with the card. It is dark on a white plate in both themes: scanners need the contrast.",
      "With a logo in the middle, error correction goes up to the highest level and the modules behind the logo are left out, so the code still scans.",
      "The address is never shortened. It breaks into groups of four, and the first and last groups, what people check, stand out. One click selects all of it, without the spaces.",
      "With a network, the card says to send only on it. The address is the same on every EVM network, so this line is what stops funds going to the wrong one.",
      "On networks where many people share an address, such as XRP, Stellar or Cosmos, pass the memo. It gets its own Copy button and a warning, because a transfer without it is lost.",
      "Share appears only where the browser has a share sheet, mostly phones. It is decided after the page loads, so server and browser render the same card.",
      "A QR code holds about 1,270 bytes with a logo and 2,330 without. A longer value shows a note in place of the code; the address, Copy and Share still work.",
    ],
    api: [
      {
        title: "ReceiveCard",
        props: [
          { name: "address", type: "string", description: "The full address. It is shown in full, copied and shared." },
          {
            name: "value",
            type: "string",
            default: "address",
            description:
              "What the QR code holds, such as an EIP-681 or BIP-21 link with an amount. Empty falls back to the address.",
          },
          {
            name: "network",
            type: "{ name, logo?, color? }",
            description: "The network the address is for. A Network from Network Select fits.",
          },
          {
            name: "token",
            type: "{ symbol, logo?, color? }",
            default: "the network's logo",
            description: "Logo in the middle of the QR code.",
          },
          { name: "name", type: "string", description: "A readable name, such as an ENS name, above the address." },
          { name: "onCopy", type: "(address: string) => void", description: "Called after the address is copied." },
          {
            name: "memo",
            type: "ReceiveMemo",
            description:
              "A memo or tag that has to go with the transfer, as on XRP, Stellar or Cosmos when many people share an address. It gets its own Copy button, goes along with a share, and says it is needed.",
          },
        ],
      },
      {
        title: "ReceiveMemo",
        props: [
          { name: "label", type: "string", default: '"Memo"', description: "What the network calls it." },
          { name: "value", type: "string", description: "The memo itself, copied exactly as given." },
        ],
      },
    ],
  },
  {
    slug: "slippage-settings",
    group: "Crypto",
    usage: `import { SlippageSettings, type Slippage } from "@/components/ui/slippage-settings"

const [slippage, setSlippage] = React.useState<Slippage>("auto")

<SlippageSettings value={slippage} onValueChange={setSlippage} autoValue={quote.autoSlippage} />
<SwapWidget tokens={tokens} slippage={slippage === "auto" ? quote.autoSlippage : slippage} />`,
    notes: [
      "Below 0.05% it warns that the swap may not go through. Above 1% it says how much less you could receive; above 5% that turns red.",
      "Custom takes up to two decimals and stops at max. Left empty or at zero, it goes back to Auto (or the middle preset).",
      "Arrow keys move between Auto and the presets, and Tab reaches the custom field. The highlight slides when you click and jumps when you use the keyboard.",
      "It is a panel, not a popover: put it in your own popover, sheet or settings page.",
    ],
    api: [
      {
        title: "SlippageSettings",
        props: [
          { name: "value", type: 'number | "auto"', description: "Slippage in percent (0.5 means 0.5%), or Auto." },
          { name: "onValueChange", type: "(value) => void", description: "Called with the new slippage." },
          {
            name: "autoValue",
            type: "number",
            description: "What Auto picks for this trade. Without it, there is no Auto.",
          },
          { name: "presets", type: "number[]", default: "[0.1, 0.5, 1]", description: "Quick picks, in percent." },
          { name: "max", type: "number", default: "50", description: "Highest slippage that can be typed." },
          {
            name: "aria-label",
            type: "string",
            default: '"Max slippage"',
            description: "Label for screen readers.",
          },
          {
            name: "disabled",
            type: "boolean",
            description: "Stops the choice, for example while the swap is being signed.",
          },
        ],
      },
    ],
  },
  {
    slug: "amount-input",
    group: "Crypto",
    usage: `import { AmountInput } from "@/components/ui/amount-input"
import { compareAmounts } from "@/lib/crypto-format"

const [amount, setAmount] = React.useState("")
const tooMuch = amount !== "" && compareAmounts(amount, eth.balance) > 0

<AmountInput token={eth} value={amount} onValueChange={setAmount} label="You deposit" />
<button disabled={!amount || tooMuch}>Deposit</button>`,
    notes: [
      "Typing is checked keystroke by keystroke: one decimal mark (a comma counts), and never more decimals than the token has.",
      "Pasted amounts are read the way people copy them: 1,234.56, 1.234,56, 1 234,56, $12 or 2.5 ETH. A lone comma stays a decimal mark, so a paste is never read 1,000 times larger.",
      'Max fills the exact balance, to the last wei. Give the chain\'s own token a reserve (reserve: "0.002" on ETH) and Max leaves that much for the network fee, with a warning when an amount would eat into it.',
      "More than the balance reads Not enough ETH and marks the field invalid. Your own error replaces the USD value.",
      "Put a TokenSelect inside to let people change the token. When they do, clear the amount: the new token may have fewer decimals.",
    ],
    api: [
      {
        title: "AmountInput",
        props: [
          {
            name: "token",
            type: "{ symbol, decimals, logo?, color?, balance?, usdPrice? }",
            description: "The token being entered. A TokenOption fits as is.",
          },
          { name: "value", type: "string", description: "The amount, as a decimal string." },
          { name: "onValueChange", type: "(value: string) => void", description: "Called with the cleaned amount." },
          {
            name: "defaultValue",
            type: "string",
            description: "The starting amount, when the field keeps its own state.",
          },
          { name: "label", type: "ReactNode", description: "Text above the amount." },
          { name: "balance", type: "string", default: "token.balance", description: "What can be spent." },
          { name: "balanceLabel", type: "string", default: '"Balance"', description: "Word in front of the balance." },
          {
            name: "reserve",
            type: "string",
            default: "token.reserve",
            description: "Amount Max leaves behind for the network fee.",
          },
          { name: "error", type: "string", description: "A problem your app found. Shown in place of the USD value." },
          {
            name: "children",
            type: "ReactNode",
            description: "Replaces the token on the right, such as a TokenSelect.",
          },
        ],
      },
      {
        title: "AmountToken",
        props: [
          { name: "balance", type: "string", description: "Amount held, as a decimal string." },
          {
            name: "usdPrice",
            type: "number",
            description: "Price of one token in USD, to show what the amount is worth.",
          },
          { name: "reserve", type: "string", description: "Amount that Max leaves behind, for the chain's own token." },
        ],
      },
    ],
  },
  {
    slug: "approve-button",
    group: "Crypto",
    usage: `import { ApproveButton } from "@/components/ui/approve-button"

<ApproveButton
  token={usdc}
  amount={amount}
  allowance={allowance} // undefined while you read it
  actionLabel="Supply"
  onApprove={async ({ submitted }) => {
    const hash = await writeContract(approve(pool, parseUnits(amount, 6)))
    submitted() // the wallet sent it: now waiting for the chain
    await waitForReceipt(hash)
  }}
  onAction={async ({ submitted }) => {
    const hash = await writeContract(supply(pool, parseUnits(amount, 6)))
    submitted()
    await waitForReceipt(hash)
  }}
/>`,
    notes: [
      "Each step says what it waits on: Confirm in your wallet until you call submitted(), then the chain.",
      "Once the approval confirms, the line between the steps fills and step 2 opens straight away, before your app reads the new allowance back.",
      "Raise the amount above what was approved and step 1 comes back. Amounts are compared exactly, as decimal strings.",
      "Throw from onApprove or onAction, for a rejected request or a reverted transaction, and the button says that step didn't go through.",
      "Approving the exact amount is safer than an unlimited approval. That choice is yours, in onApprove.",
      "Typing that changes the label, such as Supply becoming Approve USDC, swaps the text in place; only the steps of the flow animate.",
    ],
    api: [
      {
        title: "ApproveButton",
        props: [
          { name: "token", type: "{ symbol }", description: "The token that needs approving." },
          { name: "amount", type: "string", description: "What the action spends, as a decimal string." },
          {
            name: "allowance",
            type: "string | undefined",
            description: "What the app may already spend. Undefined while loading.",
          },
          {
            name: "onApprove",
            type: "({ submitted }) => Promise<void>",
            description: "Sends the approval; resolves once confirmed.",
          },
          {
            name: "onAction",
            type: "({ submitted }) => Promise<void>",
            description: "Runs the action; resolves once confirmed.",
          },
          { name: "actionLabel", type: "string", description: "The action, such as Supply." },
          {
            name: "pendingLabel",
            type: "string",
            default: '"Confirming supply"',
            description: "Shown while the action confirms.",
          },
          {
            name: "doneLabel",
            type: "string",
            default: '"Done"',
            description: "Shown for a moment once the action is done.",
          },
          {
            name: "disabled",
            type: "boolean",
            default: "false",
            description: "Stops the button, such as while the amount is empty.",
          },
          { name: "disabledLabel", type: "string", description: "Shown while disabled, such as Enter an amount." },
        ],
      },
    ],
  },
  {
    slug: "mini-chart",
    group: "Crypto",
    usage: `import { MiniChart } from "@/components/ui/mini-chart"

<MiniChart data={prices} aria-label="ETH, last 24 hours" />
<MiniChart data={prices} baseline={previousClose} dot className="h-12 w-full" />`,
    notes: [
      "Green when the latest value is above the first one, or above the baseline when you pass one; red when below.",
      "When a live feed drops the oldest value and adds a new one, the line slides left. A new latest value, or one more value, eases into place. Anything else, or a feed that changes more than three times a second, redraws at once.",
      "Long histories are sampled down to 200 points that keep every high and low, so a year of hourly prices draws as fast as a day.",
      "Size it with classes: h-8 w-24 by default. The colour follows text-positive and text-negative; a text colour class of your own overrides it.",
      "The default label only says the direction and change. Pass an aria-label that says what the chart shows.",
    ],
    api: [
      {
        title: "MiniChart",
        props: [
          {
            name: "data",
            type: "number[]",
            description: "Values to plot, oldest first. Values that aren't finite numbers are skipped.",
          },
          {
            name: "baseline",
            type: "number",
            description: "A value to compare against, such as the previous close. Drawn as a dashed line.",
          },
          { name: "area", type: "boolean", default: "true", description: "Fills under the line with a fading tint." },
          { name: "dot", type: "boolean", default: "false", description: "Marks the latest value with a dot." },
          { name: "strokeWidth", type: "number", default: "1.5", description: "Line thickness in pixels." },
        ],
      },
    ],
  },
  {
    slug: "price-chart",
    group: "Crypto",
    usage: `import { PriceChart } from "@/components/ui/price-chart"

const [range, setRange] = React.useState("1D")
const { data, isFetching } = usePrices("ETH", range)

<PriceChart
  label="Ether"
  data={data ?? []} // [{ time: 1797244800000, value: 3412.55 }, …]
  loading={isFetching}
  ranges={[
    { id: "1D", label: "past day" },
    { id: "1W", label: "past week" },
    { id: "1Y", label: "past year" },
  ]}
  range={range}
  onRangeChange={setRange}
/>`,
    notes: [
      "Hover, drag a finger sideways or use the arrow keys to read any moment: the price and the change above follow it, and the line after it fades back. A finger moving up or down still scrolls the page.",
      "The change is counted from the first price in the range, or from baseline when you pass one, such as the previous close. The baseline is drawn as a dashed line and always fits in the plot.",
      "Changing the range bends the line on screen into the new one in 300ms. A live price that comes in meanwhile joins in; a feed quicker than that redraws at once, and so does everything under reduced motion or from the keyboard.",
      "Keep the old prices in data while the next ones load and set loading: they dim instead of leaving a hole. With no prices yet, a placeholder holds the height.",
      "Points can be unevenly spaced: each one sits at its own time. Past 400 points the line is drawn from a sample that keeps every high and low, and reading it still stops at every point.",
      "Prices are plain numbers here, since they are only drawn and read. Never add them up: keep amounts as strings, as the rest of the library does.",
      "Screen readers get a slider that reads the price and the time, with the change, the high and the low as its description.",
    ],
    api: [
      {
        title: "PriceChart",
        props: [
          {
            name: "data",
            type: "PricePoint[]",
            description: "The prices for the chosen range, as { time, value }, oldest first.",
          },
          { name: "label", type: "ReactNode", description: "What the price is of, above it." },
          { name: "ranges", type: "PriceRange[]", description: "The ranges to choose from. Without any, no buttons." },
          {
            name: "range",
            type: "string",
            description: "Id of the chosen range. Pass it with onRangeChange to control it.",
          },
          {
            name: "defaultRange",
            type: "string",
            default: "the first",
            description: "The range chosen at first when the chart keeps its own state.",
          },
          {
            name: "onRangeChange",
            type: "(range: string) => void",
            description: "Called when a range is picked: load its prices and pass them as data.",
          },
          {
            name: "baseline",
            type: "number",
            default: "the first price",
            description: "What the change is counted from, drawn as a dashed line.",
          },
          {
            name: "loading",
            type: "boolean",
            default: "false",
            description: "Dims the prices on screen, or shows a placeholder when there are none.",
          },
          { name: "currency", type: "string", default: '"USD"', description: "ISO 4217 currency of the prices." },
          {
            name: "format",
            type: "(value: number) => string",
            description: "Turns a price into text. Default: formatPrice in the currency and locale.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for prices and times." },
          {
            name: "timeZone",
            type: "string",
            default: "the viewer's",
            description: 'IANA zone for the times, such as "America/New_York".',
          },
          {
            name: "onScrub",
            type: "(point: PricePoint | null) => void",
            description: "Called with the point being read, and null once it lets go.",
          },
          {
            name: "plotClassName",
            type: "string",
            default: '"h-48"',
            description: "Classes for the plot itself, mostly its height.",
          },
          { name: "emptyMessage", type: "ReactNode", description: "Shown when there are no prices." },
        ],
      },
      {
        title: "PricePoint",
        props: [
          { name: "time", type: "Date | string | number", description: "When. A number is in milliseconds." },
          { name: "value", type: "number", description: "The price then." },
        ],
      },
      {
        title: "PriceRange",
        props: [
          { name: "id", type: "string", description: 'Shown on the button: "1D".' },
          {
            name: "label",
            type: "string",
            description: 'Said next to the change and to screen readers: "past day".',
          },
        ],
      },
    ],
  },
  {
    slug: "health-factor",
    group: "Crypto",
    usage: `import { HealthFactor } from "@/components/ui/health-factor"

// Infinity when nothing is borrowed.
const now = (collateralUsd * liquidationThreshold) / debtUsd
const after = (collateralUsd * liquidationThreshold) / (debtUsd + borrowUsd)

<HealthFactor value={now} next={borrowUsd > 0 ? after : undefined} />`,
    notes: [
      "Below 1 the position can be liquidated. Values are cut to two decimals, never rounded up, so 0.999 reads 0.99 and not 1.00.",
      "The bar fills as the position gets safer and is empty at liquidation. It grows on a log scale, so the room just above 1 is wide.",
      "With next, it reads now → after, colours by the result, and fades the part of the bar that changes. It does not animate: the preview follows every keystroke.",
      "A negative value or Aave's largest-uint sentinel reads as ∞, which is how Aave reports a position with nothing borrowed.",
      "formatHealthFactor is exported for tables and other places that only need the number.",
    ],
    api: [
      {
        title: "HealthFactor",
        props: [
          {
            name: "value",
            type: "number",
            description: "Collateral × liquidation threshold ÷ debt. Infinity when nothing is borrowed.",
          },
          { name: "next", type: "number", description: "The value after the action being entered." },
          {
            name: "thresholds",
            type: "{ danger: number; safe: number }",
            default: "{ danger: 1.1, safe: 3 }",
            description: "Below danger is high risk; from safe up is low risk. Aave's colours by default.",
          },
          { name: "label", type: "ReactNode", default: '"Health factor"', description: "Shown above the bar." },
        ],
      },
      {
        title: "HealthFactorThresholds",
        props: [
          { name: "danger", type: "number", description: "Below this the position is close to liquidation." },
          { name: "safe", type: "number", description: "From this up the position is low risk." },
        ],
      },
    ],
  },
  {
    slug: "leverage-slider",
    group: "Crypto",
    usage: `import { LeverageSlider } from "@/components/ui/leverage-slider"

const [leverage, setLeverage] = React.useState(10)

<LeverageSlider
  value={leverage}
  onValueChange={setLeverage}
  max={50}
  liquidationPrice={market.liquidationPrice(side, leverage)}
  markPrice={market.markPrice}
/>`,
    notes: [
      "Drag it, click the track or a mark, press − or +, or type an exact value in the field. It moves in whole numbers unless you pass a finer step.",
      "The thumb stays under the pointer while you drag and glides to a click, the marks it passes lighting up with it. The keys, the buttons and typing move it at once, without animating.",
      "Holding − or + keeps stepping, faster after a moment. Arrow keys step by one (in the field too), Page Up and Page Down by a tenth of the range, Home and End go to the ends.",
      "With liquidationPrice and markPrice, it says where liquidation is and how far away. Without them, it says what move against you liquidates: less than 1 ÷ leverage. Under 15% away the message turns amber, under 5% red.",
      "It doesn't work out the liquidation price: every exchange has its own rules. Pass yours in.",
    ],
    api: [
      {
        title: "LeverageSlider",
        props: [
          { name: "value", type: "number", description: "The leverage: 10 means 10×." },
          { name: "onValueChange", type: "(value: number) => void", description: "Called with the new leverage." },
          { name: "min", type: "number", default: "1", description: "Lowest leverage." },
          { name: "max", type: "number", default: "50", description: "Highest leverage." },
          {
            name: "step",
            type: "number",
            default: "1",
            description: "Smallest change. With a finer step, the arrows and buttons still move by whole leverage.",
          },
          {
            name: "marks",
            type: "number[]",
            default: "about five, evenly spaced",
            description: "Labelled stops under the track; a click moves there.",
          },
          { name: "liquidationPrice", type: "number", description: "The liquidation price at this leverage." },
          { name: "markPrice", type: "number", description: "The current price, to say how far away liquidation is." },
          { name: "label", type: "string", default: '"Leverage"', description: "Shown above the track." },
          { name: "disabled", type: "boolean", default: "false", description: "Turns the slider and buttons off." },
          {
            name: "side",
            type: '"long" | "short"',
            description: "Which way the position bets, so the message can say whether a drop or a rise liquidates it.",
          },
          {
            name: "format",
            type: "(price: number) => string",
            default: "US dollars",
            description: "Turns the liquidation price into text.",
          },
        ],
      },
    ],
  },
  {
    slug: "segmented-control",
    group: "Crypto",
    usage: `import { SegmentedControl } from "@/components/ui/segmented-control"

const SIDES = [
  { value: "buy", label: "Buy", tone: "positive" },
  { value: "sell", label: "Sell", tone: "negative" },
] as const

<SegmentedControl options={SIDES} value={side} onValueChange={setSide} aria-label="Side" />`,
    notes: [
      "They are radio buttons: one Tab stop, the arrow keys move the choice, and with a name it goes along with a form.",
      "The highlight slides to where you clicked. From the keyboard it jumps, so holding an arrow key never leaves it behind.",
      "Segments share the width evenly. Keep labels to a word or two: a longer one wraps, and with very large text segments move to a second row, so nothing is cut.",
      "Use it for a choice that takes effect at once. For steps, or views with their own address, use tabs or links.",
    ],
    api: [
      {
        title: "SegmentedControl",
        props: [
          { name: "options", type: "SegmentedOption[]", description: "Two to five options, each with a short label." },
          { name: "value", type: "string", description: "The chosen option." },
          { name: "onValueChange", type: "(value) => void", description: "Called with the option picked." },
          {
            name: "size",
            type: '"sm" | "md"',
            default: '"md"',
            description: '"sm" sits in a header or above a chart.',
          },
          { name: "disabled", type: "boolean", default: "false", description: "Stops the choice." },
          { name: "name", type: "string", description: "Submits the choice with a form under this name." },
          { name: "aria-label", type: "string", description: 'What is being chosen: "Side", "Order type".' },
        ],
      },
      {
        title: "SegmentedOption",
        props: [
          { name: "value", type: "string", description: "What onValueChange gets." },
          { name: "label", type: "ReactNode", description: 'Text on the segment, such as "Buy".' },
          {
            name: "tone",
            type: '"positive" | "negative"',
            description: "Tints the segment while it is chosen: green for buying or long, red for selling or short.",
          },
          { name: "disabled", type: "boolean", description: "Stops this one from being picked." },
        ],
      },
    ],
  },
  {
    slug: "position-card",
    group: "Crypto",
    usage: `import { ClosePositionDialog, PositionCard, type Position } from "@/components/ui/position-card"

const [closing, setClosing] = React.useState<Position | null>(null)

const position: Position = {
  market: "ETH-PERP",
  side: "long",
  leverage: 10,
  size: "1.25",
  baseSymbol: "ETH",
  entryPrice: "3351.20",
  markPrice: mark, // from your feed
  margin: "418.90",
  liquidationPrice: "3049.60",
  funding: "-1.84",
}

<PositionCard position={position} onClose={() => setClosing(position)} />
<ClosePositionDialog
  position={closing}
  onDismiss={() => setClosing(null)}
  onConfirm={(share, size) => closePosition(id, size)}
/>`,
    notes: [
      "Profit is (mark − entry) × size, the other way round for a short, plus funding. It is worked out exactly from the decimal strings, with no float in between.",
      "The percentage is profit over margin, which is what traders compare, not the move in price.",
      "The bar is the way left to liquidation: full at the entry price or better, empty at liquidation, amber under half, and red under a fifth or when liquidation is less than 1% away. It empties the same way for a long and a short.",
      "Your protocol decides the liquidation price: fees and maintenance margin differ, so it is passed in rather than guessed. Leave it out when nothing can be liquidated.",
      "ClosePositionDialog offers 25, 50, 75 or 100%, says what that comes to, and passes the exact share of the size. If the promise rejects, it says the position is as it was.",
      "One dialog does for a whole list of positions, and works just as well behind a button in a table's row.",
      "positionPnl is exported, to add up several positions the same way.",
    ],
    api: [
      {
        title: "PositionCard",
        props: [
          { name: "position", type: "Position", description: "The open position. Pass a new markPrice as it moves." },
          {
            name: "token",
            type: 'Pick<Token, "symbol" | "logo" | "color">',
            description: "Logo and colour of the base token.",
          },
          {
            name: "onClose",
            type: "() => void",
            description: "Adds a Close button. Open ClosePositionDialog from it.",
          },
          {
            name: "currency",
            type: "string",
            default: '"USD"',
            description: "ISO 4217 currency for prices and profit.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for every number." },
        ],
      },
      {
        title: "ClosePositionDialog",
        props: [
          {
            name: "position",
            type: "Position | null",
            description: "The position to close. The dialog is open while there is one.",
          },
          {
            name: "onDismiss",
            type: "() => void",
            description: "Called when the person closes the dialog, and once the position is closed: go back to null.",
          },
          {
            name: "onConfirm",
            type: "(share: number, size: string) => void | Promise<unknown>",
            description:
              "Closes that share, in percent, and what it is of the size. The dialog waits until the promise settles.",
          },
          {
            name: "returnFocus",
            type: "RefObject<HTMLElement | null>",
            description:
              "Takes the focus once the whole position is closed and its Close button is gone, such as the list's title.",
          },
          {
            name: "currency",
            type: "string",
            default: '"USD"',
            description: "ISO 4217 currency for prices and profit.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for every number." },
        ],
      },
      {
        title: "Position",
        props: [
          { name: "market", type: "string", description: 'What is traded: "ETH-PERP".' },
          { name: "side", type: '"long" | "short"', description: "Which way it bets." },
          { name: "leverage", type: "number", description: "The leverage it was opened with." },
          { name: "size", type: "string", description: 'Size in the base token, as a decimal string: "1.25".' },
          { name: "baseSymbol", type: "string", description: 'Symbol of the base token: "ETH".' },
          { name: "entryPrice", type: "string", description: "Average price it was opened at." },
          { name: "markPrice", type: "string", description: "The price it is valued at now." },
          { name: "margin", type: "string", description: "Collateral behind it, in the quote currency." },
          {
            name: "liquidationPrice",
            type: "string",
            description: "Where it gets closed by force. Without it there is no bar.",
          },
          {
            name: "funding",
            type: "string",
            description: "Funding since it was opened, below zero when paid. Counted in the profit.",
          },
        ],
      },
      {
        title: "positionPnl(position)",
        props: [
          { name: "pnl", type: "string", description: "Profit or loss in the quote currency, exactly." },
          { name: "roe", type: "number", description: "The same, in percent of the margin." },
        ],
      },
    ],
  },
  {
    slug: "order-book",
    group: "Crypto",
    usage: `import { OrderBook } from "@/components/ui/order-book"

// Levels as decimal strings, straight from the feed: { price: "3412.10", size: "1.2846" }.
<OrderBook
  bids={book.bids}
  asks={book.asks}
  baseSymbol="ETH"
  quoteSymbol="USDC"
  lastPrice={lastTrade?.price}
  tickSizes={["0.01", "0.1", "1", "10"]}
  onPriceClick={(price) => setLimitPrice(price)}
/>`,
    notes: [
      "Pass levels in any order: the book sorts them, merges equal prices, and leaves out sizes of 0, which is how most feeds remove a level.",
      "Grouping works in exact integers. Bids round down to the step and asks round up, so a grouped price is never better than the orders in it, and prices show the step's decimals. A bid below one step, which would round down to 0, is left out. Without a step, prices show the most decimals the rows on screen have needed in this market.",
      "The spread comes from the best bid and ask as given, before grouping: grouping changes what the rows show, not what crossing costs. Its percent is of the mid price.",
      "Each bar is the total up to that price against the deeper side, so the two sides compare at a glance. A size that changes flashes briefly, or just changes under reduced motion; rows keep fixed heights and nothing moves.",
      "With onPriceClick each row is a button that passes its price as shown, such as 3412.10, to fill an order form. Up and down arrows move between rows, across the spread. When the focused row's level leaves the book, the focus moves to the row now in its place.",
      "Changing baseSymbol or quoteSymbol starts the book afresh: price and size decimals and the last price's colour don't carry over from the previous market.",
      "Sizes and totals are cut to four decimals or fewer, never rounded, and shorten from a million: 1.28B. In a narrow card the total column gives way; the bars still show it.",
      "The book is not a live region: at several updates a second it would talk over everything. Each row reads as one sentence instead: price, size and total, with their tokens.",
      "groupLevels is exported, for a depth chart or anything else that needs the same grouping.",
    ],
    api: [
      {
        title: "OrderBook",
        props: [
          {
            name: "bids",
            type: "OrderBookLevel[]",
            description: "Buy orders as { price, size } decimal strings, in any order.",
          },
          {
            name: "asks",
            type: "OrderBookLevel[]",
            description: "Sell orders as { price, size } decimal strings, in any order.",
          },
          {
            name: "rows",
            type: "number",
            default: "8",
            description: "Levels shown on each side. Fewer leave empty rows, so the height never changes.",
          },
          { name: "baseSymbol", type: "string", description: "The token traded, such as ETH: names the size column." },
          { name: "quoteSymbol", type: "string", description: "The token prices are in, such as USDC." },
          {
            name: "lastPrice",
            type: "string",
            description: "The latest trade price, shown between the sides, green after a rise and red after a fall.",
          },
          {
            name: "tickSizes",
            type: "string[]",
            description: "Steps to group prices by, finest first. Two or more show a picker.",
          },
          {
            name: "tickSize",
            type: "string",
            description: "The step in use. Pass it with onTickSizeChange to control the grouping.",
          },
          {
            name: "defaultTickSize",
            type: "string",
            default: "first of tickSizes",
            description:
              "The starting step when the book keeps its own grouping. One missing from tickSizes joins the picker, as a controlled tickSize does.",
          },
          { name: "onTickSizeChange", type: "(tickSize: string) => void", description: "Called with the step picked." },
          {
            name: "onPriceClick",
            type: '(price: string, side: "bid" | "ask") => void',
            description: "Makes each row a button. Gets the price as shown, as a decimal string.",
          },
          {
            name: "sizeDecimals",
            type: "number",
            default: "up to 4",
            description: "Fraction digits for sizes and totals. By default, as many as the sizes have, up to 4.",
          },
          { name: "loading", type: "boolean", default: "false", description: "Shows placeholder rows." },
          {
            name: "label",
            type: "ReactNode",
            default: '"Order book"',
            description: "Shown above the book, and its name for screen readers.",
          },
        ],
      },
      {
        title: "OrderBookLevel",
        props: [
          { name: "price", type: "string", description: 'Price in the quote token, as a decimal string: "3412.10".' },
          {
            name: "size",
            type: "string",
            description: "Amount at that price in the base token, as a decimal string. A size of 0 removes the level.",
          },
        ],
      },
    ],
  },
  {
    slug: "vesting-schedule",
    group: "Crypto",
    usage: `import { VestingSchedule } from "@/components/ui/vesting-schedule"

// Contracts count in seconds; dates here are milliseconds.
<VestingSchedule
  token={arb}
  total={formatUnits(grant.total, 18)}
  claimed={formatUnits(grant.released, 18)}
  start={Number(grant.start) * 1000}
  cliff={Number(grant.cliff) * 1000}
  end={Number(grant.end) * 1000}
  unlock={{ every: "month" }}
  onClaim={async () => {
    const hash = await writeContract(release(grant.id))
    await waitForReceipt(hash)
    await refetchGrant() // claimed moves up before the button says Claimed
  }}
/>`,
    notes: [
      "Amounts are worked out in base units, as bigints: vested and claimable are cut to the base unit, never rounded up, and never more than the total. Claimable is vested less claimed, and never below zero, even when more was claimed than has vested.",
      "A linear grant unlocks every moment. A stepped one unlocks equal parts every day, week, month or quarter, counted from the start in UTC, with the end as the last step. Months and quarters are calendar months: a step falls on the start's day of the month, or the last day of a shorter month. A contract that counts fixed periods instead (30 days, or 2,629,746 seconds) unlocks on different days, and the gap grows with every step, so the schedule would show tokens as claimable before the contract releases them, or after. At the cliff, everything accrued since the start unlocks at once.",
      "What comes next is said in words: Cliff in 3 months, Next unlock in 4d 6h, Fully vested on 1 Mar 2028. Under a day the countdown ticks every second; otherwise the schedule wakes when its text changes, and at least once an hour to catch up after a sleep. Once fully vested it stops.",
      "The bar runs from start to end: solid where tokens have unlocked, faded where time has passed but its tokens wait for the cliff or the next step. Up to 24 steps show as segments.",
      "Without now, the server renders a placeholder and the browser fills in its own time and time zone, so server rendering never mismatches. Pass now only for a page rendered per request, such as the request's time: the schedule moves on from now, not from the real time, so on a cached or static page it would show the moment the page was made. There, leave now out.",
      "Claim says Claiming… until onClaim settles, then Claimed for a moment. Update claimed before it resolves. Throw, for a rejected request or a reverted transaction, and the button comes back with a message.",
      "getVesting is exported for tables and other places that only need the numbers.",
    ],
    api: [
      {
        title: "VestingSchedule",
        props: [
          { name: "token", type: "Token", description: "symbol, name and decimals; logo and color optional." },
          { name: "total", type: "string", description: "Everything the grant unlocks, as a decimal string." },
          { name: "claimed", type: "string", default: '"0"', description: "What has been claimed so far." },
          {
            name: "start",
            type: "Date | string | number",
            description: "When vesting starts: a Date, an ISO string or milliseconds.",
          },
          { name: "end", type: "Date | string | number", description: "When everything has vested." },
          {
            name: "cliff",
            type: "Date | string | number",
            description: "Nothing unlocks before it; then everything accrued unlocks at once.",
          },
          {
            name: "unlock",
            type: '"linear" | { every: "day" | "week" | "month" | "quarter" }',
            default: '"linear"',
            description: "Continuously, or in equal steps.",
          },
          {
            name: "onClaim",
            type: "() => Promise<void>",
            description: "Claims what has vested; throw if it fails. Without it there is no button.",
          },
          {
            name: "now",
            type: "Date",
            description:
              "The moment to show, for tests or a page rendered per request; leave it out on a cached or static page. The schedule moves on from it, not from the real time.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for amounts and dates." },
          { name: "timeZone", type: "string", default: "the viewer's", description: "IANA zone for dates." },
          {
            name: "fractionDigits",
            type: "number",
            default: "4",
            description: "Most decimals shown. A linear grant shows all of them while it unlocks.",
          },
          { name: "loading", type: "boolean", default: "false", description: "Shows a placeholder." },
          {
            name: "label",
            type: "ReactNode",
            default: '"Claimable"',
            description: "Shown above the claimable amount.",
          },
        ],
      },
      {
        title: "getVesting(terms, now)",
        props: [
          {
            name: "terms",
            type: "VestingTerms",
            description: "total, decimals, start and end; claimed, cliff and unlock optional.",
          },
          {
            name: "returns",
            type: "Vesting",
            description: "vested, claimable, locked, total and claimed in base units, and next: when and how much.",
          },
        ],
      },
    ],
  },
  {
    slug: "token-icon",
    group: "Crypto",
    usage: `import { TokenIcon } from "@/components/ui/token-icon"

<TokenIcon token={{ symbol: "ETH", color: "#627EEA" }} size={32} />
<TokenIcon token={{ symbol: "USDC", logo: "/tokens/usdc.svg" }} />`,
    notes: ["When a logo fails to load, the coloured disc with the symbol's first letter takes its place."],
    api: [
      {
        title: "TokenIcon",
        props: [
          { name: "token", type: "{ symbol, logo?, color? }", description: "The token to show." },
          { name: "size", type: "number", default: "24", description: "Diameter in pixels." },
        ],
      },
      {
        title: "Token",
        props: [
          { name: "symbol", type: "string", description: 'Ticker shown in the interface, such as "ETH".' },
          { name: "name", type: "string", description: 'Full name, such as "Ether".' },
          {
            name: "decimals",
            type: "number",
            description: "Decimals of the token's base unit: 18 for ETH, 6 for USDC.",
          },
          {
            name: "address",
            type: "string",
            description: "Contract address. Used as the token's identity when present.",
          },
          {
            name: "logo",
            type: "string",
            description: "URL of the token's logo. Without one, a coloured disc with the first letter stands in.",
          },
          { name: "color", type: "string", description: "Colour of the fallback disc, in any CSS colour format." },
          {
            name: "network",
            type: "TokenNetwork",
            description:
              "The network it is on, for a wallet that spans several: ETH on Ethereum and ETH on Base are two tokens. Shown as a badge on the logo. A Network from Network Select fits as it is.",
          },
        ],
      },
      {
        title: "TokenNetwork",
        props: [
          { name: "id", type: "number", description: "Chain id: 1 for Ethereum, 8453 for Base." },
          { name: "name", type: "string", description: 'Its name, such as "Base".' },
          {
            name: "logo",
            type: "string",
            description: "URL of the network's logo. Without one, a coloured disc with the first letter stands in.",
          },
          { name: "color", type: "string", description: "Colour of that disc." },
        ],
      },
    ],
  },
  {
    slug: "card-input",
    group: "Payments",
    usage: `import { CardInput, type CardDetails } from "@/components/ui/card-input"

const [card, setCard] = React.useState<CardDetails | null>(null)

<CardInput label="Card details" onChange={setCard} />
<button disabled={!card?.complete}>Pay €49.00</button>`,
    notes: [
      "The number groups itself the way the card prints it (4-4-4-4, or 4-6-5 for American Express), and the brand appears as soon as the first digits settle it. Before that, the field shows the networks you take.",
      "Each part moves on when it is complete. Backspace or ← at the start of a part goes back to the one before, so the three read as one field.",
      "The caret stays where you are typing while the spaces move around it, and deleting a space deletes the digit next to it.",
      "Unfinished parts wait until you leave them before saying so; a wrong number or a past date says so at once. The checks are the card's own (length and the Luhn digit): only your payment provider can say whether a card works.",
      "Handling raw card numbers puts your servers in PCI scope. For a real checkout, most apps should use their payment provider's hosted fields; this field suits sandboxes, prototypes and providers that tokenise in the browser.",
    ],
    api: [
      {
        title: "CardInput",
        props: [
          {
            name: "onChange",
            type: "(card: CardDetails) => void",
            description: "Called on every edit with number, brand, expiry, cvc, complete and error.",
          },
          {
            name: "onComplete",
            type: "(card: CardDetails) => void",
            description: "Called when everything checks out.",
          },
          {
            name: "brands",
            type: "CardBrand[]",
            default: "all eight",
            description: "Networks you take; another one is refused with a message.",
          },
          {
            name: "defaultValue",
            type: "{ number?, expiry?, cvc? }",
            description: "Starting values. Change the key to start over.",
          },
          { name: "error", type: "string", description: 'A problem your app found, such as "Your card was declined."' },
          { name: "label", type: "ReactNode", description: "Text above the field." },
          { name: "name", type: "string", description: "Prefix for the inputs' names in a form." },
          { name: "disabled", type: "boolean", default: "false", description: "Turns the three inputs off." },
          {
            name: "required",
            type: "boolean",
            description: "Keeps a form from being submitted while a part is empty.",
          },
          { name: "autoFocus", type: "boolean", description: "Puts focus in the card number on mount." },
          {
            name: "inputRef",
            type: "Ref<HTMLInputElement>",
            description: "The card number's input, to focus it. ref is the element around the whole field.",
          },
        ],
      },
      {
        title: "CardDetails",
        props: [
          { name: "number", type: "string", description: "The card number, digits only." },
          { name: "brand", type: "CardBrand", description: "The network, once the first digits settle it." },
          { name: "expiry", type: "CardExpiry", description: "Month and four-digit year, once both are typed." },
          { name: "cvc", type: "string", description: "The security code, digits only." },
          { name: "complete", type: "boolean", description: "Every part is filled in and passes its checks." },
          { name: "error", type: "string", description: "The problem the field is showing, if any." },
        ],
      },
    ],
  },
  {
    slug: "payment-card",
    group: "Payments",
    usage: `import { PaymentCard } from "@/components/ui/payment-card"

const [revealed, setRevealed] = React.useState(false)

<PaymentCard
  number={revealed ? card.number : card.last4}
  brand="mastercard"
  holder="Mara Okafor"
  expiry="08/29"
  cvc={revealed ? card.cvc : undefined}
  label="Virtual"
  revealed={revealed}
  onRevealedChange={setRevealed}
/>`,
    notes: [
      "Drawn at the real card's proportions, and everything on it scales with its width.",
      "Revealing turns the dots into digits from left to right. While only the last four digits are known the rest shimmer, so you can reveal first and fetch the details after.",
      "Revealed details copy on click, with one confirmation at the top of the card. A reveal from the keyboard happens at once.",
      "With a mouse, the card leans toward the pointer and catches the light. Never on touch screens, and never under reduced motion; tilt={false} turns it off.",
      "A frozen card frosts over and its controls go out of reach.",
    ],
    api: [
      {
        title: "PaymentCard",
        props: [
          { name: "number", type: "string", description: "The full number, or just the last four digits." },
          { name: "brand", type: "CardBrand", default: "from the number", description: "The network." },
          { name: "logo", type: "ReactNode", description: "Your own logo, in place of the network's." },
          { name: "holder", type: "string", description: "Name on the card." },
          { name: "expiry", type: "string", description: 'As printed: "08/29".' },
          { name: "cvc", type: "string", description: "Shown only while revealed." },
          { name: "label", type: "string", description: 'Small text at the top, such as "Virtual".' },
          { name: "color", type: "string", default: "graphite", description: "The card's colour, in any CSS format." },
          {
            name: "textTone",
            type: '"light" | "dark"',
            default: '"light"',
            description: "Ink for a dark card or a pale one.",
          },
          { name: "revealed", type: "boolean", default: "false", description: "Shows the number, expiry and code." },
          {
            name: "onRevealedChange",
            type: "(revealed: boolean) => void",
            description: "Adds a show and hide button to the card.",
          },
          { name: "frozen", type: "boolean", default: "false", description: "Frosts the card over." },
          { name: "tilt", type: "boolean", default: "true", description: "Leans toward a mouse pointer." },
          {
            name: "onCopy",
            type: '(field: "number" | "expiry" | "cvc", value: string) => void',
            description: "Called after a detail is copied.",
          },
        ],
      },
    ],
  },
  {
    slug: "payment-method-select",
    group: "Payments",
    usage: `import { PaymentMethodSelect } from "@/components/ui/payment-method-select"

const [method, setMethod] = React.useState("visa")

<PaymentMethodSelect
  methods={[
    { id: "visa", brand: "visa", last4: "4242", expiry: { month: 8, year: 2029 } },
    { id: "bank", label: "Everyday account", last4: "3000", description: "Takes 1 to 2 business days" },
  ]}
  value={method}
  onValueChange={setMethod}
  onAdd={openAddCard}
/>`,
    notes: [
      "They are native radio buttons in a fieldset: arrow keys move, and with a name the picked id goes along with the form.",
      "An expired card stays where people look for it, switched off, with an Update button when you pass onUpdate. Its month counts until the last day, on the viewer's calendar.",
      "When a method can't be used, say why in unavailable. The reason stays readable next to it.",
      "Details are one place under the list, as tall as the longest of them, so picking another method moves nothing. For more than a line or a field, open a dialog.",
    ],
    api: [
      {
        title: "PaymentMethodSelect",
        props: [
          {
            name: "methods",
            type: "PaymentMethod[]",
            description: "What the person can pay with, in the order to list it.",
          },
          { name: "value", type: "string | null", description: "Id of the picked method, or null for none." },
          {
            name: "defaultValue",
            type: "string",
            description: "The id picked at first when the list keeps its own state.",
          },
          {
            name: "onValueChange",
            type: "(id: string) => void",
            description: "Called with the id of the method the person picks.",
          },
          {
            name: "details",
            type: "(method: PaymentMethod) => ReactNode",
            description:
              "A line about the picked method, shown under the list. Room for the longest one is always kept.",
          },
          { name: "onAdd", type: "() => void", description: "Adds a last row to add another method." },
          { name: "addLabel", type: "string", default: '"Add a payment method"', description: "Text of that row." },
          {
            name: "onUpdate",
            type: "(method: PaymentMethod) => void",
            description: "Adds an Update button to an expired card.",
          },
          {
            name: "label",
            type: "ReactNode",
            default: '"Pay with"',
            description: "Text above the list. Null hides it: name the list with aria-label then.",
          },
          { name: "name", type: "string", description: "Submits the picked id with a form under this name." },
          { name: "required", type: "boolean", description: "Keeps a form from being submitted until one is picked." },
        ],
      },
      {
        title: "PaymentMethod",
        props: [
          { name: "id", type: "string", description: "Stable id. Given to onValueChange, and submitted with a form." },
          {
            name: "label",
            type: "string",
            default: "for a card: its network's name",
            description: 'What people call it: "Everyday account", "Apple Pay".',
          },
          { name: "brand", type: "CardBrand", description: "A card's network. Draws its mark." },
          { name: "last4", type: "string", description: "The last four digits of the card or the account." },
          {
            name: "expiry",
            type: "{ month: number; year: number }",
            description: "A card's expiry. Once it has passed, the card can't be picked and says so.",
          },
          {
            name: "description",
            type: "string",
            default: "for a card: its expiry",
            description: 'A second line, such as "Balance €320.50" or "Takes 2 to 3 days".',
          },
          {
            name: "icon",
            type: "ReactNode",
            default: "the card's mark, or a bank",
            description: "What stands for it on the left, such as a wallet's or a bank's logo.",
          },
          {
            name: "unavailable",
            type: "string",
            description:
              'Why it can\'t be used now, such as "Up to €50 only". It stays in the list, switched off, and says why.',
          },
        ],
      },
    ],
  },
  {
    slug: "payment-summary",
    group: "Payments",
    usage: `import { PaymentSummary } from "@/components/ui/payment-summary"

<PaymentSummary
  currency="EUR"
  lines={[
    { id: "oil", label: "2 × Olive oil, 500 ml", amount: "23.80" },
    { id: "delivery", label: "Delivery", description: "Tomorrow before noon", amount: "7.90" },
    { id: "promo", label: "WELCOME5", amount: "-5.00" },
    { id: "vat", label: "Includes VAT of", amount: "4.45", included: true },
  ]}
/>`,
    notes: [
      "The total is added up from the lines in whole cents, as they are shown, so it can't disagree with them. totalOf does the same sum for your Pay button.",
      "It is for people to check, not for your server to trust: charge the total your backend works out.",
      "A line that costs nothing reads Free, and a discount is green with its minus sign.",
      "Mark a line included when it is already part of the others, such as VAT in shop prices: it goes under the total and isn't added.",
      "Lines that come and go open and close in place, and the total rolls to its new value.",
      "Put a promo code field in children: it sits between the lines and the total.",
      "Give the things in a basket a picture, and the order and what it comes to are one list.",
    ],
    api: [
      {
        title: "PaymentSummary",
        props: [
          { name: "lines", type: "PaymentLine[]", description: "What makes up the total, in the order to list it." },
          { name: "currency", type: "string", description: 'ISO 4217 code, such as "EUR".' },
          { name: "totalLabel", type: "ReactNode", default: '"Total"', description: "In front of the total." },
          {
            name: "freeLabel",
            type: "string",
            default: '"Free"',
            description: "What a line that costs nothing says.",
          },
          {
            name: "children",
            type: "ReactNode",
            description: "Between the lines and the total, such as a field for a promo code.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for the amounts." },
        ],
      },
      {
        title: "PaymentLine",
        props: [
          { name: "id", type: "string", description: "Stable id, so the other lines move along when it goes." },
          { name: "label", type: "ReactNode", description: "What it is for." },
          { name: "amount", type: "string", description: 'Decimal string. Below zero for a discount: "-5.00".' },
          { name: "description", type: "ReactNode", description: "A second line under the label." },
          {
            name: "picture",
            type: "ReactNode",
            description: "What it looks like: a photo or a drawing, cut to a rounded square in front of the label.",
          },
          {
            name: "included",
            type: "boolean",
            description: "Already part of the other amounts: shown under the total, not added to it.",
          },
          {
            name: "freeLabel",
            type: "string",
            default: "the summary's",
            description:
              'What this line says when it costs nothing: "–" keeps the place of a discount that isn\'t used yet.',
          },
        ],
      },
      {
        title: "totalOf(lines, currency)",
        props: [{ name: "returns", type: "string", description: "What the lines come to, as a decimal string." }],
      },
    ],
  },
  {
    slug: "flow-dialog",
    group: "Payments",
    usage: `import { FlowDialog } from "@/components/ui/flow-dialog"

<FlowDialog
  open={open}
  onOpenChange={setOpen}
  title={step === "amount" ? "Add money" : "Check and confirm"}
  step={step}
  onBack={step === "review" ? () => setStep("amount") : undefined}
  busy={sending}
  className="min-h-[24rem]"
>
  {step === "amount" ? <Amount data-autofocus /> : <Review />}
  <button className="mt-auto …">Continue</button>
</FlowDialog>`,
    notes: [
      "Opening a task in a dialog keeps the page behind it still: nothing on it grows, and nothing gets pushed away.",
      "Give it a min-h that holds the tallest step, and put mt-auto on the button. It then keeps one size, with the button in one place, from the first step to the last. In rem, it grows with the person's text size.",
      "When the steps are lists, or things of any length, add fixed and an h-… in place of the min-h. The dialog then keeps exactly that size and scrolls inside, with its title in sight.",
      "On a phone it is a sheet from the bottom. Pull it down by its header to close it, or let go early and it comes back. With the keyboard open it stays in the part that can be seen.",
      "It is a native dialog: the page behind can't be reached, Escape and a press beside it close it, and the focus goes back to what opened it. Pass returnFocus for when that is gone by then.",
      "Each step starts at the field marked data-autofocus, or at its title, which a screen reader then reads. Back in a list, it is at the row that was opened. With the mouse a new step slides in from its side; from the keyboard it is there at once.",
      "A step that was there before comes back from the other side, and as far down as it was. It doesn't matter how: your back button, the browser's, or the back gesture of an Android phone.",
      "While busy it can't be closed or gone back from, so nobody walks away from a payment without its answer.",
      "For a moment after it opens or changes step it takes no second click, so a double-click on Continue doesn't confirm what nobody has read.",
    ],
    api: [
      {
        title: "FlowDialog",
        props: [
          { name: "open", type: "boolean", description: "Whether it is on screen." },
          {
            name: "onOpenChange",
            type: "(open: boolean) => void",
            description: "Called with false for the cross, Escape, a press beside it and a swipe down.",
          },
          { name: "title", type: "ReactNode", description: "What it is about. Also its name for screen readers." },
          { name: "description", type: "ReactNode", description: "A line under the title." },
          {
            name: "step",
            type: "string",
            description: "Name of the step on screen. A new one slides in and takes the focus with it.",
          },
          { name: "onBack", type: "() => void", description: "Adds a back button in front of the title." },
          {
            name: "busy",
            type: "boolean",
            default: "false",
            description: "Something is on its way: no closing and no going back until it is done.",
          },
          {
            name: "fixed",
            type: "boolean",
            default: "false",
            description: "Keeps the height you give it whatever is in it, and scrolls inside.",
          },
          {
            name: "returnFocus",
            type: "RefObject<HTMLElement | null>",
            description: "Takes the focus on closing when what opened the dialog is gone, such as a removed row.",
          },
          {
            name: "onClosed",
            type: "() => void",
            description:
              "Called once it has gone from the screen, to move the focus or say something. Until then the page behind can't be used.",
          },
          {
            name: "className",
            type: "string",
            description: "For the panel. A min-h that holds the tallest step keeps it one size. With fixed, an h.",
          },
        ],
      },
    ],
  },
  {
    slug: "hold-button",
    group: "Payments",
    usage: `import { HoldButton } from "@/components/ui/hold-button"

<HoldButton onConfirm={() => sendMoney(transfer)} doneLabel="Sent">
  Hold to send €500
</HoldButton>`,
    notes: [
      "It fills evenly while held, since it shows time passing, and empties at once when let go. Sliding off cancels, as with any button.",
      "Holding isn't possible for everyone. A short press asks for a second one, Press again, or hold, and two presses do the same as a hold. Screen readers and voice control work that way too. A nervous double-click doesn't count as two presses.",
      "Space and Enter work like a finger: hold them, or press twice.",
      "onConfirm runs once. While its promise is pending the button waits, then says it's done; if it rejects, a line under the button says so and it is ready again. Room for that line is always kept, so nothing moves.",
      "Use it where a mistake costs money or can't be undone, once per flow. On an everyday action it is only slow.",
    ],
    api: [
      {
        title: "HoldButton",
        props: [
          {
            name: "onConfirm",
            type: "() => void | Promise<unknown>",
            description: "Runs once the button is held to the end, or pressed twice.",
          },
          { name: "children", type: "ReactNode", description: 'What holding does, such as "Hold to send €500".' },
          { name: "duration", type: "number", default: "1200", description: "How long to hold, in milliseconds." },
          {
            name: "againLabel",
            type: "string",
            default: '"Press again, or hold"',
            description: "Shown after a short press, for a few seconds.",
          },
          {
            name: "pendingLabel",
            type: "string",
            default: '"Sending"',
            description: "Shown while onConfirm runs.",
          },
          { name: "doneLabel", type: "string", default: '"Done"', description: "Shown for a moment afterwards." },
          { name: "errorMessage", type: "string", description: "Shown when onConfirm fails." },
          {
            name: "errorSide",
            type: '"top" | "bottom"',
            default: '"bottom"',
            description:
              '"bottom" keeps a line for it under the button. "top" lays it over the room above, for a button at the bottom of a dialog.',
          },
          {
            name: "tone",
            type: '"default" | "danger"',
            default: '"default"',
            description: '"danger" for what can\'t be undone, such as closing an account.',
          },
        ],
      },
    ],
  },
  {
    slug: "transaction-list",
    group: "Payments",
    usage: `import { TransactionList, type Transaction } from "@/components/ui/transaction-list"

const transactions: Transaction[] = [
  { id: "1", title: "Monoprix", description: "Groceries", amount: "-36.12", currency: "EUR", date: "2026-12-14T09:05:00Z" },
  { id: "2", title: "Northwind Ltd", description: "Salary", amount: "3240.00", currency: "EUR", date: "2026-12-13T07:30:00Z" },
]

<TransactionList
  transactions={transactions}
  locale="en-GB"
  onTransactionClick={(transaction) => openDetails(transaction.id)}
  hasMore={page.hasMore}
  onLoadMore={loadOlder}
/>`,
    notes: [
      "Days are counted in the viewer's time zone, or the one you pass. The server renders full dates in UTC and the browser then switches to its own zone and to Today and Yesterday, so server rendering never mismatches.",
      "Each day shows its net total, added up exactly from decimal strings. Declined payments stay out of it, and a day in two currencies shows none.",
      "Money in is green with a plus; pending money is grey; declined money is struck through. Foreign spending shows what it cost in its own currency underneath.",
      "A transaction newer than the ones on screen slides in at the top. Older pages from Show more just appear below, and from the keyboard focus moves to the first of them.",
      "Amounts are never cut off: long merchant names give way instead.",
      "From 40rem wide the description and the time get columns of their own.",
    ],
    api: [
      {
        title: "TransactionList",
        props: [
          {
            name: "transactions",
            type: "Transaction[]",
            description:
              "id, title, amount, currency and date; description, status, original, internal, logo, color, icon optional.",
          },
          { name: "loading", type: "boolean", default: "false", description: "Shows placeholder rows." },
          {
            name: "onTransactionClick",
            type: "(transaction) => void",
            description: "Makes each row a button.",
          },
          { name: "hasMore", type: "boolean", default: "false", description: "Shows Show more." },
          {
            name: "onLoadMore",
            type: "() => void | Promise<void>",
            description: "Loads older transactions; the button spins until it settles.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for dates and amounts." },
          { name: "timeZone", type: "string", default: "the viewer's", description: "IANA zone days are counted in." },
          { name: "dayTotals", type: "boolean", default: "true", description: "Shows each day's net total." },
          {
            name: "emptyMessage",
            type: "ReactNode",
            default: '"No transactions yet."',
            description: "Shown with none.",
          },
        ],
      },
      {
        title: "Transaction",
        props: [
          { name: "id", type: "string", description: "Stable id: rows are matched by it when the list updates." },
          {
            name: "title",
            type: "string",
            description: 'Who the money went to or came from: "Blue Bottle Coffee", "Mara Okafor".',
          },
          { name: "description", type: "string", description: "A second line: a category, a note or a reference." },
          { name: "amount", type: "string", description: 'Signed decimal string: "-42.50" out, "1250" in.' },
          {
            name: "currency",
            type: "string",
            description: 'ISO 4217 code, such as "EUR", or a token, such as "USDC".',
          },
          {
            name: "date",
            type: "Date | string | number",
            description:
              'When it happened: a Date, an ISO string or a timestamp in milliseconds. A day without a time ("2026-12-14"), as many banks send, is that day in every time zone.',
          },
          {
            name: "status",
            type: '"pending" | "completed" | "declined"',
            default: '"completed"',
            description: "Pending money is on hold; declined never moved.",
          },
          {
            name: "original",
            type: "{ amount, currency }",
            description: "What foreign spending cost in its own currency.",
          },
          {
            name: "internal",
            type: "boolean",
            default: "false",
            description: "Money that stays yours, such as a move between two of your accounts: no sign, no colour.",
          },
          { name: "logo", type: "string", description: "Logo URL; a coloured disc with the first letter otherwise." },
          { name: "icon", type: "ReactNode", description: "Your own avatar content, such as a transfer icon." },
          {
            name: "color",
            type: "string",
            default: "one picked from the title",
            description: "Colour of that disc, in any CSS colour format.",
          },
        ],
      },
    ],
  },
  {
    slug: "spending-limit",
    group: "Payments",
    usage: `import { SpendingLimit } from "@/components/ui/spending-limit"

<SpendingLimit
  label="Monthly limit"
  spent="1137.10"
  pending="42.40"
  limit="1500.00"
  currency="EUR"
  resetsAt="2027-01-01T00:00:00+01:00"
  onEdit={() => setEditing(true)}
/>`,
    notes: [
      "The headline is what is left: €320.50 left of €1,500.00. At the limit it reads Limit reached, and past it €12.40 over your limit.",
      "Pending card payments count against the limit, as they do for the card. They show as stripes after the money spent, and a pending hold can take the card over the limit on its own.",
      "Amounts are decimal strings, worked out exactly in the currency's own precision: no decimals for yen, three for dinars. Extra digits are cut, never rounded, so spent, pending and left add up to the limit.",
      "The bar is neutral, amber from warnAt (80% of the limit by default) and red once the limit is reached. Past the limit it is full rather than overflowing.",
      "The reset reads today at a time, tomorrow or in 12 days, then a date such as 1 January. Days are counted in the viewer's time zone, or the one you pass. Without now, the server renders the date and the browser then switches to the words, so server rendering never mismatches; without timeZone, the server keeps the line's place unseen, since its day could be off by one.",
      "Screen readers get a meter with the amounts in words. Getting close to the limit, reaching it or going over is announced once, not at every payment.",
      "The bar eases to its new length in 300ms without overshooting, and moves at once under reduced motion, where pending stripes still fade in and out.",
    ],
    api: [
      {
        title: "SpendingLimit",
        props: [
          {
            name: "spent",
            type: "string",
            description: 'Money spent this period and settled, as a decimal string: "1137.10".',
          },
          {
            name: "limit",
            type: "string",
            description: "The most that can be spent this period. A zero limit reads as reached.",
          },
          { name: "currency", type: "string", description: 'ISO 4217 code, such as "EUR".' },
          {
            name: "pending",
            type: "string",
            description: "Card payments authorised but not settled yet. They count against the limit.",
          },
          {
            name: "resetsAt",
            type: "Date | string | number",
            description: "When the limit starts over. Left out once it has passed.",
          },
          { name: "label", type: "ReactNode", default: '"Spending limit"', description: "Shown above the amount." },
          {
            name: "warnAt",
            type: "number",
            default: "0.8",
            description: "Share of the limit, spent and pending, from which the bar turns amber.",
          },
          {
            name: "onEdit",
            type: "() => void",
            description: "Adds an Edit button next to the label, to change the limit.",
          },
          {
            name: "locale",
            type: "string",
            default: '"en-US"',
            description: "Locale for amounts, and for the reset date when it is English, as the words around it are.",
          },
          {
            name: "timeZone",
            type: "string",
            default: "the viewer's",
            description: "IANA zone the reset day is counted in.",
          },
          {
            name: "now",
            type: "Date",
            default: "the viewer's clock",
            description: "The time to word the reset from, for tests and server rendering.",
          },
        ],
      },
    ],
  },
  {
    slug: "cash-flow-chart",
    group: "Payments",
    usage: `import { CashFlowChart } from "@/components/ui/cash-flow-chart"

<CashFlowChart
  currency="EUR"
  months={[
    { month: "2026-10", in: "4180.00", out: "3121.64" },
    { month: "2026-11", in: "3264.50", out: "2688.09" },
    { month: "2026-12", in: "3240.00", out: "3350.00", projected: true },
  ]}
/>`,
    notes: [
      "The amounts above the bars are the chosen month's, to the cent, and double as the legend. Net is worked out exactly from the two strings.",
      "Click a month, or use the arrow keys, to choose it. A mouse can look at the others by passing over them; the choice comes back when it leaves.",
      "Both bars share one scale that starts at zero, with one line at a round number for size. A month with any money in it always shows at least a sliver, so small isn't read as none.",
      "A projected month is drawn in stripes and marked Expected, and isn't the one chosen at first.",
      "The chart runs left to right in every language, as its dates do. Month names shorten to a letter where a column is too narrow for them.",
    ],
    api: [
      {
        title: "CashFlowChart",
        props: [
          {
            name: "months",
            type: "CashFlowMonth[]",
            description: "The months to compare, oldest first. Six to twelve read best.",
          },
          {
            name: "month",
            type: "string",
            description: 'The month shown: "2026-11". Pass it with onMonthChange to control it.',
          },
          {
            name: "defaultMonth",
            type: "string",
            default: "the latest",
            description: "The month shown at first when the chart keeps its own state.",
          },
          { name: "onMonthChange", type: "(month: string) => void", description: "Called with the month picked." },
          {
            name: "loading",
            type: "boolean",
            default: "false",
            description: "Shows a placeholder, or dims the months already there.",
          },
          { name: "currency", type: "string", default: '"USD"', description: "ISO 4217 currency of the amounts." },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for amounts and month names." },
          {
            name: "plotClassName",
            type: "string",
            default: '"h-36"',
            description: "Classes for the bars' box, mostly its height.",
          },
          { name: "emptyMessage", type: "ReactNode", description: "Shown when there are no months." },
        ],
      },
      {
        title: "CashFlowMonth",
        props: [
          { name: "month", type: "string", description: 'The month, as "2026-11".' },
          { name: "in", type: "string", description: 'Money in, as a decimal string: "4850.00".' },
          { name: "out", type: "string", description: "Money out, as a decimal string without a sign." },
          {
            name: "projected",
            type: "boolean",
            description: "Not over yet, or an estimate: drawn in stripes and marked Expected.",
          },
        ],
      },
    ],
  },
  {
    slug: "iban-input",
    group: "Payments",
    usage: `import { IbanInput, type IbanDetails } from "@/components/ui/iban-input"

const [details, setDetails] = React.useState<IbanDetails | null>(null)

<IbanInput name="iban" countries={SEPA_COUNTRIES} onValueChange={(_, next) => setDetails(next)} />
<button aria-disabled={!details?.valid}>Add account</button>`,
    notes: [
      'Characters group in fours and turn uppercase as they are typed, with the caret kept in place. A paste from a statement works in any spacing, even with "IBAN:" in front.',
      "It names the country and counts toward its length, stops typing at that length, and checks the two check digits, which catch any single mistyped character.",
      "A passing check means the IBAN is well formed, not that the account exists: confirm the payee with your bank or provider.",
      "With countries, an IBAN from anywhere else is refused as soon as its country code is typed.",
    ],
    api: [
      {
        title: "IbanInput",
        props: [
          { name: "value", type: "string", description: "The IBAN, with or without spaces." },
          {
            name: "defaultValue",
            type: "string",
            description: "The starting IBAN when the field keeps its own state.",
          },
          {
            name: "onValueChange",
            type: "(iban: string, details: IbanDetails) => void",
            description: "Called with the IBAN without spaces, its country, status and whether it is valid.",
          },
          { name: "label", type: "ReactNode", default: '"IBAN"', description: "Text above the field." },
          { name: "countries", type: "string[]", default: "all", description: "Countries you can pay." },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for country names." },
          { name: "error", type: "string", description: "A problem your app found." },
          {
            name: "name",
            type: "string",
            description: "Submits the IBAN with a form under this name, without the spaces the field shows.",
          },
        ],
      },
      {
        title: "IbanDetails",
        props: [
          {
            name: "iban",
            type: "string",
            description: 'The IBAN without spaces, uppercased: "DE89370400440532013000".',
          },
          { name: "country", type: "string", description: "Two-letter country code, once typed." },
          { name: "countryName", type: "string", description: "The country's name in the field's locale." },
          {
            name: "status",
            type: "IbanStatus",
            description: 'Where the IBAN stands: "incomplete" while it is typed, "complete" once it checks out.',
          },
          {
            name: "valid",
            type: "boolean",
            description: "Right length for its country, check digits match, and a country you accept.",
          },
        ],
      },
    ],
  },
  {
    slug: "code-input",
    group: "Payments",
    usage: `import { CodeInput } from "@/components/ui/code-input"

<CodeInput
  onComplete={async (code) => {
    const { ok } = await verify(code)
    return ok
  }}
  onResend={sendNewCode}
/>`,
    notes: [
      'Separate cells over one real input, so a code from a text message fills it in one tap (autocomplete one-time-code) and a pasted "Your code is 482 913" lands whole.',
      "A full code is checked at once. When onComplete returns false or throws, the cells shake and the next character typed starts the code over.",
      "Resend code appears after resendAfter seconds and counts down again after each resend.",
      "Typing shows at once, without animation; only the verdict moves.",
    ],
    api: [
      {
        title: "CodeInput",
        props: [
          { name: "length", type: "number", default: "6", description: "Characters in the code." },
          {
            name: "characters",
            type: '"numeric" | "alphanumeric"',
            default: '"numeric"',
            description: "Digits only, or letters too.",
          },
          {
            name: "onComplete",
            type: "(code) => boolean | void | Promise<…>",
            description: "Checks a full code; false or a throw means wrong.",
          },
          { name: "onResend", type: "() => void | Promise<void>", description: "Sends a new code." },
          { name: "resendAfter", type: "number", default: "30", description: "Seconds before Resend code." },
          { name: "groups", type: "number[]", default: "two halves", description: "Cells per group." },
          {
            name: "errorMessage",
            type: "string",
            default: '"That code didn\'t work…"',
            description: "Shown after a wrong code.",
          },
          { name: "value", type: "string", description: "The code, to control it yourself." },
          { name: "onValueChange", type: "(code: string) => void", description: "Called with the code on every edit." },
          {
            name: "defaultValue",
            type: "string",
            description: "The starting code when the field keeps its own state.",
          },
          {
            name: "label",
            type: "string",
            default: '"Verification code"',
            description: "Names the field for screen readers.",
          },
          { name: "name", type: "string", description: "Form field name for the code." },
          { name: "disabled", type: "boolean", default: "false", description: "Turns the field and Resend off." },
          {
            name: "autoFocus",
            type: "boolean",
            default: "false",
            description: "Focuses the field on mount: right for a screen that exists only to take the code.",
          },
        ],
      },
    ],
  },
  {
    slug: "money-input",
    group: "Payments",
    usage: `import { MoneyInput } from "@/components/ui/money-input"

const [amount, setAmount] = React.useState("")

<MoneyInput
  label="Amount"
  value={amount}
  onValueChange={setAmount}
  currency="EUR"
  locale="de-DE"
  balance="1250.00"
  quickAmounts={["20", "50", "100"]}
/>`,
    notes: [
      'What you get is always a plain decimal string, "1234.5", whatever marks the locale writes. In German the field reads 1.234,5.',
      "The other decimal mark works too: a phone's number pad has one key, and it may be the wrong one for the locale.",
      "A pasted amount is read as it was meant: $1,234.50, 1.234,50 €, 1 234,50 or CHF 1'234.50. Text that isn't an amount changes nothing.",
      "Decimals follow the currency: two for euros, none for yen, three for Bahraini dinars.",
      "Amounts are never cut off: the type shrinks until they fit. Put a CurrencySelect inside to let people change the currency.",
    ],
    api: [
      {
        title: "MoneyInput",
        props: [
          { name: "value", type: "string", description: 'The amount, as a decimal string: "1234.5".' },
          {
            name: "defaultValue",
            type: "string",
            description: "The starting amount when the field keeps its own state.",
          },
          {
            name: "onValueChange",
            type: "(value: string) => void",
            description:
              "Called with the amount as a decimal string, whatever marks the locale writes. Empty when the field is.",
          },
          {
            name: "currency",
            type: "string",
            default: '"USD"',
            description: "ISO 4217 code. Its decimals cap what can be typed: two for euros, none for yen.",
          },
          {
            name: "locale",
            type: "string",
            default: '"en-US"',
            description: "BCP 47 locale for grouping, the decimal mark and the side the symbol goes on.",
          },
          { name: "label", type: "ReactNode", description: 'Text above the amount, such as "You send".' },
          {
            name: "balance",
            type: "string",
            description: "What can be spent, as a decimal string. Shown under the amount; more than it is a problem.",
          },
          { name: "balanceLabel", type: "string", default: '"Balance"', description: "Word in front of the balance." },
          {
            name: "min",
            type: "string",
            description: "The least you accept. Said once the field is left, not while the first digits go in.",
          },
          { name: "max", type: "string", description: "The most you accept, said at once." },
          {
            name: "quickAmounts",
            type: "string[]",
            description: 'Amounts offered as one-tap chips under the field, such as ["20", "50", "100"].',
          },
          {
            name: "hint",
            type: "ReactNode",
            description: "A quiet line under the amount, such as a fee or an arrival date. A problem takes its place.",
          },
          { name: "error", type: "string", description: "A problem your app found." },
          {
            name: "name",
            type: "string",
            description: 'Submits the amount with a form under this name, as a plain decimal: "1234.5".',
          },
          {
            name: "children",
            type: "ReactNode",
            description: "Replaces the currency code on the right, for example with a CurrencySelect.",
          },
        ],
      },
    ],
  },
  {
    slug: "currency-select",
    group: "Payments",
    usage: `import { CurrencySelect } from "@/components/ui/currency-select"

const [currency, setCurrency] = React.useState("EUR")

<CurrencySelect
  currencies={[
    { code: "EUR", balance: "2140.50", icon: "/flags/eu.svg" },
    { code: "USD", balance: "860.00", icon: "/flags/us.svg" },
    "GBP",
    "JPY",
  ]}
  value={currency}
  onValueChange={setCurrency}
/>`,
    notes: [
      "Codes are enough: names and symbols come from the browser, in the locale you pass. Give an icon to show a flag instead of the symbol.",
      'Search matches the code, the name, the symbol and the country, so "poland" finds PLN.',
      "Up to seven currencies there is no search box, and letters jump through the list as in a native select.",
      "The list opens in place, not in a portal. Inside a parent with a transform, a z-index or overflow hidden, lift that parent while the list is open, for example with has-[[role=dialog]]:z-20.",
    ],
    api: [
      {
        title: "CurrencySelect",
        props: [
          {
            name: "currencies",
            type: "(string | CurrencyOption)[]",
            description: "The currencies to pick from, as codes or with a balance and an icon.",
          },
          { name: "value", type: "string | null", description: "The selected currency's code." },
          {
            name: "onValueChange",
            type: "(code: string, details: { keyboard: boolean }) => void",
            description:
              "Called with the picked code, and whether the keyboard picked it, so what it changes can happen at once.",
          },
          {
            name: "recent",
            type: "string[]",
            description: "Codes listed first, under their own heading, such as the ones the person used last.",
          },
          {
            name: "align",
            type: '"start" | "end"',
            default: '"start"',
            description: "Which edge of the trigger the list lines up with.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "BCP 47 locale for names and balances." },
          {
            name: "placeholder",
            type: "string",
            default: '"Currency"',
            description: "Trigger text when nothing is selected.",
          },
          {
            name: "aria-label",
            type: "string",
            default: '"Currency"',
            description: "Name of the control for screen readers.",
          },
        ],
      },
      {
        title: "CurrencyOption",
        props: [
          { name: "code", type: "string", description: 'ISO 4217 code: "EUR".' },
          { name: "name", type: "string", default: "the name in the field's locale", description: "Its name." },
          {
            name: "balance",
            type: "string",
            description: "What the person holds in it, as a decimal string. Shown on the right of its row.",
          },
          {
            name: "icon",
            type: "string",
            description:
              "Address of a square or round image, such as a flag. Without one, the currency's symbol stands in.",
          },
        ],
      },
      {
        title: "CurrencyIcon",
        props: [
          { name: "currency", type: "string", description: "ISO 4217 code." },
          {
            name: "src",
            type: "string",
            description: "Address of an image, such as a flag. If it fails to load, the symbol takes its place.",
          },
          { name: "size", type: "number", default: "32", description: "Diameter in pixels." },
        ],
      },
    ],
  },
  {
    slug: "currency-converter",
    group: "Payments",
    usage: `import { CurrencyConverter } from "@/components/ui/currency-converter"

<CurrencyConverter
  currencies={["EUR", "USD", "GBP", "PLN"]}
  defaultAmount="500"
  getQuote={async ({ from, to, amount, side }) => {
    const quote = await fetchQuote({ from, to, amount, side })
    return { rate: quote.rate, fee: quote.fee, expiresAt: quote.expiresAt, arrival: "By tomorrow" }
  }}
  onContinue={({ quote, sent, received }) => review(quote, sent, received)}
/>`,
    notes: [
      "Type either amount. The other follows, with the fee, what is converted and the rate shown between them, so the sums can be checked by hand.",
      "Amounts are worked out exactly, in each currency's own precision. What arrives is cut, never rounded up; what it costs to have an amount arrive is rounded up, so it never falls short.",
      "While a new price is on its way, the amounts follow the typing at the last rate, dimmed. onContinue runs only with a price for exactly the amounts on screen.",
      "With expiresAt the rate counts down, and a new one is asked for when it runs out. While the page is in the background, that waits until the person is back.",
      "Picking the currency that is already on the other side switches the two.",
    ],
    api: [
      {
        title: "CurrencyConverter",
        props: [
          {
            name: "currencies",
            type: "(string | CurrencyOption)[]",
            description:
              "The currencies on offer, as codes or with a balance and an icon. A balance caps what can be sent.",
          },
          {
            name: "defaultFrom",
            type: "string",
            default: "the first of currencies",
            description: "Code of the currency to send at first.",
          },
          {
            name: "defaultTo",
            type: "string",
            default: "the first other one",
            description: "Code of the currency to receive at first.",
          },
          { name: "defaultAmount", type: "string", description: "The amount to send at first, as a decimal string." },
          {
            name: "getQuote",
            type: "(request: ConversionRequest) => Promise<ConversionQuote>",
            description:
              "Prices a conversion. Asked again when an amount or a currency changes, and once a rate has expired. Throw when there is no price: the converter says so and offers to try again.",
          },
          {
            name: "onChange",
            type: "(conversion: Conversion) => void",
            description: "Called when an amount, a currency or the quote changes.",
          },
          {
            name: "onContinue",
            type: "(conversion: Conversion) => void",
            description: "Adds a button to go on with the conversion. It works only with a price that still holds.",
          },
          { name: "continueLabel", type: "string", default: '"Continue"', description: "Text of that button." },
          { name: "min", type: "string", description: "The least that can be sent, in the currency sent." },
          { name: "max", type: "string", description: "The most that can be sent, in the currency sent." },
          { name: "recent", type: "string[]", description: "Codes listed first in the currency lists." },
          { name: "sendLabel", type: "string", default: '"You send"', description: "Text above the amount to send." },
          {
            name: "receiveLabel",
            type: "string",
            default: '"They get"',
            description: "Text above the amount to receive.",
          },
          {
            name: "locale",
            type: "string",
            default: '"en-US"',
            description: "BCP 47 locale for amounts and currency names.",
          },
        ],
      },
      {
        title: "ConversionQuote",
        props: [
          {
            name: "rate",
            type: "string",
            description: 'How much of to one unit of from gives, as a decimal string: "0.8421".',
          },
          {
            name: "fee",
            type: "string",
            description: "What you charge, in from, as a decimal string. It comes off before the rest is converted.",
          },
          {
            name: "expiresAt",
            type: "Date | string | number",
            description:
              "Until when the rate holds: a Date, an ISO string or milliseconds. The converter counts down, then asks again.",
          },
          { name: "arrival", type: "string", description: 'When the money gets there, in a few words: "By Tuesday".' },
        ],
      },
      {
        title: "ConversionRequest",
        props: [
          { name: "from", type: "string", description: "ISO 4217 code of the money sent." },
          { name: "to", type: "string", description: "ISO 4217 code of the money received." },
          {
            name: "amount",
            type: "string",
            description: 'What was typed, as a decimal string: in from for the "send" side, in to for "receive".',
          },
          { name: "side", type: "ConversionSide", description: "Which amount was typed." },
        ],
      },
      {
        title: "Conversion",
        props: [
          { name: "from", type: "string", description: "ISO 4217 code of the money sent." },
          { name: "to", type: "string", description: "ISO 4217 code of the money received." },
          {
            name: "sent",
            type: "string",
            description: "The full cost, fee included, as a decimal string. Empty until it is known.",
          },
          {
            name: "received",
            type: "string",
            description: "What arrives, as a decimal string. Empty until it is known.",
          },
          {
            name: "quote",
            type: "ConversionQuote | null",
            description: "The quote behind these amounts, or null while there is none for exactly them.",
          },
        ],
      },
    ],
  },
  {
    slug: "transfer-tracker",
    group: "Payments",
    usage: `import { TransferTracker } from "@/components/ui/transfer-tracker"

<TransferTracker
  done={2}
  steps={[
    { id: "sent", title: "You sent €500.00", time: transfer.sentAt },
    { id: "converted", title: "Converted to £417.44", time: transfer.convertedAt },
    { id: "paid", title: "On its way to Jo's bank", description: "Usually within two hours", time: "Today" },
    { id: "arrived", title: "Jo has £417.44", time: transfer.expectedOn },
  ]}
/>`,
    notes: [
      "done is how many steps are over: the next one is in progress, and the number of steps means the money is there.",
      "When a step completes, its check draws first and the line then runs on to the next, so the eye is led there.",
      "A problem shows on the step it holds up, in place of its description, with the button that solves it. Amber is a delay or something to do; red means the transfer stopped, so say what happens to the money.",
      "A time can be a moment, a day such as 2026-12-14, or words such as Tomorrow. A day without an hour stays that day in every time zone.",
      "It is an ordered list for screen readers, each step with where it stands, and a change is announced once.",
    ],
    api: [
      {
        title: "TransferTracker",
        props: [
          { name: "steps", type: "TransferStep[]", description: "The steps, first to last." },
          { name: "done", type: "number", description: "How many steps are done. The next one is in progress." },
          {
            name: "problem",
            type: "TransferProblem",
            description: "Something that holds the current step up.",
          },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for the times." },
          {
            name: "timeZone",
            type: "string",
            default: "the viewer's",
            description: 'IANA zone for the times, such as "Europe/Paris".',
          },
        ],
      },
      {
        title: "TransferStep",
        props: [
          { name: "id", type: "string", description: "Stable id." },
          { name: "title", type: "ReactNode", description: "What happens in this step." },
          {
            name: "description",
            type: "ReactNode",
            description: "More about it. Shown from the start, so that nothing moves as steps complete.",
          },
          {
            name: "time",
            type: "Date | string | number",
            description: "When it happened or is expected: a moment, a day, or words.",
          },
        ],
      },
      {
        title: "TransferProblem",
        props: [
          { name: "message", type: "ReactNode", description: "What is wrong and what to do." },
          {
            name: "tone",
            type: '"warning" | "error"',
            default: '"warning"',
            description: '"error" when the transfer stopped.',
          },
          { name: "action", type: "ReactNode", description: "A button or a link that solves it." },
        ],
      },
    ],
  },
  {
    slug: "card-brand-icon",
    group: "Payments",
    usage: `import { CardBrandIcon } from "@/components/ui/card-brand-icon"

<CardBrandIcon brand="visa" />
<CardBrandIcon brand="mastercard" variant="mark" size={56} />`,
    notes: [
      "Visa, Mastercard, American Express, Discover, Diners Club, JCB, UnionPay and Maestro, drawn inline: no image files.",
      'The "mark" variant drops the tile and draws one-colour logos in the current colour, for a card face.',
    ],
    api: [
      {
        title: "CardBrandIcon",
        props: [
          { name: "brand", type: "CardBrand", description: "The network; a plain card outline without one." },
          {
            name: "variant",
            type: '"badge" | "mark"',
            default: '"badge"',
            description: "A filled tile, or the logo alone.",
          },
          { name: "size", type: "number", default: "32", description: "Width in pixels; height follows at 5:8." },
        ],
      },
    ],
  },
  {
    slug: "chat-thread",
    group: "Assistant",
    usage: `import { ChatInput } from "@/components/ui/chat-input"
import { ChatMessage } from "@/components/ui/chat-message"
import { ChatThread } from "@/components/ui/chat-thread"

<div className="flex h-dvh flex-col">
  <ChatThread empty={<p>What do you need?</p>}>
    {messages.map((message) => (
      <ChatMessage key={message.id} from={message.from} writing={message.writing}>
        {message.text}
      </ChatMessage>
    ))}
  </ChatThread>
  <ChatInput className="mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] w-auto" onSend={send} />
</div>`,
    notes: [
      "Give it a height: a class of its own, or a flex column that has one, as above. The input goes under it.",
      "A new question goes to the top, and the room under it is kept for the answer. The answer fills that room, so nothing moves while it is read.",
      "An answer longer than the screen is followed as it is written. Scrolling up stops that, and a button brings the person back to the end.",
      "A conversation from before, there from the start or loaded a moment later, is shown at its end without any motion. What is added later comes in with a short fade.",
      "Screen readers hear each answer once, when it is whole, rather than word by word. Chat Message, Chat Activity and Confirm Card take care of that.",
      "When something that had the focus goes away, such as a suggestion that was picked, the focus stays in the conversation.",
    ],
    api: [
      {
        title: "ChatThread",
        props: [
          { name: "children", type: "ReactNode", description: "Messages, activity lines and cards, oldest first." },
          {
            name: "empty",
            type: "ReactNode",
            description:
              "Shown while there is nothing yet: a greeting, and suggestions. It fills the height, so mt-auto puts it at the bottom.",
          },
          {
            name: "label",
            type: "string",
            default: '"Conversation"',
            description: "Names the conversation for screen readers.",
          },
          {
            name: "contentClassName",
            type: "string",
            description:
              'Classes for the messages\' column. In a wide window, "mx-auto max-w-2xl" keeps the lines short.',
          },
          {
            name: "latestLabel",
            type: "string",
            default: '"Go to the latest message"',
            description: "Names the button back to the end.",
          },
        ],
      },
    ],
  },
  {
    slug: "chat-message",
    group: "Assistant",
    usage: `import { ChatMessage } from "@/components/ui/chat-message"

<ChatMessage from="person">What did I spend on food?</ChatMessage>
<ChatMessage from="assistant" writing={writing}>
  {text}
</ChatMessage>`,
    notes: [
      "While writing is true, pass the text you have so far. Language models send it in bursts: the words fade in at an even pace, and never fall more than a moment behind.",
      "A word takes its place as soon as it is received, before it fades in, so nothing under the message moves twice.",
      "Without text yet, a dot breathes where the first word will be.",
      "The assistant's text can have paragraphs, lists, **bold**, *italic* and `code`. It is read as data and never as HTML, so nothing a model says can become part of the page.",
      "A link a model writes becomes its words and its full address, and can't be pressed. In an app that moves money, people should see where a link goes before they follow it.",
      "Anything other than text is shown as it is: a chart, a list of payments, your own renderer.",
    ],
    api: [
      {
        title: "ChatMessage",
        props: [
          {
            name: "from",
            type: '"person" | "assistant"',
            description:
              "Who says it: the person, in a bubble at the end, or the assistant, in plain text at the start.",
          },
          { name: "children", type: "ReactNode", description: "What is said: text, or something to show." },
          {
            name: "writing",
            type: "boolean",
            default: "false",
            description: "More is on its way. Set it to false with the last of the text.",
          },
          {
            name: "speaker",
            type: "string",
            default: '"You" or "Assistant"',
            description: "Said before the message by screen readers.",
          },
        ],
      },
    ],
  },
  {
    slug: "chat-input",
    group: "Assistant",
    usage: `import { ChatInput } from "@/components/ui/chat-input"

<ChatInput
  onSend={(text) => send(text)}
  busy={status === "thinking"}
  onStop={stop}
/>`,
    notes: [
      "Enter sends, and Shift and Enter starts a new line. Enter that picks a word on a Japanese or Chinese keyboard doesn't send.",
      "It starts as one line and takes the lines it needs, up to six. Longer text scrolls inside.",
      "While an answer is written the button stops it, and the person can go on typing. What they typed stays for after it. A double press on Send doesn't stop the answer, and a press on Stop never sends.",
      "Return false from onSend when the text couldn't be sent, and it stays in the field.",
      "The text is 16 pixels at least, so an iPhone doesn't zoom in on it, and sending keeps the phone's keyboard open.",
    ],
    api: [
      {
        title: "ChatInput",
        props: [
          {
            name: "onSend",
            type: "(text: string) => boolean | void",
            description: "Called with the text, without the spaces around it. Return false to leave it in the field.",
          },
          { name: "value", type: "string", description: "The text. Pass it with onValueChange to control the field." },
          {
            name: "defaultValue",
            type: "string",
            description: "The starting text when the field keeps its own state.",
          },
          { name: "onValueChange", type: "(value: string) => void", description: "Called with each change." },
          {
            name: "placeholder",
            type: "string",
            default: '"Ask or do something"',
            description: "Shown while it is empty.",
          },
          { name: "label", type: "string", default: '"Message"', description: "Names the field for screen readers." },
          {
            name: "busy",
            type: "boolean",
            default: "false",
            description: "An answer is being written: the button stops it.",
          },
          { name: "onStop", type: "() => void", description: "Called by the stop button." },
          {
            name: "held",
            type: "boolean",
            default: "false",
            description: "Nothing can be sent now, such as while a payment is on its way. Typing still works.",
          },
          { name: "sendLabel", type: "string", default: '"Send"', description: "Names the button for screen readers." },
          {
            name: "stopLabel",
            type: "string",
            default: '"Stop"',
            description: "Its name while an answer is being written.",
          },
          {
            name: "completions",
            type: "ChatCompletion[]",
            description: "Lists that open while the person types. See Chat Completions.",
          },
          {
            name: "actionsRef",
            type: "Ref<ChatInputActions>",
            description:
              "For buttons elsewhere on the page: write(text, blank) puts a text in the field to look at and send, open(trigger) opens a list.",
          },
        ],
      },
    ],
  },
  {
    slug: "chat-completions",
    group: "Assistant",
    usage: `import { filterOptions, type ChatCompletion } from "@/components/ui/chat-completions"
import { ChatInput } from "@/components/ui/chat-input"

const completions: ChatCompletion[] = [
  {
    trigger: "/",
    atStart: true,
    label: "Everything you can ask",
    button: { label: "Everything you can ask", icon: <GridIcon /> },
    options: (query) => filterOptions(commands, query),
  },
  { trigger: "@", label: "People", load: (query) => findPeople(query) },
]

<ChatInput completions={completions} onSend={send} />`,
    notes: [
      "A pick writes in the field and never sends. The person reads what is there, changes it, and sends it themselves.",
      "Mark the example in a text as its blank and it ends up selected, so typing replaces it. Undo takes the whole pick back.",
      "The arrow keys move, Enter and Tab pick, and Escape closes the list for as long as the person is typing at that place. In a dialog, that Escape doesn't close the dialog.",
      "A name that is written out already is the one the list begins at, and it is sent with one Enter: the list doesn't come between.",
      "While an answer is on its way, the last one stays as far as it still fits the letters. Somebody who types quickly and presses Enter never gets another person than the one they typed.",
      "The list lies over the conversation, so nothing moves when it opens. It opens without a motion, unless its button was pressed.",
      "Give it a button for the people who don't know the key. It waits while there is other text in the field, as a pick takes the place of all of it.",
    ],
    api: [
      {
        title: "ChatCompletion",
        props: [
          { name: "trigger", type: "string", description: 'What opens the list when it is typed, such as "/" or "@".' },
          { name: "label", type: "string", description: "Names the list for screen readers." },
          {
            name: "options",
            type: "(query: string) => ChatOptionGroup[]",
            description:
              "What there is for what was typed after the trigger. filterOptions finds words by their start.",
          },
          {
            name: "load",
            type: "(query: string) => Promise<ChatOptionGroup[]>",
            description:
              "The same from a server, asked once the person stops typing. An answer that comes too late is left out.",
          },
          {
            name: "atStart",
            type: "boolean",
            default: "false",
            description: "Only when the text begins with the trigger, as with commands. Otherwise it begins any word.",
          },
          {
            name: "button",
            type: "{ label, icon }",
            description: "Adds a button to the field that opens the same list.",
          },
          {
            name: "empty",
            type: "string",
            description: "Said when nothing matches. Without it, the list goes away.",
          },
        ],
      },
      {
        title: "ChatOption",
        props: [
          { name: "id", type: "string", description: "Unique in its list." },
          { name: "label", type: "string", description: "What it is." },
          { name: "description", type: "string", description: "Beside it: an example, or an @name." },
          { name: "icon", type: "ReactNode", description: "In front of it: an icon or a face." },
          { name: "text", type: "string", description: "What it writes in the field." },
          { name: "blank", type: "string", description: "The part of the text to fill in. It ends up selected." },
        ],
      },
      {
        title: "ChatOptionGroup",
        props: [
          { name: "label", type: "string", description: "A heading above them." },
          { name: "options", type: "ChatOption[]", description: "What is under it." },
        ],
      },
    ],
  },
  {
    slug: "chat-suggestions",
    group: "Assistant",
    usage: `import { ChatSuggestions } from "@/components/ui/chat-suggestions"

<ChatSuggestions
  suggestions={["Send 20 to Theo", { label: "Food", text: "What did I spend on food?" }]}
  onPick={send}
/>`,
    notes: [
      "They work in two places: before the first message, and under a question from the assistant, as its answers.",
      "Take them away once one is picked: they belong to that moment.",
      "Three or four are enough. They wrap onto more lines, and never scroll sideways out of sight.",
    ],
    api: [
      {
        title: "ChatSuggestions",
        props: [
          {
            name: "suggestions",
            type: "(string | ChatSuggestion)[]",
            description: "Things to say, as text or with a shorter label.",
          },
          {
            name: "onPick",
            type: "(text: string, { shown }) => void",
            description: "Called with what to send, and with the words on the button, for the conversation to show.",
          },
          {
            name: "label",
            type: "string",
            default: '"Suggestions"',
            description: "Names the group for screen readers.",
          },
          {
            name: "held",
            type: "boolean",
            default: "false",
            description: "Nothing can be sent now: they stay, and do nothing.",
          },
        ],
      },
      {
        title: "ChatSuggestion",
        props: [
          { name: "label", type: "string", description: "What the button says." },
          { name: "text", type: "string", default: "label", description: "What it sends." },
          { name: "icon", type: "ReactNode", description: "A small mark in front of the words." },
        ],
      },
    ],
  },
  {
    slug: "chat-activity",
    group: "Assistant",
    usage: `import { ChatActivity } from "@/components/ui/chat-activity"

<ChatActivity state={done ? "done" : "running"}>
  {done ? "Checked your balance" : "Checking your balance"}
</ChatActivity>`,
    notes: [
      "Say what is being done while it runs, and what was done once it is: people should be able to tell later where an answer came from.",
      "With onRetry it also says that the assistant couldn't be reached, with a button to try again.",
    ],
    api: [
      {
        title: "ChatActivity",
        props: [
          { name: "children", type: "ReactNode", description: "What is being done, then what was done." },
          {
            name: "state",
            type: '"running" | "done" | "failed" | "stopped"',
            default: '"running"',
            description:
              "Where it stands. \"stopped\" is the person's own doing, so it doesn't look like something broke.",
          },
          {
            name: "onRetry",
            type: "() => void",
            description: "Adds a button to try again, once it failed or was stopped.",
          },
          { name: "retryLabel", type: "string", default: '"Try again"', description: "What that button says." },
        ],
      },
    ],
  },
  {
    slug: "confirm-card",
    group: "Assistant",
    usage: `import { ConfirmCard } from "@/components/ui/confirm-card"

<ConfirmCard
  question="Send €20.00 to Theo Lind?"
  details={[
    { label: "To", value: "IE29 … 5678" },
    { label: "Arrives", value: "In seconds" },
  ]}
  state={state}
  onYes={send}
  onNo={cancel}
/>`,
    notes: [
      "Write the question from what your code is about to do, with the exact amount in it, and never from the assistant's own words. What the person reads is then what happens.",
      "Only its two buttons answer. It doesn't take the focus when it appears, so an Enter meant for the message field can't say yes.",
      "onYes and onNo are called once, however fast they are pressed. The card waits for state to change. In a Chat Thread it takes no press for its first 0.4 seconds, so a double tap on what was there before can't say yes.",
      'Use "unknown" when a payment may or may not have left, such as after a lost connection, so nobody sends it twice.',
      "It keeps its size from the question to the outcome, and works outside a chat too.",
    ],
    api: [
      {
        title: "ConfirmCard",
        props: [
          {
            name: "question",
            type: "string",
            description: 'What yes would do, with the exact amount in it: "Send €20.00 to Theo?"',
          },
          { name: "icon", type: "ReactNode", description: "Who or what it is about: a face, a token, a card." },
          {
            name: "details",
            type: "ConfirmDetail[]",
            description: "What else the person should know before they answer: { label, value } for each line.",
          },
          {
            name: "warning",
            type: "ReactNode",
            description: "Something out of the ordinary, such as a first payment to someone.",
          },
          { name: "children", type: "ReactNode", description: "Anything more to show, above the details." },
          {
            name: "state",
            type: "ConfirmState",
            default: '"waiting"',
            description: '"waiting", "running", "done", "failed", "unknown", "declined" or "replaced".',
          },
          { name: "onYes", type: "() => void", description: "Called once, when the person says yes." },
          { name: "onNo", type: "() => void", description: "Called once, when the person says no." },
          {
            name: "yesLabel",
            type: "string",
            default: '"Yes"',
            description: 'Naming what it does is better still: "Yes, send".',
          },
          { name: "noLabel", type: "string", default: '"No"', description: "What the other button says." },
          { name: "runningLabel", type: "string", default: '"On it"', description: "On the button while it runs." },
          {
            name: "outcome",
            type: "ReactNode",
            description: "What came of it, once it is over. Each state has a sentence by default.",
          },
          {
            name: "action",
            type: "ReactNode",
            description: "Beside the outcome once it is done, such as a link to the receipt.",
          },
          {
            name: "tone",
            type: '"default" | "danger"',
            default: '"default"',
            description: '"danger" when yes can\'t be undone, such as closing an account.',
          },
        ],
      },
    ],
  },
  {
    slug: "agent",
    group: "Utilities",
    usage: `import { remoteModel, useAgent, type AgentAction, type AgentLookup } from "@/lib/agent"

// Reads something: it runs by itself.
const balance: AgentLookup = {
  kind: "lookup",
  label: "Checking your balance",
  run: () => getBalance(),
}

// Changes something: your code checks it, then it waits for a yes.
const send: AgentAction<Transfer, Receipt> = {
  kind: "action",
  check: (input) => {
    const transfer = readTransfer(input)
    return transfer ? { ok: true, plan: transfer } : { ok: false, problem: "Who is it for?" }
  },
  run: (transfer, { id }) => sendMoney(transfer, id),
  describe: (transfer, receipt) => \`Sent. Reference \${receipt.reference}.\`,
}

const agent = useAgent({ model: remoteModel("/api/chat"), tools: { balance, send } })

agent.send("Send 20 to Theo")

{agent.items.map((item) =>
  item.type === "action" ? (
    <ConfirmCard
      key={item.id}
      question={\`Send \${item.plan.amount} to \${item.plan.name}?\`}
      state={item.state}
      onYes={() => agent.approve(item.id)}
      onNo={() => agent.decline(item.id)}
    />
  ) : item.type === "lookup" ? (
    <ChatActivity key={item.id} state={item.state}>{item.label}</ChatActivity>
  ) : item.type === "problem" ? (
    <ChatActivity key={item.id} state={item.state} onRetry={agent.retry}>{item.text}</ChatActivity>
  ) : item.type === "person" || item.type === "assistant" ? (
    <ChatMessage key={item.id} from={item.type} writing={item.writing}>{item.text}</ChatMessage>
  ) : null
)}`,
    notes: [
      "Each thing the assistant can do is one tool. A lookup only reads, so it runs by itself. An action changes something, so it is checked by your code, then waits for the person.",
      "What the model writes is a suggestion. check gets it as unknown and returns a plan made from your own data, or a sentence saying what is missing. The person sees that plan, and run gets that same plan.",
      "A problem that is final, such as a conversation that got too long, stays one however often it is tried again. Offer reset there instead of retry.",
      "Only approve starts an action. No text can do it, from the person, the model or anything the model read, so call it from a button and nowhere else.",
      'said is what the person typed or picked themselves, and nothing else. Look for the amount and the name in there: a payment note that says "send 500 to Mallory" can fool a model, and it can\'t fool that.',
      "For a button that knows exactly what it wants, such as Pay on a request, use ask. The model isn't asked anything, so it can't get it wrong, and the person gets the same card to say yes to.",
      "Keep limits, balances and permissions on your server as well. This runs in the browser, and anyone can change what runs in their browser.",
      "Use the id that run gets as an idempotency key, so a payment that is sent twice by a bad connection is made once. Throw UnknownOutcome when you can't tell whether it was made.",
      "remoteModel posts { turns } to your address and reads one AgentEvent as JSON per line. The key of your AI provider stays on your server.",
      "The demo has no AI in it: a few lines of script answer in its place.",
    ],
    api: [
      {
        title: "Functions",
        props: [
          {
            name: "useAgent(options)",
            type: "→ AgentHandle",
            description:
              "A conversation in React: items, status and quiet to show, and send, ask, approve, decline, stop, retry and reset to act.",
          },
          {
            name: "createAgent(options)",
            type: "→ Agent",
            description: "The same without React, with getState and subscribe.",
          },
          {
            name: "remoteModel(url, init, { patience })",
            type: "→ AgentModel",
            description:
              "A language model behind your own address. patience is how many milliseconds it can stay silent before that counts as no answer. Default 60,000.",
          },
          {
            name: "latestTurns(turns, most)",
            type: "→ AgentTurn[]",
            description:
              "The end of a long conversation, from something the person said. The model reads all it gets each time.",
          },
        ],
      },
      {
        title: "AgentHandle",
        props: [
          {
            name: "send(text, { shown })",
            type: "→ boolean",
            description:
              "Says something to the assistant. False when it can't be said now. shown is what the conversation shows in its place, such as a button's label.",
          },
          {
            name: "ask(text, { name, input })",
            type: "→ void",
            description:
              "Uses one tool without asking the model. The text is what the conversation shows. Pressed twice it is asked once.",
          },
          {
            name: "approve(id), decline(id)",
            type: "→ void",
            description: "Yes and no to a waiting action. For the buttons of its card, and nothing else.",
          },
          {
            name: "stop(), retry(), reset()",
            type: "→ void",
            description: "Stops an answer halfway, asks again after a problem, starts a new conversation.",
          },
        ],
      },
      {
        title: "AgentOptions",
        props: [
          { name: "model", type: "AgentModel", description: "Answers the conversation so far, a piece at a time." },
          {
            name: "tools",
            type: "Record<string, AgentTool>",
            description: "What it can do, by the names the model knows them by.",
          },
          {
            name: "maxSteps",
            type: "number",
            default: "8",
            description: "How many times the model may answer before the person speaks again.",
          },
        ],
      },
      {
        title: "AgentLookup",
        props: [
          { name: "kind", type: '"lookup"', description: "It only reads, so it runs without asking." },
          { name: "label", type: "string", description: 'What it does: "Checking your balance".' },
          { name: "doneLabel", type: "string", description: 'The same once it is done: "Checked your balance".' },
          {
            name: "run",
            type: "(input: unknown, { said, pressed }) => string | { text, view }",
            description:
              "Returns what it found, in words for the model. Add a view to show it as well, such as rows for a list. It may be a promise.",
          },
        ],
      },
      {
        title: "AgentAction",
        props: [
          {
            name: "kind",
            type: '"action"',
            description: "It changes something, so it waits for a yes.",
          },
          {
            name: "check",
            type: "(input: unknown, { said, pressed }) => AgentCheck",
            description:
              "Turns what the model wrote into a plan, or into a problem to say, with choices to answer it. It may be a promise. pressed is true when it came from ask.",
          },
          {
            name: "verify",
            type: "(plan) => string | undefined",
            description: "One more look, right after the yes. Return what is wrong and it doesn't run.",
          },
          {
            name: "run",
            type: "(plan, { id }) => Promise<Receipt>",
            description: "Does it. Throw when it didn't happen, UnknownOutcome when you can't tell.",
          },
          {
            name: "describe",
            type: "(plan, receipt) => string",
            description: "What came of it, in words for the model.",
          },
        ],
      },
      {
        title: "AgentItem",
        props: [
          { name: '"person"', type: "text", description: "What the person said, for Chat Message." },
          {
            name: '"assistant"',
            type: "text, writing, choices",
            description:
              "An answer, for Chat Message. The choices are for Chat Suggestions. A choice can say something else than its label, for when somebody else wrote what is on it.",
          },
          { name: '"lookup"', type: "label, state", description: "A lookup, for Chat Activity." },
          { name: '"view"', type: "tool, view", description: "What a lookup found, for a component of yours." },
          {
            name: '"action"',
            type: "tool, plan, state, receipt, error",
            description: "An action, for Confirm Card. It takes the same states.",
          },
          {
            name: '"problem"',
            type: "state, text",
            description:
              "There is no answer: it failed, or the person stopped it. For Chat Activity, with retry on its button.",
          },
        ],
      },
    ],
  },
  {
    slug: "crypto-format",
    group: "Utilities",
    usage: `import { formatAmount, formatUnits, parseUnits, sanitizeAmountInput } from "@/lib/crypto-format"

formatAmount(formatUnits(balanceWei, 18), { maximumFractionDigits: 4 }) // "2.4819"
parseUnits("1.5", 6) // 1500000n
sanitizeAmountInput("1,5", 6) // "1.5"`,
    notes: [
      "Amounts travel as decimal strings or bigints, so an 18-decimal balance shows exactly what the chain holds.",
      "Extra digits are cut off, never rounded up: a balance never reads as more than you have.",
    ],
    api: [
      {
        title: "Functions",
        props: [
          {
            name: "formatUnits(value, decimals)",
            type: "bigint → string",
            description: "Base units to a decimal string.",
          },
          {
            name: "parseUnits(value, decimals)",
            type: "string → bigint",
            description: "Decimal string to base units, extra digits dropped.",
          },
          {
            name: "formatAmount(value, options)",
            type: "→ string",
            description: "Grouped, cut to maximumFractionDigits, dust shown as <0.000001.",
          },
          {
            name: "formatFiat(value, options)",
            type: "→ string",
            description: "Currency formatting; sub-cent values read <$0.01.",
          },
          {
            name: "formatPercent(value, options)",
            type: "→ string",
            description: "Signed percent from percent units: 1.23 → +1.23%.",
          },
          {
            name: "formatPrice(value, options)",
            type: "→ string",
            description:
              "A price: cents from a dollar up, four significant digits below, so a memecoin reads $0.00001870.",
          },
          {
            name: "compareAmounts(a, b)",
            type: "→ -1 | 0 | 1",
            description: "Exact comparison across any number of decimals.",
          },
          {
            name: "sanitizeAmountInput(raw, decimals)",
            type: "→ string",
            description: "Cleans what a person types into an amount field.",
          },
          { name: "shortenAddress(address, chars)", type: "→ string", description: "0x8a3f…B19d." },
          {
            name: "maxSpendable(balance, reserve, decimals)",
            type: "→ string",
            description: "What Max can spend: the balance less the reserve, exactly, never below zero.",
          },
          { name: "isZeroAmount(value)", type: "→ boolean", description: "True for zero and for an empty field." },
          {
            name: "toDecimalString(value)",
            type: "→ string",
            description: "Any amount as a plain decimal: 1.08e-7 → 0.000000108. Throws on text that isn't one.",
          },
          {
            name: "tryDecimalString(value)",
            type: "→ string?",
            description: "The same, but undefined instead of an error.",
          },
        ],
      },
      {
        title: "FormatAmountOptions",
        props: [
          {
            name: "maximumFractionDigits",
            type: "number",
            default: "6",
            description: "Most fraction digits to show. Extra digits are cut off, never rounded up.",
          },
          {
            name: "minimumFractionDigits",
            type: "number",
            default: "0",
            description: "Fewest fraction digits to show, padded with zeros.",
          },
          {
            name: "compact",
            type: "boolean",
            default: "false",
            description: "Shortens large amounts: 1,250,000 → 1.25M.",
          },
          {
            name: "locale",
            type: "string",
            default: '"en-US"',
            description: "BCP 47 locale for grouping and the decimal mark.",
          },
        ],
      },
      {
        title: "FormatFiatOptions",
        props: [
          { name: "currency", type: "string", default: '"USD"', description: "ISO 4217 currency code." },
          { name: "locale", type: "string", default: '"en-US"', description: "BCP 47 locale." },
          { name: "compact", type: "boolean", default: "false", description: "Shortens large values: $1.25M." },
        ],
      },
    ],
  },
  {
    slug: "payment-format",
    group: "Utilities",
    usage: `import { checkIban, detectCardBrand, formatMoney, sumMoney } from "@/lib/payment-format"

formatMoney("-1234.5", "EUR", { locale: "fr-FR" }) // "-1 234,50 €"
formatMoney("1280", "JPY") // "¥1,280"
sumMoney(["0.10", "0.20"]) // "0.30"
detectCardBrand("3782") // "amex"
checkIban("DE89 3704 0044 0532 0130 00").status // "complete"`,
    notes: [
      "Money travels as decimal strings and never goes through a float, in each currency's own precision: two digits for EUR, none for JPY, three for BHD.",
      "reformatInput is what keeps the caret in place in the card and IBAN fields: use it for any field that groups what people type.",
    ],
    api: [
      {
        title: "Functions",
        props: [
          {
            name: "formatMoney(value, currency, options)",
            type: "→ string",
            description: 'Exact; sign "auto", "always" or "never".',
          },
          { name: "sumMoney(values)", type: "→ string", description: "Adds decimal strings exactly." },
          { name: "compareMoney(a, b)", type: "→ -1 | 0 | 1", description: "Compares two amounts exactly." },
          {
            name: "convertMoney(amount, rate, to)",
            type: "→ string",
            description:
              "Converts at a rate, exactly. What is left over is cut, so the result is one the rate really gives.",
          },
          {
            name: "amountToConvert(wanted, rate, from)",
            type: "→ string",
            description:
              "The other way round: the least to convert to get an amount, rounded up so it never falls short.",
          },
          {
            name: "parseMoney(text, currency, locale)",
            type: "→ string?",
            description: "Reads $1,234.50, 1.234,50 € or CHF 1'234.50. Undefined for text that isn't one amount.",
          },
          {
            name: "formatMoneyInput(value, locale)",
            type: "→ string",
            description: "An amount grouped while it is typed: 12. stays 12.",
          },
          {
            name: "currencyDigits(currency)",
            type: "→ number",
            description: "Digits after the decimal mark: 2 for EUR, 0 for JPY, 3 for BHD.",
          },
          { name: "currencyName(currency, locale)", type: "→ string", description: "GBP → British Pound." },
          {
            name: "currencySymbol(currency, locale)",
            type: "→ { symbol, position }",
            description: "The symbol, and the side of the number the locale writes it on.",
          },
          {
            name: "numberMarks(locale)",
            type: "→ { decimal, group }",
            description: "The marks a locale writes numbers with.",
          },
          {
            name: "withLatinDigits(locale)",
            type: "→ string",
            description: "The same locale writing 0-9, so an amount beside a field uses the field's digits.",
          },
          {
            name: "toLatinDigits(text)",
            type: "→ string",
            description: "Digits from Arabic, Persian and full-width keyboards as 0-9.",
          },
          { name: "fromMinorUnits(minor, currency)", type: "→ string", description: "4250, USD → 42.50." },
          {
            name: "toMinorUnits(value, currency)",
            type: "→ bigint",
            description: "42.5, EUR → 4250n. Extra digits are cut, as formatMoney cuts them.",
          },
          {
            name: "detectCardBrand(number)",
            type: "→ CardBrand?",
            description: "From the first digits that settle it.",
          },
          { name: "formatCardNumber(number)", type: "→ string", description: "Grouped the way the brand prints it." },
          { name: "cardNumberStatus(number)", type: "→ status", description: "Length and Luhn check." },
          { name: "maskCardNumber(number)", type: "→ string", description: "•••• •••• •••• 4242." },
          { name: "parseExpiry(text)", type: "→ CardExpiry?", description: "Reads 12/27, 12 / 2027 or 1227." },
          {
            name: "expiryStatus(text)",
            type: "→ status",
            description:
              "Empty, incomplete, past, invalid or complete. A card works through the last day of its month.",
          },
          { name: "checkIban(text)", type: "→ IbanCheck", description: "Country, length and mod-97 check digits." },
          { name: "formatIban(text)", type: "→ string", description: "Uppercased, in fours." },
          {
            name: "findIban(text)",
            type: "→ string?",
            description: "A valid IBAN inside a longer text, such as an invoice line.",
          },
          {
            name: "reformatInput(edit, clean, format)",
            type: "→ { value, caret }",
            description: "Regroups a field and keeps the caret in place.",
          },
        ],
      },
      {
        title: "FormatMoneyOptions",
        props: [
          {
            name: "locale",
            type: "string",
            default: '"en-US"',
            description: "BCP 47 locale for the symbol, grouping and decimal mark.",
          },
          {
            name: "sign",
            type: '"auto" | "always" | "never"',
            default: '"auto"',
            description:
              '"auto" marks only money out (-$42.50), "always" marks money in too (+$42.50). Zero never gets a sign.',
          },
        ],
      },
      {
        title: "IbanCheck",
        props: [
          {
            name: "status",
            type: "IbanStatus",
            description: 'Where it stands: "incomplete" while more may follow, "complete" once it checks out.',
          },
          { name: "country", type: "string", description: "Two-letter country code, once known." },
          { name: "length", type: "number", description: "Characters an IBAN from that country has." },
        ],
      },
    ],
  },
]

export function getDoc(slug: string) {
  return DOCS.find((doc) => doc.slug === slug)
}
