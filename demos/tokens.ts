import type { Network } from "@/registry/bips/ui/network-select"
import type { TokenOption } from "@/registry/bips/ui/token-select"

/** Sample tokens for the demos. Prices and balances are made up; the logos live in public/logos. */
export const DEMO_TOKENS: TokenOption[] = [
  // ETH pays the network fee, so Max keeps a little back.
  {
    symbol: "ETH",
    logo: "/logos/tokens/eth.svg",
    name: "Ether",
    decimals: 18,
    color: "#627EEA",
    usdPrice: 3412.55,
    balance: "2.481937402",
    reserve: "0.002",
  },
  {
    symbol: "USDC",
    logo: "/logos/tokens/usdc.svg",
    name: "USD Coin",
    decimals: 6,
    color: "#2775CA",
    address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    usdPrice: 1,
    balance: "1250.5",
  },
  {
    symbol: "WBTC",
    logo: "/logos/tokens/wbtc.svg",
    name: "Wrapped Bitcoin",
    decimals: 8,
    color: "#F09242",
    address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
    usdPrice: 97210.4,
    balance: "0.0421",
  },
  {
    symbol: "DAI",
    logo: "/logos/tokens/dai.svg",
    name: "Dai Stablecoin",
    decimals: 18,
    color: "#F5AC37",
    address: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    usdPrice: 1,
    balance: "0",
  },
  {
    symbol: "LINK",
    logo: "/logos/tokens/link.svg",
    name: "Chainlink",
    decimals: 18,
    color: "#2A5ADA",
    address: "0x514910771AF9Ca656af840dff83E8264EcF986CA",
    usdPrice: 22.81,
    balance: "48.2",
  },
  {
    symbol: "UNI",
    logo: "/logos/tokens/uni.svg",
    name: "Uniswap",
    decimals: 18,
    color: "#FF007A",
    address: "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984",
    usdPrice: 13.37,
  },
  {
    symbol: "ARB",
    logo: "/logos/tokens/arb.svg",
    name: "Arbitrum",
    decimals: 18,
    color: "#28A0F0",
    address: "0xB50721BCf8d664c30412Cfbc6cf7a15145234ad1",
    usdPrice: 0.92,
  },
  {
    symbol: "PEPE",
    logo: "/logos/tokens/pepe.svg",
    name: "Pepe",
    decimals: 18,
    color: "#3D9A3D",
    address: "0x6982508145454Ce325dDbE47a25d4ec3d2311933",
    usdPrice: 0.0000187,
    balance: "12500000",
  },
]

export const DEMO_ADDRESS = "0x8a3f1e7c29B04D6C5e0A91bf7d24C6E3A5F0B19d"
export const DEMO_HASH = "0x5c4e1f0a9b7d3e2c8f6a1b0d9e7c5a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b"

/** Chain ids are the real ones. The testnets have no logo, so the coloured fallback disc stands in. */
export const DEMO_NETWORKS: Network[] = [
  { id: 1, name: "Ethereum", logo: "/logos/networks/1.svg", color: "#627EEA" },
  { id: 8453, name: "Base", logo: "/logos/networks/8453.svg", color: "#0052FF" },
  { id: 42161, name: "Arbitrum One", logo: "/logos/networks/42161.svg", color: "#28A0F0" },
  { id: 10, name: "OP Mainnet", logo: "/logos/networks/10.svg", color: "#FF0420" },
  { id: 137, name: "Polygon", logo: "/logos/networks/137.svg", color: "#8247E5" },
  { id: 11155111, name: "Sepolia", color: "#9C8FE0", testnet: true },
  { id: 84532, name: "Base Sepolia", color: "#5B8DEF", testnet: true },
]
