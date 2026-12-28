"use client"

import { useSearchBox, useStats } from "react-instantsearch"

import useSearchSettled from "@lib/hooks/use-search-settled"

/** Names the list, or the words searched for, which the header's form puts in the address. */
const StoreHeading = ({ title }: { title: string }) => {
  const { query, refine } = useSearchBox()
  const { nbHits } = useStats()
  const { hasNoResultsYet } = useSearchSettled()

  return (
    <div className="mb-6">
      <h1 className="break-words text-3xl font-bold leading-10 text-ink" data-testid="store-page-title">
        {query ? `Results for “${query}”` : title}
      </h1>
      <p className="flex min-h-6 gap-x-4 text-base text-ink-soft">
        {!hasNoResultsYet && (
          <span aria-live="polite">
            {nbHits} {nbHits === 1 ? "product" : "products"}
          </span>
        )}
        {query && (
          <button type="button" onClick={() => refine("")} className="text-leaf underline">
            Clear search
          </button>
        )}
      </p>
    </div>
  )
}

export default StoreHeading
