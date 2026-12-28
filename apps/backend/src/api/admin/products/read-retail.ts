import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CURRENCY } from "../../../lib/shop"

/** Everything the staff panel shows for one product. */
export async function readRetail(container: MedusaContainer, productId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph(
    {
      entity: "product",
      fields: [
        "id",
        "retail_product.*",
        "variants.id",
        "variants.title",
        "variants.sku",
        "variants.variant_rank",
        "variants.prices.amount",
        "variants.prices.currency_code",
        "variants.retail_variant.mrp",
        "variants.retail_variant.grams",
        "variants.inventory_items.inventory.sku",
        "variants.inventory_items.inventory.location_levels.stocked_quantity",
      ],
      filters: { id: productId },
    },
    { throwIfKeyNotFound: true }
  )
  const product = data[0] as any
  const retail = product.retail_product
  const isLoose = Boolean(retail?.is_loose)
  const stock = isLoose
    ? product.variants[0]?.inventory_items?.[0]?.inventory
    : undefined

  return {
    product_id: product.id as string,
    brand: (retail?.brand ?? null) as string | null,
    hsn_code: (retail?.hsn_code ?? null) as string | null,
    gst_rate: (retail?.gst_rate ?? 0) as number,
    is_loose: isLoose,
    price_per_kg: (retail?.price_per_kg ?? null) as number | null,
    mrp_per_kg: (retail?.mrp_per_kg ?? null) as number | null,
    base_sku: (stock?.sku ?? null) as string | null,
    stock_g: (stock?.location_levels?.[0]?.stocked_quantity ?? null) as number | null,
    variants: [...product.variants]
      .sort(
        (a, b) =>
          (a.retail_variant?.grams ?? 0) - (b.retail_variant?.grams ?? 0) ||
          (a.variant_rank ?? 0) - (b.variant_rank ?? 0)
      )
      .map((variant) => ({
        variant_id: variant.id as string,
        title: variant.title as string,
        sku: variant.sku as string | null,
        price: (variant.prices.find(
          (price: any) => price.currency_code === CURRENCY
        )?.amount ?? null) as number | null,
        mrp: (variant.retail_variant?.mrp ?? null) as number | null,
        grams: (variant.retail_variant?.grams ?? null) as number | null,
      })),
  }
}
export type RetailView = Awaited<ReturnType<typeof readRetail>>
