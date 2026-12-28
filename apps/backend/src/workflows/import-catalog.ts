import { createHash } from "crypto"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  batchInventoryItemLevelsWorkflow,
  createAndLinkProductOptionsToProductWorkflow,
  createProductsWorkflow,
  createProductVariantsWorkflow,
  emitEventStep,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import type { CatalogProduct, CatalogVariant } from "../lib/catalog-csv"
import { weightLabel } from "../lib/loose-pricing"
import { CatalogPlan, chunk, variantOptions } from "../lib/plan-catalog-import"
import { CURRENCY } from "../lib/shop"
import { setLooseProductWorkflow } from "./set-loose-product"
import { RETAIL_PRODUCT_CHANGED } from "./set-retail-details"
import { RunTogether } from "./steps/run-together"
import { RetailRows, saveRetailRowsStep } from "./steps/save-retail-rows"

const BATCH = 50

const saveRetailRowsWorkflow = createWorkflow(
  "save-retail-rows",
  (rows: RetailRows[]) => {
    saveRetailRowsStep(rows)
    return new WorkflowResponse(rows)
  }
)

const slug = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")

/** The product's web address: readable, and unique because it includes the code. */
function handleFor({ name, code }: CatalogProduct) {
  const plainCode = slug(code)
  // Codes such as "A.1" and "A-1" look the same once simplified.
  const suffix =
    plainCode === code.toLowerCase()
      ? ""
      : createHash("sha256").update(code).digest("hex").slice(0, 6)
  return [slug(name), plainCode, suffix].filter(Boolean).join("-")
}

const toVariant = (variant: CatalogVariant) => ({
  title: Object.values(variantOptions(variant)).join(" / "),
  sku: variant.sku,
  barcode: variant.barcode,
  manage_inventory: true,
  options: variantOptions(variant) as Record<string, string>,
  prices: [{ currency_code: CURRENCY, amount: variant.price }],
})

function optionsFor(product: CatalogProduct) {
  if (product.loose) {
    // Replaced by the loose workflow; a product cannot be created without any.
    return [{ title: "Weight", values: product.loose.weights_g.map(weightLabel) }]
  }
  const values = new Map<string, Set<string>>()
  for (const variant of product.variants!) {
    for (const [title, value] of Object.entries(variantOptions(variant))) {
      values.set(title, (values.get(title) ?? new Set()).add(value))
    }
  }
  return [...values].map(([title, set]) => ({ title, values: [...set] }))
}

const statusOf = (publish: boolean) =>
  publish ? ProductStatus.PUBLISHED : ProductStatus.DRAFT

const writeCatalogStep = createStep(
  "write-catalog",
  async (plan: CatalogPlan, stepContext) => {
    const { container } = stepContext
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const together = new RunTogether(container, stepContext as any)
    const saved: { id: string; file: CatalogProduct }[] = []

    try {
      for (const batch of chunk(plan.create, BATCH)) {
        const created: { id: string }[] = await together.run(createProductsWorkflow, {
          products: batch.map((file) => ({
            title: file.name,
            external_id: file.code,
            handle: handleFor(file),
            description: file.description,
            status: statusOf(file.publish ?? false),
            category_ids: [plan.category_ids[file.department]],
            sales_channels: [{ id: plan.sales_channel_id }],
            thumbnail: file.image_url,
            images: file.image_url ? [{ url: file.image_url }] : [],
            options: optionsFor(file),
            variants: (file.variants ?? []).map(toVariant),
          })),
        })
        await finishBatch(batch.map((file, index) => ({ id: created[index].id, file })))
      }

      for (const batch of chunk(plan.update, BATCH)) {
        await together.run(updateProductsWorkflow, {
          products: batch.map(({ file, shop }) => ({
            id: shop.id,
            title: file.name,
            ...(file.description && { description: file.description }),
            ...(file.publish !== undefined && { status: statusOf(file.publish) }),
            ...(!shop.categories.some(({ name }) => name === file.department) && {
              category_ids: [plan.category_ids[file.department]],
            }),
            ...(file.image_url &&
              shop.thumbnail !== file.image_url && {
                thumbnail: file.image_url,
                images: [
                  { url: file.image_url },
                  ...shop.images
                    .filter(({ url }) => url !== file.image_url)
                    .map(({ url }) => ({ url })),
                ],
              }),
          })),
        })

        const repriced: any[] = []
        const added: any[] = []
        for (const { file, shop } of batch) {
          const newOptions = new Map<string, Set<string>>()
          for (const variant of file.variants ?? []) {
            const existing = shop.variants.find(({ sku }) => sku === variant.sku)
            if (existing) {
              repriced.push({
                id: existing.id,
                ...(variant.barcode && { barcode: variant.barcode }),
                prices: [{ currency_code: CURRENCY, amount: variant.price }],
              })
              continue
            }
            added.push({ product_id: shop.id, ...toVariant(variant) })
            for (const [title, value] of Object.entries(variantOptions(variant))) {
              const option = shop.options.find((candidate) => candidate.title === title)!
              if (!option.values.some((known) => known.value === value)) {
                newOptions.set(option.id, (newOptions.get(option.id) ?? new Set()).add(value))
              }
            }
          }
          if (newOptions.size) {
            await together.run(createAndLinkProductOptionsToProductWorkflow, {
              product_id: shop.id,
              update: [...newOptions].map(([product_option_id, values]) => ({
                product_option_id,
                add: [...values].map((value) => ({ value })),
              })),
            })
          }
        }
        if (repriced.length) {
          await together.run(updateProductVariantsWorkflow, { product_variants: repriced })
        }
        if (added.length) {
          await together.run(createProductVariantsWorkflow, { product_variants: added })
        }
        await finishBatch(batch.map(({ file, shop }) => ({ id: shop.id, file })))
      }
    } catch (error) {
      await together.undoAll()
      throw error
    }
    return new StepResponse(saved.map(({ id }) => ({ id })))

    /** Stock, retail details and loose weights, once the variants exist. */
    async function finishBatch(batch: { id: string; file: CatalogProduct }[]) {
      const { data } = await query.graph({
        entity: "product_variant",
        fields: [
          "id",
          "sku",
          "inventory_items.inventory_item_id",
          "inventory_items.inventory.location_levels.location_id",
        ],
        filters: { product_id: batch.map(({ id }) => id) },
      })
      const bySku = new Map(data.map((variant: any) => [variant.sku, variant]))

      const levels = { create: [] as any[], update: [] as any[], delete: [] }
      for (const { file } of batch) {
        for (const { sku, stock } of file.variants ?? []) {
          const link = bySku.get(sku)?.inventory_items?.[0]
          if (!link) {
            continue // Staff switched stock counting off for this one.
          }
          const known = link.inventory?.location_levels?.some(
            (level: any) => level?.location_id === plan.location_id
          )
          const level = {
            inventory_item_id: link.inventory_item_id,
            location_id: plan.location_id,
          }
          if (!known) {
            levels.create.push({ ...level, stocked_quantity: stock ?? 0 })
          } else if (stock !== undefined) {
            levels.update.push({ ...level, stocked_quantity: stock })
          }
        }
      }
      if (levels.create.length || levels.update.length) {
        await together.run(batchInventoryItemLevelsWorkflow, levels)
      }

      await together.run(
        saveRetailRowsWorkflow,
        batch.map(({ id, file }) => ({
          product: {
            product_id: id,
            ...(file.brand && { brand: file.brand }),
            ...(file.hsn_code && { hsn_code: file.hsn_code }),
            ...(file.gst_rate !== undefined && { gst_rate: file.gst_rate }),
          },
          variants: (file.variants ?? []).map(({ sku, mrp }) => ({
            variant_id: bySku.get(sku)!.id,
            ...(mrp !== undefined && { mrp }),
          })),
        }))
      )

      for (const { id, file } of batch) {
        if (file.loose) {
          const { sku, ...loose } = file.loose
          await together.run(setLooseProductWorkflow, {
            product_id: id,
            base_sku: sku,
            ...loose,
          })
        }
      }
      saved.push(...batch)
    }
  }
)

/** Saves a checked plan. If anything fails, every batch is undone. */
export const importCatalogWorkflow = createWorkflow(
  "import-catalog",
  (plan: CatalogPlan) => {
    const saved = writeCatalogStep(plan)
    emitEventStep({ eventName: RETAIL_PRODUCT_CHANGED, data: saved })
    return new WorkflowResponse(saved)
  }
)
