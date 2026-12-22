import type { ComponentType } from "react"

import { BankPage } from "@/registry/bips/pages/bank-page"
import { CheckoutPage } from "@/registry/bips/pages/checkout-page"

import TradePageDemo from "./trade-page-demo"
import TransferPageDemo from "./transfer-page-demo"
import WalletPageDemo from "./wallet-page-demo"

/** Each page as the site shows it: the file people install, with real logos and flags in its sample data. */
export const PAGE_DEMOS: Record<string, ComponentType> = {
  "wallet-page": WalletPageDemo,
  "trade-page": TradePageDemo,
  "bank-page": BankPage,
  "transfer-page": TransferPageDemo,
  "checkout-page": CheckoutPage,
}
