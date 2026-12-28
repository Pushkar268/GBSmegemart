import type { Link } from "@medusajs/framework/modules-sdk"
import type { LinkDefinition } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { RETAIL_MODULE } from "../../modules/retail"
import type RetailModuleService from "../../modules/retail/service"

export type RetailRows = {
  product: {
    product_id: string
    brand?: string | null
    hsn_code?: string | null
    gst_rate?: number
    is_loose?: boolean
    price_per_kg?: number | null
    mrp_per_kg?: number | null
  }
  variants: { variant_id: string; mrp?: number | null; grams?: number | null }[]
}

type Undo = {
  createdProducts: string[]
  createdVariants: string[]
  previousProducts: Record<string, any>[]
  previousVariants: Record<string, any>[]
  links: LinkDefinition[]
}

/** Creates or updates the retail rows of one product. Fields left out keep their value. */
export const saveRetailRowsStep = createStep(
  "save-retail-rows",
  async ({ product, variants }: RetailRows, { container }) => {
    const retail: RetailModuleService = container.resolve(RETAIL_MODULE)
    const link: Link = container.resolve(ContainerRegistrationKeys.LINK)
    const undo: Undo = {
      createdProducts: [],
      createdVariants: [],
      previousProducts: [],
      previousVariants: [],
      links: [],
    }

    const [existing] = await retail.listRetailProducts({
      product_id: product.product_id,
    })
    if (existing) {
      const { id, brand, hsn_code, gst_rate, is_loose, price_per_kg, mrp_per_kg } =
        existing
      undo.previousProducts.push({
        id, brand, hsn_code, gst_rate, is_loose, price_per_kg, mrp_per_kg,
      })
    }

    const existingVariants = variants.length
      ? await retail.listRetailVariants(
          { variant_id: variants.map((variant) => variant.variant_id) },
          { take: variants.length }
        )
      : []
    const rowByVariant = new Map(
      existingVariants.map((row) => [row.variant_id, row])
    )
    undo.previousVariants = existingVariants.map(({ id, mrp, grams }) => ({
      id, mrp, grams,
    }))

    try {
      if (existing) {
        await retail.updateRetailProducts({ ...product, id: existing.id })
      } else {
        const created = await retail.createRetailProducts(product)
        undo.createdProducts.push(created.id)
        undo.links.push({
          [Modules.PRODUCT]: { product_id: product.product_id },
          [RETAIL_MODULE]: { retail_product_id: created.id },
        })
      }

      for (const variant of variants) {
        const row = rowByVariant.get(variant.variant_id)
        if (row) {
          await retail.updateRetailVariants({ ...variant, id: row.id })
          continue
        }
        const created = await retail.createRetailVariants(variant)
        undo.createdVariants.push(created.id)
        undo.links.push({
          [Modules.PRODUCT]: { product_variant_id: variant.variant_id },
          [RETAIL_MODULE]: { retail_variant_id: created.id },
        })
      }

      if (undo.links.length) {
        await link.create(undo.links)
      }
    } catch (error) {
      // A step that throws is not compensated by the engine, so undo here.
      await revert(undo, retail, link)
      throw error
    }

    return new StepResponse({ product_id: product.product_id }, undo)
  },
  async (undo, { container }) => {
    if (undo) {
      await revert(
        undo,
        container.resolve(RETAIL_MODULE),
        container.resolve(ContainerRegistrationKeys.LINK)
      )
    }
  }
)

async function revert(undo: Undo, retail: RetailModuleService, link: Link) {
  if (undo.links.length) {
    await link.dismiss(undo.links)
  }
  if (undo.createdProducts.length) {
    await retail.deleteRetailProducts(undo.createdProducts)
  }
  if (undo.createdVariants.length) {
    await retail.deleteRetailVariants(undo.createdVariants)
  }
  for (const row of undo.previousProducts) {
    await retail.updateRetailProducts(row as { id: string })
  }
  for (const row of undo.previousVariants) {
    await retail.updateRetailVariants(row as { id: string })
  }
}
