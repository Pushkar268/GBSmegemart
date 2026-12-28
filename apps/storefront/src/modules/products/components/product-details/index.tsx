import { RetailProduct } from "@lib/util/shelf-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Facts staff filled in. Empty ones are left out. */
const ProductDetails = ({ product }: { product: RetailProduct }) => {
  const facts = [
    ["Brand", product.retail_product?.brand],
    ["Material", product.material],
    ["Country of origin", product.origin_country?.toUpperCase()],
  ].filter(([, value]) => value)

  return (
    <div className="flex flex-col gap-y-6 border-t border-leaf-line pt-6">
      {product.description && (
        <p
          className="max-w-prose whitespace-pre-line break-words text-base leading-7 text-ink"
          data-testid="product-description"
        >
          {product.description}
        </p>
      )}
      {facts.length > 0 && (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-base text-ink">
          {facts.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-ink-soft">{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="flex gap-x-6 text-base">
        <LocalizedClientLink href="/shipping" className="text-leaf underline">
          Delivery information
        </LocalizedClientLink>
        <LocalizedClientLink href="/returns" className="text-leaf underline">
          Return policy
        </LocalizedClientLink>
      </p>
    </div>
  )
}

export default ProductDetails
