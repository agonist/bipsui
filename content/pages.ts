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
      "Swap, send and receive share one panel, and what they do shows up in the balances and the activity list.",
      "Pass address, name, networks, tokens and contacts from your wallet library. The charts and the activity come from the sample data at the end of the file.",
      "The network switch, onSwap and onSend wait for a promise: put the real request there, and throw when the person says no.",
    ],
  },
  {
    slug: "trade-page",
    notes: [
      "A price picked in the order book fills the ticket. A limit order waits for its price, and fills at the market when that is already better.",
      "useMarket stands in for your exchange's websocket, and the account reducer for what the exchange answers. Replace those two and the layout stays.",
      "On a phone and a small laptop the chart and the book take turns. From 1280px they sit side by side.",
    ],
  },
  {
    slug: "bank-page",
    notes: [
      "The balance, the month's totals and the card's limit are all counted from one list of transactions, so they always agree.",
      "Adding or sending money opens in place of the buttons, and adds a transaction when it is done.",
      "Give it a locale for dates and amounts. The sample account is in euros.",
    ],
  },
  {
    slug: "transfer-page",
    notes: [
      "Four steps: the amount, who it is for, one last look, and where the money is. Going back keeps what was typed.",
      "The rate shown on the last look is the one the amount was quoted at. Swap the sample quote for your pricing API.",
      "Sending takes a hold, not a tap. Throw from the request and the button says so, ready to be held again.",
    ],
  },
  {
    slug: "checkout-page",
    notes: [
      "Try the promo code WELCOME5, and 424242 when the bank asks for its code.",
      "A new card is checked as it is typed, saved, and picked straight away.",
      "The bank's code opens in a native dialog, which keeps the focus inside and closes with Escape.",
    ],
  },
]
