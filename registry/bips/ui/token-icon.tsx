"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

export interface Token {
  /** Ticker shown in the interface, such as "ETH". */
  symbol: string
  /** Full name, such as "Ether". */
  name: string
  /** Decimals of the token's base unit: 18 for ETH, 6 for USDC. */
  decimals: number
  /** Contract address. Used as the token's identity when present. */
  address?: string
  /** URL of the token's logo. Without one, a coloured disc with the first letter stands in. */
  logo?: string
  /** Colour of the fallback disc, in any CSS colour format. */
  color?: string
}

/** A stable identity for a token: its address when it has one, otherwise its symbol. */
export function tokenKey(token: Pick<Token, "address" | "symbol">) {
  return token.address?.toLowerCase() ?? token.symbol
}

export interface TokenIconProps extends React.HTMLAttributes<HTMLSpanElement> {
  token: Pick<Token, "symbol" | "logo" | "color">
  /** Diameter in pixels. Default 24. */
  size?: number
}

/**
 * A token's logo in a circle, or a coloured disc with its first letter when there is
 * no logo or the logo fails to load.
 */
export function TokenIcon({ token, size = 24, className, style, ...props }: TokenIconProps) {
  const color = token.color ?? "oklch(0.55 0 0)"
  // Remembers which URL failed, so a token whose logo changes gets to try again.
  const [failedLogo, setFailedLogo] = React.useState<string | null>(null)
  const logo = token.logo && token.logo !== failedLogo ? token.logo : undefined
  // An image that failed before hydration never fires onError. Load it once more to find out:
  // naturalWidth alone can't tell, since an SVG without a size reports 0 too.
  const checkLoaded = React.useCallback((node: HTMLImageElement | null) => {
    if (!node?.complete || node.naturalWidth > 0) return
    const src = node.getAttribute("src")
    const probe = new Image()
    probe.addEventListener("error", () => setFailedLogo(src), { once: true })
    probe.src = node.src
  }, [])
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white select-none",
        className
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: logo
          ? undefined
          : `radial-gradient(circle at 30% 25%, color-mix(in oklch, ${color} 70%, white), ${color} 70%)`,
        ...style,
      }}
      {...props}
    >
      {logo ? (
        <img
          ref={checkLoaded}
          src={logo}
          alt=""
          width={size}
          height={size}
          onError={(event) => setFailedLogo(event.currentTarget.getAttribute("src"))}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden>{initial(token.symbol)}</span>
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-black/10 ring-inset dark:ring-white/10"
      />
    </span>
  )
}

/** First character of a symbol, kept whole when it is an emoji: "stETH" → "S", "🦄" → "🦄". */
function initial(symbol: string) {
  const first = Array.from(symbol.trim())[0]
  return first ? first.toUpperCase() : "?"
}
