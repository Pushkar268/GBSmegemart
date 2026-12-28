import { HttpTypes } from "@medusajs/types"
import { useId } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

type ProductRowProps = {
  title: string
  href?: string
  products: HttpTypes.StoreProduct[]
}

const ProductRow = ({ title, href, products }: ProductRowProps) => {
  const headingId = useId()

  if (!products.length) {
    return null
  }

  return (
    <section aria-labelledby={headingId} className="content-container">
      <div className="mb-4 flex items-baseline justify-between gap-x-4">
        <h2 id={headingId} className="text-2xl font-bold text-ink">
          {title}
        </h2>
        {href && (
          <LocalizedClientLink
            href={href}
            className="shrink-0 text-base font-medium text-leaf underline underline-offset-4"
          >
            View all
          </LocalizedClientLink>
        )}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 small:grid-cols-4 small:gap-x-6">
        {products.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductPreview product={product} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ProductRow
