export interface PageDoc {
  /** Registry item name, also the URL slug. */
  slug: string
  /** What works in it, and what to replace first. */
  notes: string[]
}

/** The example pages, in the order the site lists them. */
export const PAGE_DOCS: PageDoc[] = [
  {
    slug: "wallet-page",
    notes: [
      "On a wide screen it fits the window: the lists scroll inside their cards. Swap, send, receive and a token's details open in a dialog, and what they do shows up in the balances and the activity. An amount left halfway is still there next time.",
      "Pass address, name, networks, tokens and contacts from your wallet library. The charts and the activity come from the sample data at the end of the file.",
      "The network switch, onSwap and onSend wait for a promise: put the real request there, and throw when the person says no.",
    ],
  },
  {
    slug: "trade-page",
    notes: [
      "A price picked in the order book fills the ticket. A limit order waits for its price, and fills at the market when that is already better.",
      "useMarket stands in for your exchange's websocket, and the account reducer for what the exchange answers. Replace those two and the layout stays.",
      "On a phone the ticket opens in a sheet from two buttons that are always in reach. Below 1280px the chart and the book take turns.",
    ],
  },
  {
    slug: "bank-page",
    notes: [
      "The balance, the month's totals and the card's limit are all counted from one list of transactions, so they always agree.",
      "Adding money, sending it, changing the limit and looking at a transaction each open in a dialog, so nothing on the page moves.",
      "Give it a locale for dates and amounts. The sample account is in euros.",
    ],
  },
  {
    slug: "transfer-page",
    notes: [
      "The converter stays on the page. Continue opens a dialog: who it is for, one last look, and sent. Going back keeps what was typed.",
      "The rate on the last look is the one the amount was quoted at. When it runs out, sending asks for a new one, shows it, and waits for another hold.",
      "Swap getQuote for your pricing API, and put your request in send. Throw from it and the button says so, ready to be held again.",
    ],
  },
  {
    slug: "checkout-page",
    notes: [
      "Try the promo code WELCOME5, and 424242 when the bank asks for its code.",
      "Address, delivery and card are one line each, with their own dialog to change them. A new card is checked as it is typed, saved, and picked straight away.",
      "On a phone the order opens from the top bar, and the pay button stays at the bottom of the screen.",
    ],
  },
]
