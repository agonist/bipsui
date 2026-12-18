import { TokenIcon } from "@/registry/bips/ui/token-icon"

import { DEMO_TOKENS } from "./tokens"

// Tokens without a logo get a disc in their own colour, with their first letter.
const NO_LOGO = [
  { symbol: "MORPHO", color: "#2470FF" },
  { symbol: "stETH", color: "#00A3FF" },
]

export default function TokenIconDemo() {
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex items-center gap-3">
        {DEMO_TOKENS.slice(0, 4).map((token) => (
          <TokenIcon key={token.symbol} token={token} size={40} />
        ))}
        {NO_LOGO.map((token) => (
          <TokenIcon key={token.symbol} token={token} size={40} />
        ))}
      </div>
      <div className="flex items-end gap-3">
        {[20, 28, 36, 48].map((size) => (
          <TokenIcon key={size} token={DEMO_TOKENS[0]} size={size} />
        ))}
      </div>
    </div>
  )
}
