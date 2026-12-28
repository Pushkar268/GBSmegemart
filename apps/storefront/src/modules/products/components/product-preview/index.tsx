import { HttpTypes } from "@medusajs/types"

import { isVariantInStock } from "@lib/util/inventory"
import { getShelfPrice } from "@lib/util/shelf-price"
import ProductCard from "../product-card"

/** A card for a product read from the store API. */
export default function ProductPreview({ product }: { product: HttpTypes.StoreProduct }) {
  return (
    <ProductCard
      handle={product.handle}
      title={product.title}
      photo={product.thumbnail ?? product.images?.[0]?.url}
      shelfPrice={getShelfPrice(product)}
      inStock={(product.variants ?? []).some(isVariantInStock)}
    />
  )
}
