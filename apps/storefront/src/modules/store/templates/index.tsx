"use client"

import type { SearchClient } from "instantsearch.js"
import { history } from "instantsearch.js/es/lib/routers"
import { Configure, InstantSearch } from "react-instantsearch"

import { getSearchClient, PRODUCT_INDEX_NAME } from "@lib/search-client"
import StoreHeading from "@modules/store/components/store-heading"
import StoreHits from "@modules/store/components/store-hits"
import StoreRefinements from "@modules/store/components/store-refinements"

const PRODUCT_LIMIT = 24

/**
 * Keeps the search and filters in the address. Writing the address cancels a
 * page change that is under way, so a quick tap on a product would be lost:
 * write at once, and only when something really changed.
 */
const routing = {
  router: history({
    writeDelay: 0,
    push: (url) => {
      const current = new URLSearchParams(window.location.search)
      if (new URL(url).searchParams.toString() !== current.toString()) {
        window.history.pushState({}, "", url)
      }
    },
  }),
}

type StoreTemplateProps = {
  title: string
  currencyCode: string
  /** Lists only these departments. */
  departments?: string[]
}

const StoreTemplate = ({ title, currencyCode, departments }: StoreTemplateProps) => (
  <div className="content-container py-6" data-testid="category-container">
    <InstantSearch
      // A new department starts with a clean set of filters.
      key={departments?.join()}
      indexName={PRODUCT_INDEX_NAME}
      searchClient={getSearchClient(departments) as unknown as SearchClient}
      routing={routing}
      insights={false}
      future={{ preserveSharedStateOnUnmount: true }}
    >
      <Configure hitsPerPage={PRODUCT_LIMIT} />
      <StoreHeading title={title} />
      <div className="flex flex-col gap-x-10 small:flex-row small:items-start">
        <StoreRefinements currencyCode={currencyCode} hasDepartments={!departments} />
        <div className="w-full min-w-0">
          <StoreHits hitsPerPage={PRODUCT_LIMIT} />
        </div>
      </div>
    </InstantSearch>
  </div>
)

export default StoreTemplate
