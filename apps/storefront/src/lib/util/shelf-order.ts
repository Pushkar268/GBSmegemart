import { HttpTypes } from "@medusajs/types"
import type { RetailVariant } from "./shelf-price"

/**
 * Weights from light to heavy and sizes in the shop's own order. The store API
 * returns both in no fixed order.
 */
export function inShelfOrder<T extends HttpTypes.StoreProduct>(product: T): T {
  const grams = (variant: RetailVariant) => variant.retail_variant?.grams ?? 0
  const variants = [...(product.variants ?? [])].sort(
    (a, b) =>
      grams(a) - grams(b) ||
      (a.variant_rank ?? 0) - (b.variant_rank ?? 0) ||
      (a.title ?? "").localeCompare(b.title ?? "", "en", { numeric: true })
  )

  const options = product.options?.map((option) => {
    const place = (value: string) => {
      const index = variants.findIndex((variant) =>
        variant.options?.some((chosen) => chosen.option_id === option.id && chosen.value === value)
      )
      return index < 0 ? variants.length : index
    }
    return {
      ...option,
      values: option.values && [...option.values].sort((a, b) => place(a.value) - place(b.value)),
    }
  })

  return { ...product, variants, options }
}
