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
  group: "Crypto" | "Payments" | "Utilities"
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
        ],
      },
      {
        title: "SwapQuote",
        props: [
          { name: "amountOut", type: "string", description: "Amount received, as a decimal string." },
          {
            name: "priceImpact",
            type: "number",
            description: "Price impact in percent. Turns amber at 1% and red at 3%.",
          },
          { name: "networkFeeUsd", type: "number", description: "Network fee in USD." },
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
            description: "Turns the value into the text on screen.",
          },
          {
            name: "flash",
            type: "boolean",
            default: "false",
            description: "Tints green or red for a moment when the value rises or falls.",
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
    ],
    api: [
      {
        title: "TokenSelect",
        props: [
          { name: "tokens", type: "TokenOption[]", description: "Every token the person can pick." },
          { name: "value", type: "TokenOption | null", description: "The selected token." },
          { name: "onValueChange", type: "(token: TokenOption) => void", description: "Called with the picked token." },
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
        ],
      },
      {
        title: "TokenOption",
        props: [
          {
            name: "symbol, name, decimals",
            type: "string, string, number",
            description: "The token's ticker, full name and base-unit decimals.",
          },
          { name: "address", type: "string", description: "Contract address. Used as identity when present." },
          { name: "logo / color", type: "string", description: "Logo URL, or the colour of the fallback disc." },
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
      "Balances under $1, and tokens with no price (mostly spam airdrops), start hidden behind Show small balances.",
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
          { name: "label", type: "ReactNode", default: '"Total balance"', description: "Shown above the total." },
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
      "Holdings are sorted by value, largest first. Ones worth nothing are left out.",
      "Past maxSegments, and under minPercent, the smallest holdings join Other, which comes last and says how many it holds. Other needs two: a lone small holding keeps its own name.",
      "Percentages are worked out exactly from the decimal strings and split by largest remainder, so they add up to exactly 100 as shown and none is more than a step off. A holding that rounds to 0.0% reads <0.1% instead, and adds nothing to the 100.",
      "Hovering or focusing a legend row lights up its segment and dims the others; hovering the bar, or sliding a finger along it, lights up the row. The legend is a list for screen readers, and the bar a picture whose text gives the split.",
      "When values change, the segments slide to their new places. Each is two layers that only translate, so the round ends and the 2px gaps stay crisp at any width. With reduced motion they move at once, and a highlight from the keyboard shows without a fade.",
      "Without a color, segments take greys from the theme, darkest for the largest. Other is always the lightest. A sliver too thin to see is drawn a little wider; the legend keeps the true number.",
      "splitAllocation is exported, for a table or a chart of your own that needs the same split.",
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
            description: "Formats values and the total; it gets the exact decimal string.",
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
            description: 'What it is worth, as a decimal string: "8469.74". Zero leaves it out.',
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
      "Long titles get two lines before they are cut. On narrow screens the hash steps aside; the explorer link still has it.",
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

<WalletAddress address="0x8a3F1e7C29b04D6c5E0a91Bf7d24C6e3A5f0B19d" name="mara.eth" />`,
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
    ],
  },
  {
    slug: "receive-card",
    group: "Crypto",
    usage: `import { ReceiveCard } from "@/components/ui/receive-card"

<ReceiveCard
  address="0x8a3F1e7C29b04D6c5E0a91Bf7d24C6e3A5f0B19d"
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
      "Share appears only where the browser has a share sheet, mostly phones. It is decided after the page loads, so server and browser render the same card.",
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
            description: "What the QR code holds, such as an EIP-681 or BIP-21 link with an amount.",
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
      "The thumb stays under the pointer while you drag and glides to a click. The keys, the buttons and typing move it at once, without animating.",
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
      "Grouping works in exact integers. Bids round down to the step and asks round up, so a grouped price is never better than the orders in it, and prices show the step's decimals.",
      "The spread comes from the best bid and ask as given, before grouping: grouping changes what the rows show, not what crossing costs. Its percent is of the mid price.",
      "Each bar is the total up to that price against the deeper side, so the two sides compare at a glance. A size that changes flashes briefly; rows keep fixed heights and nothing moves.",
      "With onPriceClick each row is a button that passes its price as shown, such as 3412.10, to fill an order form. Up and down arrows move between rows, across the spread.",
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
            description: "The starting step when the book keeps its own grouping.",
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
      "A linear grant unlocks every moment. A stepped one unlocks equal parts every day, week, month or quarter, counted from the start in UTC, with the end as the last step. At the cliff, everything accrued since the start unlocks at once.",
      "What comes next is said in words: Cliff in 3 months, Next unlock in 4d 6h, Fully vested on 1 Mar 2028. Under a day the countdown ticks every second; otherwise the schedule wakes only when its text changes, and once fully vested it stops.",
      "The bar runs from start to end: solid where tokens have unlocked, faded where time has passed but its tokens wait for the cliff or the next step. Up to 24 steps show as segments.",
      "Without now, the server renders a placeholder and the browser fills in its own time and time zone, so server rendering never mismatches. Pass now, such as the request's time, to render the schedule on the server; it moves on from there.",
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
            description: "The moment to show, for tests and server rendering. The schedule moves on from it.",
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
    ],
    api: [
      {
        title: "TransactionList",
        props: [
          {
            name: "transactions",
            type: "Transaction[]",
            description:
              "id, title, amount, currency and date; description, status, original, logo, color, icon optional.",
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
          { name: "amount", type: "string", description: 'Signed decimal string: "-42.50" out, "1250" in.' },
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
          { name: "logo", type: "string", description: "Logo URL; a coloured disc with the first letter otherwise." },
          { name: "icon", type: "ReactNode", description: "Your own avatar content, such as a transfer icon." },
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
      "The reset reads today at a time, tomorrow or in 12 days, then a date such as 1 January. Days are counted in the viewer's time zone, or the one you pass. Without now, the server renders the date and the browser then switches to the words, so server rendering never mismatches.",
      "Screen readers get a meter with the amounts in words. Getting close to the limit, reaching it or going over is announced once, not at every payment.",
      "The bar moves on a spring without bounce, and at once under reduced motion.",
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
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for amounts and dates." },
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
    slug: "iban-input",
    group: "Payments",
    usage: `import { IbanInput } from "@/components/ui/iban-input"

const [iban, setIban] = React.useState("")
const [valid, setValid] = React.useState(false)

<IbanInput
  value={iban}
  onValueChange={(next, details) => {
    setIban(next)
    setValid(details.valid)
  }}
  countries={SEPA_COUNTRIES}
/>`,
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
            name: "onValueChange",
            type: "(iban: string, details: IbanDetails) => void",
            description: "Called with the IBAN without spaces, its country, status and whether it is valid.",
          },
          { name: "label", type: "ReactNode", default: '"IBAN"', description: "Text above the field." },
          { name: "countries", type: "string[]", default: "all", description: "Countries you can pay." },
          { name: "locale", type: "string", default: '"en-US"', description: "Locale for country names." },
          { name: "error", type: "string", description: "A problem your app found." },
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
          { name: "value / onValueChange", type: "string", description: "Control the code yourself." },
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
            name: "compareAmounts(a, b)",
            type: "→ -1 | 0 | 1",
            description: "Exact comparison across any number of decimals.",
          },
          {
            name: "sanitizeAmountInput(raw, decimals)",
            type: "→ string",
            description: "Cleans what a person types into an amount field.",
          },
          { name: "shortenAddress(address, chars)", type: "→ string", description: "0x8a3F…B19d." },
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
          { name: "parseExpiry(text) / expiryStatus(text)", type: "", description: "Reads and checks expiry dates." },
          { name: "checkIban(text)", type: "→ IbanCheck", description: "Country, length and mod-97 check digits." },
          { name: "formatIban(text)", type: "→ string", description: "Uppercased, in fours." },
          {
            name: "reformatInput(edit, clean, format)",
            type: "→ { value, caret }",
            description: "Regroups a field and keeps the caret in place.",
          },
        ],
      },
    ],
  },
]

export function getDoc(slug: string) {
  return DOCS.find((doc) => doc.slug === slug)
}
