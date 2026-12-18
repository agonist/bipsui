import type { GasOption } from "@/registry/bips/ui/gas-selector"
import type { Network } from "@/registry/bips/ui/network-select"
import type { TokenBalance } from "@/registry/bips/ui/token-balances"
import type { TokenOption } from "@/registry/bips/ui/token-select"
import type { Transaction } from "@/registry/bips/ui/transaction-list"

/**
 * Worst-case data for the dev-only /dev/worst-case page. Every value is one a real
 * wallet, chain or token list produces. Keep it: it is the regression check for the
 * next change to a component.
 */
export const WORST_TOKENS: TokenOption[] = [
  // Pendle principal tokens put the maturity in the symbol: 18 characters, no spaces.
  {
    symbol: "PT-sUSDE-27MAR2025",
    name: "Pendle Principal Token sUSDe 27MAR2025",
    decimals: 18,
    address: "0xE00bd3Df25fb187d6ABBB620b3dfd19839947b81",
    color: "#1BE3C2",
    usdPrice: 0.9712,
    balance: "1284.000000000000000001",
  },
  // A whale balance: eleven whole digits and all eighteen decimals.
  {
    symbol: "SHIB",
    name: "Shiba Inu",
    decimals: 18,
    address: "0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE",
    color: "#E42D04",
    usdPrice: 0.00001387,
    balance: "48203113402.512345678901234567",
  },
  // A logo URL that 404s, a lowercase symbol and a balance of one wei.
  {
    symbol: "stETH",
    name: "Lido Staked Ether",
    decimals: 18,
    address: "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84",
    logo: "https://example.com/tokens/steth-missing.png",
    usdPrice: 3401.2,
    balance: "0.000000000000000001",
  },
  // Shares its name with USDC, holds nothing.
  {
    symbol: "USDC.e",
    name: "Bridged USDC (Arbitrum)",
    decimals: 6,
    address: "0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8",
    color: "#2775CA",
    usdPrice: 0.9998,
    balance: "0",
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    color: "#2775CA",
    usdPrice: 1,
    balance: "1",
  },
  // Two million dollars of it.
  {
    symbol: "WBTC",
    name: "Wrapped Bitcoin",
    decimals: 8,
    address: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f",
    color: "#F09242",
    usdPrice: 97210.4,
    balance: "21.00000001",
  },
  // An emoji in the name and no price.
  {
    symbol: "DEGEN",
    name: "Degen 🎩",
    decimals: 18,
    address: "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed",
    color: "#A36EFD",
    balance: "690420.5",
  },
  // Nothing optional: no logo, colour, price or balance.
  { symbol: "XYZ", name: "Unverified token", decimals: 9, address: "0x9c8f6f1b4e2d7a3c5b0e1f2a4d6c8b0a2e4f6a8c" },
]

/** A full token list, the size of the ones wallets load: 1,284 entries. */
export const HUGE_TOKENS: TokenOption[] = Array.from({ length: 1284 }, (_, index) => {
  const base = WORST_TOKENS[index % WORST_TOKENS.length]
  return {
    ...base,
    symbol: index < WORST_TOKENS.length ? base.symbol : `${base.symbol.slice(0, 6)}${index}`,
    address: `0x${index.toString(16).padStart(40, "0")}`,
  }
})

/** ENS names at both extremes, and one with emoji. */
export const WORST_NAMES = ["aleksandra-wisniewska-kowalczyk.eth", "jo.eth", "🦊🦊🦊.eth"]

/** A swap a whale would make, and a revert reason as the chain returns it. */
export const WORST_TX = {
  title: "Swap 48,203,113,402.51 SHIB for 668,577.43 USDC.e",
  error: "execution reverted: UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT",
}

/** Fees on a rollup: fractions of a cent, thousandths of a gwei. */
export const L2_GAS: GasOption[] = [
  { id: "slow", label: "Slow", feeUsd: 0.0021, gwei: 0.0012, eta: "~4 sec" },
  { id: "standard", label: "Standard", feeUsd: 0.0042, gwei: 0.0031, eta: "~2 sec" },
  { id: "fast", label: "Fast", feeUsd: 0.0097, gwei: 0.0074, eta: "~1 sec" },
]

/** Mainnet during a mint: four speeds, four-digit gwei. */
export const SPIKE_GAS: GasOption[] = [
  { id: "slow", label: "Slow", feeUsd: 38.12, gwei: 486.3, eta: "~5 min" },
  { id: "standard", label: "Standard", feeUsd: 74.9, gwei: 955.2, eta: "~1 min" },
  { id: "fast", label: "Fast", feeUsd: 186.42, gwei: 1284.6, eta: "~12 sec" },
  { id: "instant", label: "Aggressive", feeUsd: 241.07, gwei: 1661.4, eta: "< 10 sec" },
]

/** A seeded random walk, so the server and the browser draw the same line. */
export function seededWalk(length: number, start: number, volatility: number, seed: number): number[] {
  let state = seed
  const random = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const values = [start]
  for (let index = 1; index < length; index++) {
    values.push(values[index - 1] * (1 + (random() - 0.5) * volatility))
  }
  return values
}

const withGaps = seededWalk(48, 22.81, 0.02, 4)
withGaps[9] = Number.NaN
withGaps[10] = Number.NaN
// A JSON feed sends null for a missing candle; the type says number, the value doesn't.
withGaps[30] = null as unknown as number

const badPrint = seededWalk(48, 1.0002, 0.0004, 8)
// An oracle printed $41 for a stablecoin for one block.
badPrint[33] = 41.2

/** Price series a real feed hands a mini chart, from dull to broken. */
export const WORST_SERIES: { label: string; data: number[]; baseline?: number }[] = [
  { label: "USDC all day: 48 identical prices", data: Array.from({ length: 48 }, () => 1) },
  { label: "Listed a minute ago: one price", data: [0.0421] },
  { label: "Two prices", data: [3401.2, 3398.7] },
  { label: "PEPE: eight decimal places", data: seededWalk(48, 0.0000187, 0.04, 2) },
  { label: "Feed gaps: NaN, NaN and a null", data: withGaps },
  {
    label: "Funding rate crossing zero, baseline 0",
    data: seededWalk(48, 0.01, 0.6, 6).map((value, index) => value - 0.012 + index * 0.0002),
    baseline: 0,
  },
  { label: "One bad oracle print on a stablecoin", data: badPrint },
  { label: "Previous close far below the day", data: seededWalk(48, 3412.55, 0.004, 9), baseline: 2890.1 },
  { label: "A year of hourly prices: 8,760 points", data: seededWalk(8760, 1800, 0.01, 12) },
]

/** A year of hourly prices for each of twenty tokens: a full portfolio page. */
export const HUGE_SERIES: number[][] = Array.from({ length: 20 }, (_, index) =>
  seededWalk(8760, 100 + index * 50, 0.01, 100 + index)
)

/**
 * Real chain names: the longest ones, many sharing a first letter, a lowercase one, a logo
 * that fails to load, and testnets mixed in among mainnets. The wallet sits on chain 56,
 * which is missing.
 */
export const WORST_NETWORKS: Network[] = [
  { id: 1, name: "Ethereum", color: "#627EEA" },
  { id: 2442, name: "Polygon zkEVM Cardona Testnet", color: "#8247E5", testnet: true },
  { id: 8453, name: "Base", logo: "https://example.invalid/chains/base.svg", color: "#0052FF" },
  { id: 81457, name: "Blast", color: "#C8B200" },
  { id: 80094, name: "Berachain", color: "#814625" },
  { id: 60808, name: "BOB", color: "#F25D00" },
  { id: 324, name: "zkSync Era", color: "#4E529A" },
  { id: 421614, name: "Arbitrum Sepolia", color: "#28A0F0", testnet: true },
  { id: 42170, name: "Arbitrum Nova", color: "#EF8220" },
  { id: 43114, name: "Avalanche C-Chain", color: "#E84142" },
]

const CHAIN_NAMES = [
  "Ethereum",
  "Base",
  "Arbitrum One",
  "OP Mainnet",
  "Polygon",
  "BNB Smart Chain",
  "Avalanche C-Chain",
  "Gnosis",
  "Linea",
  "Scroll",
  "zkSync Era",
  "Mantle",
  "Blast",
  "Mode",
  "Celo",
  "Fantom",
  "Moonbeam",
  "Metis",
  "Kava",
  "Fraxtal",
  "Taiko",
  "Sei",
  "Sonic",
  "Berachain",
  "Unichain",
  "Ink",
  "Abstract",
  "World Chain",
  "Zora",
  "Lisk",
  "Soneium",
  "Manta Pacific",
  "Polygon zkEVM",
  "Arbitrum Nova",
  "Cronos",
  "Aurora",
  "Boba",
  "Rootstock",
  "Core",
  "Sepolia",
  "Holesky",
  "Base Sepolia",
  "OP Sepolia",
]

/** A bridge's list: every chain it reaches, testnets included. */
export const HUGE_NETWORKS: Network[] = CHAIN_NAMES.map((name, index) => ({
  id: index === 0 ? 1 : 100_000 + index,
  name,
  color: `oklch(0.6 0.15 ${(index * 47) % 360})`,
  testnet: index >= CHAIN_NAMES.indexOf("Sepolia"),
}))

/** The worst-case tokens as a wallet holds them, plus a token that went to zero, one that didn't move and a spam airdrop. */
export const WORST_BALANCES: TokenBalance[] = [
  ...WORST_TOKENS.map((token, index) => ({
    ...token,
    balance: token.balance ?? "0",
    change24h: [0.02, -12.75, 4.1, undefined, 0, 1.33, undefined, undefined][index],
  })),
  {
    symbol: "LUNA",
    name: "Terra (classic)",
    decimals: 6,
    color: "#F9D85E",
    usdPrice: 0.00008,
    balance: "15204.1",
    change24h: -100,
  },
  {
    symbol: "$ VISIT WWW.CLAIM-ETH-REWARDS.XYZ",
    name: "Claim your 2,500 USDC reward at claim-eth-rewards.xyz",
    decimals: 18,
    balance: "2500",
  },
]

/** Every token in the 1,284-entry list, held. */
export const HUGE_BALANCES: TokenBalance[] = HUGE_TOKENS.map((token, index) => ({
  ...token,
  balance: token.balance && token.balance !== "0" ? token.balance : String((index % 97) + 0.5),
  change24h: ((index * 37) % 41) - 20,
}))

// ─── Payments ────────────────────────────────────────────────────────────────

/** Midnight UTC today, so the server and the browser make the same dates. */
const TODAY = Math.floor(Date.now() / 86_400_000) * 86_400_000
const HOUR = 3_600_000
const daysAgo = (days: number, hours: number) => new Date(TODAY - days * 24 * HOUR + hours * HOUR)

/** What a real statement holds: raw card descriptors, a house sale, yen and dinars, a broken logo. */
export const WORST_TRANSACTIONS: Transaction[] = [
  // Card networks pass the merchant's raw descriptor through, reference number and all.
  {
    id: "w1",
    title: "AMZN Mktp DE*2K4LM0RT2 Amzn.com/bill LU",
    description: "Shopping",
    amount: "-1249.99",
    currency: "EUR",
    date: daysAgo(0, 10),
    status: "pending",
    logo: "https://example.com/logos/amazon-missing.png",
  },
  {
    id: "w2",
    title: "Notaire Maître Aleksandra Wiśniewska-Kowalczyk",
    description: "Sale of 14 rue des Martyrs, 75009 Paris: balance after deposit and fees",
    amount: "1250000.00",
    currency: "EUR",
    date: daysAgo(0, 9),
  },
  { id: "w3", title: "Jo", amount: "-0.01", currency: "EUR", date: daysAgo(0, 8) },
  // Apple and others check a card with a zero-amount authorisation.
  { id: "w4", title: "Apple", description: "Card check", amount: "0.00", currency: "EUR", date: daysAgo(0, 7) },
  {
    id: "w5",
    title: "Tsutaya Books Shibuya",
    description: "Shopping",
    amount: "-781.44",
    currency: "EUR",
    original: { amount: "-128000", currency: "JPY" },
    date: daysAgo(1, 15),
  },
  {
    id: "w6",
    title: "Gulf Air",
    description: "Flights",
    amount: "-412.80",
    currency: "EUR",
    original: { amount: "-168.525", currency: "BHD" },
    date: daysAgo(1, 12),
  },
  {
    id: "w7",
    title: "PAYPAL *STEAMGAMES 4029357733",
    description: "Games",
    amount: "-59.99",
    currency: "EUR",
    status: "declined",
    date: daysAgo(1, 2),
  },
  {
    id: "w8",
    title: "🍕 Pizza night split",
    description: "From Mara, Jo and 4 others",
    amount: "18.00",
    currency: "EUR",
    date: daysAgo(3, 20),
  },
  // A day in two currencies has no single total.
  { id: "w9", title: "Top-up from USD balance", amount: "500.00", currency: "USD", date: daysAgo(3, 11) },
  { id: "w10", title: "Opening deposit", amount: "1.00", currency: "EUR", date: daysAgo(400, 9) },
]

const MERCHANTS = ["Monoprix", "Uber", "Spotify", "SNCF", "Pret A Manger", "Boulangerie Ribeiro", "Fnac", "Picard"]

/** A year of everyday spending: 1,284 transactions. */
export const HUGE_TRANSACTIONS: Transaction[] = Array.from({ length: 1284 }, (_, index) => ({
  id: `h${index}`,
  title: MERCHANTS[index % MERCHANTS.length],
  description: index % 5 === 0 ? "Eating out" : "Groceries",
  amount: index % 29 === 0 ? "2400.00" : `-${(((index * 7919) % 9000) / 100 + 1).toFixed(2)}`,
  currency: "EUR",
  date: daysAgo(Math.floor(index / 3.5), (index * 5) % 24),
}))

/** A name longer than a card prints, in the 26 characters ISO 7813 allows and beyond. */
export const WORST_HOLDER = "ALEKSANDRA WIŚNIEWSKA-KOWALCZYK"

/** IBANs at the extremes: the longest real one, a typo, a country that has none. */
export const WORST_IBANS = {
  longest: "LC55 HEMM 0001 0001 0012 0012 0002 3015",
  typo: "DE89 3704 0044 0532 0130 01",
  unknownCountry: "US12 3456 7890",
  britishOnly: "GB29 NWBK 6016 1331 9268 19",
}
