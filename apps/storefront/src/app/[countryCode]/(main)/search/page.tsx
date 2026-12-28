import { redirect } from "next/navigation"

import { PRODUCT_INDEX_NAME } from "@lib/search-client"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ q?: string | string[] }>
}

/** The address search engines are given. The product list does the searching. */
export default async function SearchPage(props: Props) {
  const { countryCode } = await props.params
  const { q } = await props.searchParams
  const query = (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 200)

  redirect(
    query
      ? `/${countryCode}/store?${new URLSearchParams({ [`${PRODUCT_INDEX_NAME}[query]`]: query })}`
      : `/${countryCode}/store`
  )
}
