import * as React from "react"

import { cn } from "@/lib/utils"
import { cardBrandInfo, type CardBrand } from "@/registry/bips/lib/payment-format"

export interface CardBrandIconProps extends Omit<React.SVGProps<SVGSVGElement>, "children"> {
  /** The card's network. Without one, a plain card outline stands in. */
  brand?: CardBrand
  /**
   * "badge" is a small filled tile for fields and lists. "mark" is the logo alone,
   * in white where the logo is one colour, for printing on a card face. Default "badge".
   */
  variant?: "badge" | "mark"
  /** Width in pixels; the height follows at 5:8. Default 32. */
  size?: number
}

const FONT = "ui-sans-serif, Arial, Helvetica, sans-serif"

// Brand colours are data, like a token's colour: they belong to the networks, not the theme.
const TILE: Record<CardBrand, string> = {
  visa: "#1A1F71",
  mastercard: "#1C1C24",
  amex: "#1F72CD",
  discover: "#FF6000",
  diners: "#0079BE",
  jcb: "#0B4EA2",
  unionpay: "#01798A",
  maestro: "#1C1C24",
}

/**
 * A card network's logo: a small tile for fields and lists, or the bare mark for a card
 * face. Drawn inline, so it needs no image files and stays sharp at any size.
 */
export function CardBrandIcon({ brand, variant = "badge", size = 32, className, ...props }: CardBrandIconProps) {
  const badge = variant === "badge"
  const label = brand ? cardBrandInfo(brand).name : "Card"
  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size * 0.625}
      viewBox="0 0 32 20"
      className={cn("shrink-0", !brand && "text-muted-foreground", className)}
      {...props}
    >
      {brand && badge && <rect width="32" height="20" rx="3.5" fill={TILE[brand]} />}
      {brand ? <Mark brand={brand} fill={badge ? "#fff" : "currentColor"} /> : <GenericCard />}
      {brand && badge && (
        <rect
          x="0.25"
          y="0.25"
          width="31.5"
          height="19.5"
          rx="3.25"
          fill="none"
          stroke="#000"
          strokeOpacity="0.08"
          strokeWidth="0.5"
        />
      )}
    </svg>
  )
}

function Mark({ brand, fill }: { brand: CardBrand; fill: string }) {
  switch (brand) {
    case "visa":
      return <Word text="VISA" fill={fill} size={9} italic tracking={-0.3} />
    case "mastercard":
      return <Circles left="#EB001B" right="#F79E1B" overlap="#FF5F00" />
    case "maestro":
      return <Circles left="#0099DF" right="#ED0006" overlap="#6C6BBD" />
    case "amex":
      return (
        <>
          <rect x="4.5" y="5.5" width="23" height="9" rx="1" fill="none" stroke={fill} strokeWidth="0.9" />
          <Word text="AMEX" fill={fill} size={6.4} tracking={0.3} y={12.35} />
        </>
      )
    case "discover":
      return (
        <>
          <Word text="DISC" fill={fill} size={6.4} x={13} tracking={0.2} y={12.3} />
          <circle cx="24.6" cy="10" r="2.9" fill={fill === "#fff" ? "#fff" : "#FF6000"} />
        </>
      )
    case "diners":
      return (
        <>
          <circle cx="16" cy="10" r="6" fill="none" stroke={fill} strokeWidth="1.1" />
          <path
            d="M14.2 6.6a3.6 3.6 0 0 0 0 6.8M17.8 6.6a3.6 3.6 0 0 1 0 6.8"
            fill="none"
            stroke={fill}
            strokeWidth="1.1"
          />
        </>
      )
    case "jcb":
      return <Word text="JCB" fill={fill} size={8.6} tracking={0.2} />
    case "unionpay":
      return (
        <>
          <path d="M8 4h4.6l-2.2 12H5.8z" fill="#E21836" />
          <path d="M12.6 4h4.6L15 16h-4.6z" fill="#00447C" />
          <path d="M17.2 4h4.6l-2.2 12H15z" fill="#007B84" />
          <Word text="UP" fill={fill === "#fff" ? "#fff" : "currentColor"} size={6} x={24.2} y={12.2} />
        </>
      )
  }
}

function Word({
  text,
  fill,
  size,
  x = 16,
  y = 10 + size * 0.36,
  italic = false,
  tracking = 0,
}: {
  text: string
  fill: string
  size: number
  x?: number
  y?: number
  italic?: boolean
  tracking?: number
}) {
  return (
    <text
      x={x}
      y={y}
      fill={fill}
      fontFamily={FONT}
      fontSize={size}
      fontWeight={800}
      fontStyle={italic ? "italic" : undefined}
      letterSpacing={tracking}
      textAnchor="middle"
    >
      {text}
    </text>
  )
}

/** Two overlapping circles, with the lens where they meet in its own colour. */
function Circles({ left, right, overlap }: { left: string; right: string; overlap: string }) {
  return (
    <>
      <circle cx="12.5" cy="10" r="6" fill={left} />
      <circle cx="19.5" cy="10" r="6" fill={right} />
      <path d="M16 5.13a6 6 0 0 1 0 9.74 6 6 0 0 1 0-9.74Z" fill={overlap} />
    </>
  )
}

function GenericCard() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <rect x="5" y="3.5" width="22" height="13" rx="2" />
      <path d="M5 7.5h22M8.5 13h4" />
    </g>
  )
}
