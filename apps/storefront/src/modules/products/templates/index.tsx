import { HttpTypes } from "@medusajs/types"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { RetailProduct } from "@lib/util/shelf-price"
import VariantImageGallery from "@modules/products/components/image-gallery/variant-image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductDetails from "@modules/products/components/product-details"
import RelatedProducts from "@modules/products/components/related-products"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"

type ProductTemplateProps = {
  product: RetailProduct
  region: HttpTypes.StoreRegion
  countryCode: string
}

const ProductTemplate = ({ product, region, countryCode }: ProductTemplateProps) => {
  if (!product?.id) {
    return notFound()
  }

  return (
    <>
      <div
        className="content-container grid grid-cols-1 gap-x-16 gap-y-6 py-6 small:grid-cols-2 small:py-10"
        data-testid="product-container"
      >
        <VariantImageGallery product={product} />
        <div className="flex min-w-0 flex-col gap-y-6">
          <h1
            className="break-words text-2xl font-semibold leading-8 text-ink small:text-3xl small:leading-10"
            data-testid="product-title"
          >
            {product.title}
          </h1>
          <ProductActions product={product} region={region} />
          <ProductDetails product={product} />
        </div>
      </div>
      <Suspense fallback={<SkeletonRelatedProducts />}>
        <RelatedProducts product={product} countryCode={countryCode} />
      </Suspense>
    </>
  )
}

export default ProductTemplate
