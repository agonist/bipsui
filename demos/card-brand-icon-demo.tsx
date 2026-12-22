import type { CardBrand } from "@/registry/bips/lib/payment-format"
import { CardBrandIcon } from "@/registry/bips/ui/card-brand-icon"

// The ninth tile is a brand the card number doesn't reveal yet.
const BRANDS: (CardBrand | undefined)[] = [
  "visa",
  "mastercard",
  "amex",
  "discover",
  "diners",
  "jcb",
  "unionpay",
  "maestro",
  undefined,
]

export default function CardBrandIconDemo() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div className="grid grid-cols-3 gap-3">
        {BRANDS.map((brand) => (
          <CardBrandIcon key={brand ?? "unknown"} brand={brand} size={48} />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl bg-neutral-900 px-5 py-3 text-white">
        {(["visa", "mastercard", "amex", "unionpay"] as const).map((brand) => (
          <CardBrandIcon key={brand} brand={brand} variant="mark" size={56} />
        ))}
      </div>
    </div>
  )
}
