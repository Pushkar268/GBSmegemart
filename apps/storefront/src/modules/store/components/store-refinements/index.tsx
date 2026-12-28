"use client"

import { useState } from "react"
import { useSortBy } from "react-instantsearch"

import { priceAttribute } from "@lib/search-client"
import { clx } from "@modules/common/components/ui"
import FilterRadioGroup from "@modules/common/components/filter-radio-group"
import {
  BRAND_ATTRIBUTE,
  CATEGORY_ATTRIBUTE,
  IN_STOCK_ATTRIBUTE,
  LABELS_ATTRIBUTE,
  getSortOptions,
} from "./attributes"
import CurrentRefinements from "./current-refinements"
import OptionRefinements from "./option-refinements"
import PriceRange from "./price-range"
import RefinementGroup from "./refinement-group"
import RefinementToggle from "./refinement-toggle"

const SortProducts = ({ currencyCode }: { currencyCode: string }) => {
  const items = getSortOptions(currencyCode)
  const { currentRefinement, refine } = useSortBy({ items })

  return (
    <FilterRadioGroup
      title="Sort by"
      items={items}
      value={currentRefinement}
      handleChange={refine}
      data-testid="sort-by-container"
    />
  )
}

type StoreRefinementsProps = {
  currencyCode: string
  hasDepartments: boolean
}

const StoreRefinements = ({ currencyCode, hasDepartments }: StoreRefinementsProps) => {
  // On a phone the filters would push the products off the screen.
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="mb-6 small:w-60 small:shrink-0">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="store-filters"
        onClick={() => setIsOpen(!isOpen)}
        className="h-11 w-full rounded-rounded border border-ink-soft text-base font-medium text-ink small:hidden"
      >
        Filter and sort
      </button>
      <div
        id="store-filters"
        className={clx("flex-col gap-8 py-4 small:flex small:py-0", isOpen ? "flex" : "hidden")}
      >
        <SortProducts currencyCode={currencyCode} />
        <CurrentRefinements currencyCode={currencyCode} />
        <div className="flex flex-col gap-y-3">
          <RefinementToggle
            attribute={IN_STOCK_ATTRIBUTE}
            label="In stock only"
            data-testid="in-stock-toggle"
          />
          <RefinementToggle
            attribute={priceAttribute("on_sale", currencyCode)}
            label="On sale only"
            data-testid="on-sale-toggle"
          />
        </div>
        <PriceRange currencyCode={currencyCode} />
        <RefinementGroup attribute={BRAND_ATTRIBUTE} title="Brand" />
        {hasDepartments && (
          <RefinementGroup attribute={CATEGORY_ATTRIBUTE} title="Department" />
        )}
        <OptionRefinements />
        <RefinementGroup attribute={LABELS_ATTRIBUTE} title="Labels" />
      </div>
    </div>
  )
}

export default StoreRefinements
