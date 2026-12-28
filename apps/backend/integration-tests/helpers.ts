import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import seed from "../src/migration-scripts/initial-data-seed"

/** Runs the first-run settings and returns what tests need to call the store API. */
export async function setUpShop(container: MedusaContainer) {
  await seed({ container })
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: keys } = await query.graph({
    entity: "api_key",
    fields: ["token"],
    // The test runner also creates Medusa's own default key; use the shop's.
    filters: { title: "Storefront" },
  })
  const { data: regions } = await query.graph({ entity: "region", fields: ["id"] })
  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id"],
    filters: { name: "GBS Mega Mart Online" },
  })
  return {
    regionId: regions[0].id,
    salesChannelId: channels[0].id,
    storeHeaders: { headers: { "x-publishable-api-key": keys[0].token } },
  }
}

/** One published product with a single variant priced in rupees. */
export async function createTestProduct(
  container: MedusaContainer,
  input: { title: string; price: number; salesChannelId: string }
) {
  const { result } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: input.title,
          status: "published",
          sales_channels: [{ id: input.salesChannelId }],
          options: [{ title: "Pack", values: ["1 pc"] }],
          variants: [
            {
              title: "1 pc",
              options: { Pack: "1 pc" },
              manage_inventory: false,
              prices: [{ currency_code: "inr", amount: input.price }],
            },
          ],
        },
      ],
    },
  })
  return { productId: result[0].id, variantId: result[0].variants[0].id }
}

/** Headers that sign a request in as staff. */
export async function staffHeaders(container: MedusaContainer) {
  const {
    result: [key],
  } = await createApiKeysWorkflow(container).run({
    input: { api_keys: [{ title: "Tests", type: "secret", created_by: "test" }] },
  })
  const basic = Buffer.from(`${key.token}:`).toString("base64")
  return { headers: { authorization: `Basic ${basic}` } }
}
