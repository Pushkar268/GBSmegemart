import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  batchInventoryItemLevelsWorkflow,
  createAndLinkProductOptionsToProductWorkflow,
  createInventoryItemsWorkflow,
  createProductVariantsWorkflow,
  deleteProductVariantsWorkflow,
  emitEventStep,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import { CURRENCY } from "../lib/shop"
import { RETAIL_PRODUCT_CHANGED } from "./set-retail-details"
import { planLooseProductStep, WEIGHT_OPTION } from "./steps/plan-loose-product"
import { saveRetailRowsStep } from "./steps/save-retail-rows"

/** Names a step, needed when a workflow runs the same one twice. Its type hides `config`. */
const named = (step: unknown, name: string) => {
  (step as { config(options: { name: string }): unknown }).config({ name })
}

export type LooseProductInput = {
  product_id: string
  /** Stock code of the one stock figure, counted in grams. */
  base_sku: string
  price_per_kg: number
  /** Left out: keep the current MRP. Null: no MRP. */
  mrp_per_kg?: number | null
  weights_g: number[]
  /** Left out: leave stock as it is. */
  stock_g?: number
}

export const setLooseProductWorkflow = createWorkflow(
  "set-loose-product",
  (input: LooseProductInput) => {
    const plan = planLooseProductStep(input)

    when("remove-ordinary-variants", { plan }, ({ plan }) =>
      plan.ordinary_variant_ids.length > 0
    ).then(() => {
      named(deleteProductVariantsWorkflow.runAsStep({ input: { ids: plan.ordinary_variant_ids } }), "delete-ordinary-variants")
    })

    const optionChanges = transform({ plan }, ({ plan }) =>
      plan.weight_option_id
        ? {
            product_id: plan.product_id,
            update: [
              {
                product_option_id: plan.weight_option_id,
                add: plan.new_labels.map((value) => ({ value })),
              },
            ],
          }
        : {
            product_id: plan.product_id,
            remove: plan.old_option_ids,
            add: [
              {
                title: WEIGHT_OPTION,
                values: plan.new_labels,
                ranks: Object.fromEntries(
                  plan.new_labels.map((label, rank) => [label, rank])
                ),
                is_exclusive: true,
              },
            ],
          }
    )
    const createdItems = when(
      "stock-figure-missing",
      { plan },
      ({ plan }) => !plan.inventory_item_id
    ).then(() =>
      createInventoryItemsWorkflow.runAsStep({
        input: transform({ plan, input }, ({ plan, input }) => ({
          items: [{ sku: input.base_sku, title: `${plan.title} (grams)` }],
        })),
      })
    )
    const itemId = transform(
      { plan, createdItems },
      ({ plan, createdItems }) =>
        plan.inventory_item_id ?? createdItems![0].id
    )

    // Keep a step that always runs right after this one. The engine undoes a step
    // early when the next one was skipped, and a weight cannot be removed before
    // the variant that uses it.
    when("weights-to-add", { plan }, ({ plan }) => plan.new_labels.length > 0).then(
      () => {
        named(createAndLinkProductOptionsToProductWorkflow.runAsStep({ input: optionChanges }), "add-weight-options")
      }
    )

    const levels = transform({ plan, input, itemId }, ({ plan, input, itemId }) => {
      const level = {
        inventory_item_id: itemId,
        location_id: plan.location_id,
        stocked_quantity: input.stock_g ?? 0,
      }
      return {
        create: plan.has_level ? [] : [level],
        update: plan.has_level && input.stock_g !== undefined ? [level] : [],
        delete: [],
      }
    })
    batchInventoryItemLevelsWorkflow.runAsStep({ input: levels })

    const variantChanges = transform({ plan, itemId }, ({ plan, itemId }) => ({
      create: plan.wanted
        .filter((variant) => !variant.id)
        .map((variant) => ({
          product_id: plan.product_id,
          title: variant.label,
          sku: variant.sku,
          weight: variant.grams,
          variant_rank: variant.rank,
          manage_inventory: true,
          options: { [WEIGHT_OPTION]: variant.label },
          prices: [{ currency_code: CURRENCY, amount: variant.price }],
          inventory_items: [
            { inventory_item_id: itemId, required_quantity: variant.grams },
          ],
        })),
      update: plan.wanted
        .filter((variant) => variant.id)
        .map((variant) => ({
          id: variant.id!,
          variant_rank: variant.rank,
          prices: [{ currency_code: CURRENCY, amount: variant.price }],
        })),
    }))
    const created = when(
      "weights-to-create",
      { variantChanges },
      ({ variantChanges }) => variantChanges.create.length > 0
    ).then(() =>
      createProductVariantsWorkflow.runAsStep({
        input: { product_variants: variantChanges.create },
      })
    )
    when(
      "weights-to-reprice",
      { variantChanges },
      ({ variantChanges }) => variantChanges.update.length > 0
    ).then(() => {
      updateProductVariantsWorkflow.runAsStep({
        input: { product_variants: variantChanges.update },
      })
    })

    when("weights-to-drop", { plan }, ({ plan }) =>
      plan.dropped_variant_ids.length > 0
    ).then(() => {
      named(deleteProductVariantsWorkflow.runAsStep({ input: { ids: plan.dropped_variant_ids } }), "delete-dropped-weights")
    })
    when("weight-options-to-drop", { plan }, ({ plan }) =>
      plan.dropped_value_ids.length > 0
    ).then(() => {
      named(createAndLinkProductOptionsToProductWorkflow.runAsStep({
          input: transform({ plan }, ({ plan }) => ({
            product_id: plan.product_id,
            update: [
              {
                product_option_id: plan.weight_option_id!,
                remove: plan.dropped_value_ids,
              },
            ],
          })),
        }), "drop-weight-options")
    })

    const rows = transform({ plan, input, created }, ({ plan, input, created }) => {
      const createdIds = new Map(
        (created ?? []).map((variant) => [variant.sku, variant.id])
      )
      return [{
        product: {
          product_id: plan.product_id,
          is_loose: true,
          price_per_kg: input.price_per_kg,
          mrp_per_kg: plan.mrp_per_kg,
        },
        variants: plan.wanted.map((variant) => ({
          variant_id: variant.id ?? createdIds.get(variant.sku)!,
          grams: variant.grams,
          mrp: variant.mrp,
        })),
      }]
    })
    saveRetailRowsStep(rows)

    emitEventStep({
      eventName: RETAIL_PRODUCT_CHANGED,
      data: { id: input.product_id },
    })
    return new WorkflowResponse(rows)
  }
)
