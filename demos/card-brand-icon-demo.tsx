import type { CardBrand } from "@/registry/bips/lib/payment-format"
import { CardBrandIcon } from "@/registry/bips/ui/card-brand-icon"

const BRANDS: CardBrand[] = ["visa", "mastercard", "amex", "discover", "diners", "jcb", "unionpay", "maestro"]

export default function CardBrandIconDemo() {
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="grid grid-cols-4 gap-3">
        {BRANDS.map((brand) => (
          <CardBrandIcon key={brand} brand={brand} size={48} />
        ))}
      </div>
      <div className="flex items-center gap-4 rounded-2xl bg-neutral-900 px-5 py-3 text-white">
        {(["visa", "mastercard", "amex", "unionpay"] as const).map((brand) => (
          <CardBrandIcon key={brand} brand={brand} variant="mark" size={56} />
        ))}
      </div>
      <CardBrandIcon size={48} />
    </div>
  )
}
