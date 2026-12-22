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
  /**
   * The network it is on, for a wallet that spans several: ETH on Ethereum and ETH on Base are two
   * tokens. Shown as a badge on the logo. A `Network` from Network Select fits as it is.
   */
  network?: TokenNetwork
}

export interface TokenNetwork {
  /** Chain id: 1 for Ethereum, 8453 for Base. */
  id: number
  /** Its name, such as "Base". */
  name: string
  /** URL of the network's logo. Without one, a coloured disc with the first letter stands in. */
  logo?: string
  /** Colour of that disc. */
  color?: string
}

/** A stable identity for a token: its address when it has one, otherwise its symbol, on its network. */
export function tokenKey(token: Pick<Token, "address" | "symbol" | "network">) {
  const key = token.address?.toLowerCase() ?? token.symbol
  return token.network ? `${token.network.id}:${key}` : key
}

export interface TokenIconProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** The token to show. With a `network`, its badge sits on the logo. */
  token: Pick<Token, "symbol" | "logo" | "color" | "network">
  /** Diameter in pixels. Default 24. */
  size?: number
}

// The network badge: its width as a share of the logo's, how far it hangs past the corner, and the
// clear ring cut around it.
const BADGE = 0.44
const BADGE_OUT = 0.08
const BADGE_RING = 0.06

/**
 * A token's logo in a circle, or a coloured disc with its first letter when there is
 * no logo or the logo fails to load. A token with a network gets the network's logo as a badge.
 */
export function TokenIcon({ token, size = 24, className, style, ...props }: TokenIconProps) {
  const { network } = token
  // The badge is cut out of the logo instead of ringed in a colour, so it suits any background.
  const centre = 1 + BADGE_OUT - BADGE / 2
  const cut = network
    ? `radial-gradient(circle at ${percent(centre)} ${percent(centre)}, transparent ${size * (BADGE / 2 + BADGE_RING)}px, #000 ${size * (BADGE / 2 + BADGE_RING) + 0.5}px)`
    : undefined
  return (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: size, height: size, ...style }}
      {...props}
    >
      <Disc token={token} size={size} style={{ maskImage: cut }} />
      {network && (
        <span
          className="absolute"
          style={{
            width: percent(BADGE),
            height: percent(BADGE),
            right: percent(-BADGE_OUT),
            bottom: percent(-BADGE_OUT),
          }}
        >
          <Disc token={{ ...network, symbol: network.name }} size={size * BADGE} />
        </span>
      )}
    </span>
  )
}

function percent(share: number) {
  return `${Math.round(share * 1e4) / 1e2}%`
}

/** The logo, or the coloured disc that stands in for it, filling the box it is in. */
function Disc({
  token,
  size,
  style,
}: {
  token: Pick<Token, "symbol" | "logo" | "color">
  /** For the letter and the image; the disc itself fills its parent. */
  size: number
  style?: React.CSSProperties
}) {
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
      className="relative inline-flex size-full items-center justify-center overflow-hidden rounded-full font-semibold text-white select-none"
      style={{
        fontSize: size * 0.42,
        background: logo
          ? undefined
          : `radial-gradient(circle at 30% 25%, color-mix(in oklch, ${color} 70%, white), ${color} 70%)`,
        ...style,
      }}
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
