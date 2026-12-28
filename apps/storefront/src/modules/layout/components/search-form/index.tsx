import { MagnifyingGlass } from "@medusajs/icons"

import { PRODUCT_INDEX_NAME } from "@lib/search-client"

/** Opens the product list with the words filled in, the way the list writes its own address. */
const SearchForm = ({ countryCode, className }: { countryCode: string; className?: string }) => (
  <form role="search" method="get" action={`/${countryCode}/store`} className={className}>
    <div className="flex h-11 items-center rounded-circle border border-ink-soft bg-white focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf">
      <input
        type="search"
        name={`${PRODUCT_INDEX_NAME}[query]`}
        required
        maxLength={200}
        aria-label="Search products"
        placeholder="Search products"
        className="h-full min-w-0 flex-1 rounded-circle bg-transparent pl-5 text-base text-ink outline-none placeholder:text-ink-soft"
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex h-full w-12 items-center justify-center rounded-circle text-leaf"
      >
        <MagnifyingGlass />
      </button>
    </div>
  </form>
)

export default SearchForm
