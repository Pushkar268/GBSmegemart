"use client"

import type { Hit } from "instantsearch.js"
import { useEffect, useRef } from "react"
import { useHits, useInstantSearch } from "react-instantsearch"

import useSearchSettled from "@lib/hooks/use-search-settled"
import { ShelfPrice } from "@lib/util/shelf-price"
import { Text } from "@modules/common/components/ui"
import ProductCard from "@modules/products/components/product-card"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import SearchPagination from "./pagination"

type ProductHit = Hit<{
  title: string | null
  handle: string | null
  thumbnail: string | null
  in_stock: boolean | null
  min_price_inr: number | null
  max_price_inr: number | null
  original_price_inr: number | null
  on_sale_inr: boolean | null
  mrp_inr: number | null
  price_per_kg_inr: number | null
}>

const toShelfPrice = (hit: ProductHit): ShelfPrice | null =>
  hit.min_price_inr == null
    ? null
    : {
        price: hit.min_price_inr,
        mrp: hit.mrp_inr,
        usualPrice: hit.on_sale_inr ? hit.original_price_inr : null,
        pricePerKg: hit.price_per_kg_inr,
        isFrom: (hit.max_price_inr ?? 0) > hit.min_price_inr,
      }

type StoreHitsProps = {
  hitsPerPage: number
}

const StoreHits = ({ hitsPerPage }: StoreHitsProps) => {
  const { items } = useHits<ProductHit>()
  const { status, indexUiState } = useInstantSearch()
  const { isSearching, hasNoResultsYet } = useSearchSettled()

  const { page, ...refinements } = indexUiState
  const currentPage = page ?? 1
  const refinementKey = JSON.stringify(refinements)

  const settled = useRef({ page: currentPage, refinementKey })

  useEffect(() => {
    if (!isSearching) {
      settled.current = { page: currentPage, refinementKey }
    }
  }, [isSearching, currentPage, refinementKey])

  const isPagingOnly =
    refinementKey === settled.current.refinementKey &&
    currentPage !== settled.current.page

  const showSkeleton = hasNoResultsYet || (isSearching && isPagingOnly)

  if (status === "error") {
    return (
      <Text
        className="py-16 text-center text-ui-fg-error"
        data-testid="products-error"
      >
        The products could not be loaded. Check your connection and refresh the page.
      </Text>
    )
  }

  return (
    <>
      {showSkeleton ? (
        <SkeletonProductGrid numberOfProducts={hitsPerPage} />
      ) : !items.length ? (
        <Text
          className="py-16 text-center text-ui-fg-subtle"
          data-testid="no-products"
        >
          No products found. Check the spelling, or remove a filter.
        </Text>
      ) : (
        <ul
          className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-x-4 small:gap-x-6 gap-y-8"
          data-testid="products-list"
        >
          {items.map((hit) =>
            hit.handle ? (
              <li key={hit.objectID} className="min-w-0">
                <ProductCard
                  handle={hit.handle}
                  title={hit.title ?? ""}
                  photo={hit.thumbnail}
                  shelfPrice={toShelfPrice(hit)}
                  inStock={hit.in_stock !== false}
                />
              </li>
            ) : null
          )}
        </ul>
      )}
      <SearchPagination />
    </>
  )
}

export default StoreHits
