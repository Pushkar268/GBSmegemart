import { HttpTypes } from "@medusajs/types"

export type RetailVariant = HttpTypes.StoreProductVariant & {
  retail_variant?: { mrp?: number | null; grams?: number | null } | null
}

/** A product with the shop's own details, as the store API returns it. */
export type RetailProduct = HttpTypes.StoreProduct & {
  retail_product?: {
    brand?: string | null
    is_loose?: boolean | null
    price_per_kg?: number | null
    mrp_per_kg?: number | null
  } | null
}

/** What a price label says. */
export type ShelfPrice = {
  price: number
  mrp?: number | null
  /** The usual price during a sale, for products without an MRP. */
  usualPrice?: number | null
  pricePerKg?: number | null
  /** Other sizes cost more. */
  isFrom?: boolean
}

const amounts = (variant: HttpTypes.StoreProductVariant) => ({
  now: variant.calculated_price?.calculated_amount ?? null,
  usual: variant.calculated_price?.original_amount ?? null,
})

/** The label for one variant, or for the cheapest one when none is chosen. */
export function getShelfPrice(
  product: HttpTypes.StoreProduct,
  chosen?: HttpTypes.StoreProductVariant
): ShelfPrice | null {
  const priced = (product.variants ?? [])
    .filter((variant) => amounts(variant).now !== null)
    .sort((a, b) => amounts(a).now! - amounts(b).now!)
  const variant = (chosen ?? priced[0]) as RetailVariant | undefined
  const { now, usual } = variant ? amounts(variant) : { now: null, usual: null }
  if (!variant || now === null) {
    return null
  }

  const retail = (product as RetailProduct).retail_product
  const isSale = usual !== null && usual > now
  const grams = variant.retail_variant?.grams
  return {
    price: now,
    mrp: variant.retail_variant?.mrp,
    usualPrice: isSale ? usual : null,
    pricePerKg: !retail?.is_loose
      ? null
      : isSale && grams
        ? Math.round((now * 100_000) / grams) / 100
        : retail.price_per_kg,
    isFrom: !chosen && amounts(priced[priced.length - 1]).now! > now,
  }
}

/** "₹90", or "₹12.50" when there are paise. */
export const formatRupees = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)
