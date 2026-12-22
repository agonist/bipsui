import type { WalletOption } from "@/registry/bips/ui/wallet-picker"

/** Sample wallets for the demos; the icons live in public/logos/wallets. Ids are each wallet's EIP-6963 rdns. */
export const DEMO_WALLETS: WalletOption[] = [
  { id: "io.metamask", name: "MetaMask", icon: "/logos/wallets/metamask.svg", detected: true },
  { id: "io.rabby", name: "Rabby", icon: "/logos/wallets/rabby.svg", detected: true },
  { id: "com.coinbase.wallet", name: "Coinbase Wallet", icon: "/logos/wallets/coinbase.svg" },
  {
    id: "walletConnect",
    name: "WalletConnect",
    icon: "/logos/wallets/wallet-connect.svg",
    description: "Scan with a wallet on your phone",
  },
  {
    id: "app.phantom",
    name: "Phantom",
    icon: "/logos/wallets/phantom.svg",
    installUrl: "https://phantom.com/download",
  },
]
