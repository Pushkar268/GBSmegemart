import { HttpTypes } from "@medusajs/types"

import { listProducts } from "@lib/data/products"
import ProductRow from "@modules/home/components/product-row"

const LIMIT = 4

type RelatedProductsProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
}

/** Others from the same department. */
export default async function RelatedProducts({ product, countryCode }: RelatedProductsProps) {
  const department = product.categories?.[0]

  if (!department) {
    return null
  }

  const {
    response: { products },
  } = await listProducts({
    countryCode,
    // One extra, because the product itself is usually among them.
    queryParams: { category_id: [department.id], limit: LIMIT + 1 },
  })

  return (
    <div className="py-10">
      <ProductRow
        title={`More from ${department.name}`}
        href={`/categories/${department.handle}`}
        products={products.filter(({ id }) => id !== product.id).slice(0, LIMIT)}
      />
    </div>
  )
}
