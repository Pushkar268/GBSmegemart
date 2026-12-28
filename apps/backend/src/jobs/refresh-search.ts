import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { RETAIL_PRODUCT_CHANGED } from "../workflows/set-retail-details"

const BATCH = 200

/**
 * Re-reads every product into the search index. Medusa announces nothing when
 * a price list or a stock level changes, so without this the list pages would
 * keep old sale prices and "in stock" marks. Product pages read live values.
 */
export default async function refreshSearch(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const search = container.resolve(Modules.SEARCH)

  for (let skip = 0; ; skip += BATCH) {
    const { data } = await query.graph({
      entity: "product",
      fields: ["id"],
      pagination: { skip, take: BATCH, order: { id: "ASC" } },
    })
    if (data.length) {
      await search.ingest({
        name: RETAIL_PRODUCT_CHANGED,
        data: data.map(({ id }) => ({ id })),
      })
    }
    if (data.length < BATCH) {
      return
    }
  }
}

export const config = {
  name: "refresh-search",
  schedule: "*/15 * * * *",
}
