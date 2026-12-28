import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { CURRENCY } from "../lib/shop"
import { assertGstRate, assertHsnCode, assertMrp } from "../lib/retail-rules"
import { saveRetailRowsStep } from "./steps/save-retail-rows"

export type RetailDetailsInput = {
  product_id: string
  brand?: string | null
  hsn_code?: string | null
  gst_rate?: number
  variants?: { variant_id: string; mrp: number | null }[]
}

export const RETAIL_PRODUCT_CHANGED = "retail.product.changed"

const validateRetailDetailsStep = createStep(
  "validate-retail-details",
  async (input: RetailDetailsInput, { container }) => {
    if (input.gst_rate !== undefined) {
      assertGstRate(input.gst_rate)
    }
    if (input.hsn_code) {
      assertHsnCode(input.hsn_code)
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph(
      {
        entity: "product",
        fields: [
          "id",
          "variants.id",
          "variants.prices.amount",
          "variants.prices.currency_code",
        ],
        filters: { id: input.product_id },
      },
      { throwIfKeyNotFound: true }
    )
    const variants = new Map<string, any>(
      (data[0].variants ?? []).map((variant: any) => [variant.id, variant])
    )

    for (const { variant_id, mrp } of input.variants ?? []) {
      const variant = variants.get(variant_id)
      if (!variant) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Variant ${variant_id} does not belong to this product`
        )
      }
      if (mrp === null) {
        continue
      }
      for (const price of variant.prices ?? []) {
        if (price.currency_code === CURRENCY) {
          assertMrp(mrp, Number(price.amount))
        }
      }
    }
    return new StepResponse(undefined)
  }
)

export const setRetailDetailsWorkflow = createWorkflow(
  "set-retail-details",
  (input: RetailDetailsInput) => {
    validateRetailDetailsStep(input)

    const rows = transform({ input }, ({ input }) => {
      const { variants, ...product } = input
      return [{ product, variants: variants ?? [] }]
    })
    saveRetailRowsStep(rows)

    emitEventStep({
      eventName: RETAIL_PRODUCT_CHANGED,
      data: { id: input.product_id },
    })
    return new WorkflowResponse(rows)
  }
)
