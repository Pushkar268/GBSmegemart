import { ShelfPrice } from "@lib/util/shelf-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PriceBlock from "../price-block"
import ProductPhoto from "../product-photo"

type ProductCardProps = {
  handle: string
  title: string
  photo?: string | null
  shelfPrice: ShelfPrice | null
  inStock: boolean
}

const ProductCard = ({ handle, title, photo, shelfPrice, inStock }: ProductCardProps) => (
  <article data-testid="product-card" className="h-full">
    <LocalizedClientLink
      href={`/products/${handle}`}
      className="group flex h-full flex-col gap-y-2 rounded-large"
    >
      <div className="relative">
        <ProductPhoto
          src={photo}
          sizes="(max-width: 1024px) 50vw, 25vw"
          isFaded={!inStock}
        />
        {!inStock && (
          <span className="absolute left-2 top-2 rounded-soft bg-ink px-2 text-xs font-semibold leading-6 text-white">
            Out of stock
          </span>
        )}
      </div>
      <h3
        data-testid="product-title"
        className="line-clamp-2 break-words text-[15px] font-medium leading-[21px] text-ink group-hover:underline"
      >
        {title}
      </h3>
      {shelfPrice && <PriceBlock {...shelfPrice} />}
    </LocalizedClientLink>
  </article>
)

export default ProductCard
