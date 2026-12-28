"use client"

import { useSortBy } from "react-instantsearch"

import { priceAttribute } from "@lib/search-client"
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

const StoreRefinements = ({ currencyCode }: { currencyCode: string }) => {
  return (
    <div className="flex flex-col gap-12 py-4 mb-8 small:px-0 pl-6 small:w-[250px] small:shrink-0 small:ml-[1.675rem]">
      <SortProducts currencyCode={currencyCode} />
      <CurrentRefinements currencyCode={currencyCode} />
      <OptionRefinements />
      <PriceRange currencyCode={currencyCode} />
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
      <RefinementGroup attribute={BRAND_ATTRIBUTE} title="Brand" />
      <RefinementGroup attribute={CATEGORY_ATTRIBUTE} title="Department" />
      <RefinementGroup attribute={LABELS_ATTRIBUTE} title="Labels" />
    </div>
  )
}

export default StoreRefinements
