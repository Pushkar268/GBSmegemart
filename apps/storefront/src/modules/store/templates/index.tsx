"use client"

import type { SearchClient } from "instantsearch.js"
import { Configure, InstantSearch } from "react-instantsearch"

import { getSearchClient, PRODUCT_INDEX_NAME } from "@lib/search-client"
import StoreHeading from "@modules/store/components/store-heading"
import StoreHits from "@modules/store/components/store-hits"
import StoreRefinements from "@modules/store/components/store-refinements"

const PRODUCT_LIMIT = 24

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
      routing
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
