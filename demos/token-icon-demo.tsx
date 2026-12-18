import { TokenIcon } from "@/registry/bips/ui/token-icon"

import { DEMO_TOKENS } from "./tokens"

export default function TokenIconDemo() {
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex items-center gap-3">
        {DEMO_TOKENS.slice(0, 6).map((token) => (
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
