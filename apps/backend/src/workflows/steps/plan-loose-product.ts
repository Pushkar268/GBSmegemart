import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { assertWeight, priceForWeight, weightLabel } from "../../lib/loose-pricing"
import { assertMrp } from "../../lib/retail-rules"
import { STOCK_LOCATION_NAME } from "../../lib/shop"
import type { LooseProductInput } from "../set-loose-product"

export const WEIGHT_OPTION = "Weight"

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

export function assertLooseInput(input: LooseProductInput) {
  if (!input.weights_g.length) {
    throw invalid("Choose at least one weight")
  }
  input.weights_g.forEach(assertWeight)
  if (!input.base_sku.trim()) {
    throw invalid("Stock code is required")
  }
  if (!Number.isFinite(input.price_per_kg) || input.price_per_kg <= 0) {
    throw invalid("Price per kg must be above 0")
  }
  if (input.mrp_per_kg != null) {
    assertMrp(input.mrp_per_kg, input.price_per_kg)
  }
  if (
    input.stock_g !== undefined &&
    (!Number.isInteger(input.stock_g) || input.stock_g < 0)
  ) {
    throw invalid("Stock must be a whole number of grams, 0 or more")
  }
}

/** Reads the product as it is and works out what has to change. Writes nothing. */
export const planLooseProductStep = createStep(
  "plan-loose-product",
  async (input: LooseProductInput, { container }) => {
    assertLooseInput(input)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    const [{ data: products }, { data: items }, { data: locations }] =
      await Promise.all([
        query.graph(
          {
            entity: "product",
            fields: [
              "id",
              "title",
              "options.id",
              "options.title",
              "options.values.id",
              "options.values.value",
              "variants.id",
              "variants.sku",
              "variants.inventory_items.inventory_item_id",
              "variants.inventory_items.inventory.sku",
              "retail_product.is_loose",
              "retail_product.mrp_per_kg",
            ],
            filters: { id: input.product_id },
          },
          { throwIfKeyNotFound: true }
        ),
        query.graph({
          entity: "inventory_item",
          fields: ["id", "variants.product_id", "location_levels.location_id"],
          filters: { sku: input.base_sku },
        }),
        query.graph({
          entity: "stock_location",
          fields: ["id"],
          filters: { name: STOCK_LOCATION_NAME },
        }),
      ])
    const product = products[0] as any
    const locationId = locations[0]?.id
    if (!locationId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Stock location "${STOCK_LOCATION_NAME}" is missing`
      )
    }

    const item = items[0] as any
    const owners = (item?.variants ?? []).filter(Boolean)
    if (item && !owners.every((v: any) => v.product_id === product.id)) {
      throw invalid(`Stock code ${input.base_sku} is already used by another product`)
    }

    const weightOption = product.options.find(
      (option: any) => option.title === WEIGHT_OPTION
    )
    const alreadyLoose = Boolean(product.retail_product?.is_loose && weightOption)
    const currentCode =
      product.variants[0]?.inventory_items?.[0]?.inventory?.sku
    if (alreadyLoose && currentCode && currentCode !== input.base_sku) {
      throw invalid(
        `This product's stock code cannot be changed (it is ${currentCode})`
      )
    }

    // Left out means "keep the MRP it has", which must still cover the new price.
    const mrpPerKg =
      input.mrp_per_kg === undefined
        ? ((product.retail_product?.mrp_per_kg as number | null) ?? null)
        : input.mrp_per_kg
    if (mrpPerKg !== null) {
      assertMrp(mrpPerKg, input.price_per_kg)
    }

    const weights = [...new Set(input.weights_g)].sort((a, b) => a - b)
    const wanted = weights.map((grams) => ({
      grams,
      sku: `${input.base_sku}-${grams}G`,
      label: weightLabel(grams),
      price: priceForWeight(input.price_per_kg, grams),
      mrp: mrpPerKg === null ? null : priceForWeight(mrpPerKg, grams),
    }))
    const current: any[] = alreadyLoose ? product.variants : []
    const idBySku = new Map(current.map((variant) => [variant.sku, variant.id]))
    const wantedSkus = new Set(wanted.map((variant) => variant.sku))
    const values: any[] = alreadyLoose ? weightOption.values : []
    const wantedLabels = new Set(wanted.map((variant) => variant.label))
    const existingLabels = new Set(values.map((value) => value.value))
    // An ordinary product counts pieces, so switching it starts a new stock figure.
    const reusedItem = alreadyLoose ? item : undefined

    return new StepResponse({
      product_id: product.id as string,
      title: product.title as string,
      location_id: locationId as string,
      mrp_per_kg: mrpPerKg,
      wanted: wanted.map((variant, rank) => ({
        ...variant,
        rank,
        id: idBySku.get(variant.sku) as string | undefined,
      })),
      // Ordinary variants go before the options change; dropped weights go last,
      // because removing the final user of a stock figure deletes the figure.
      ordinary_variant_ids: (alreadyLoose
        ? []
        : product.variants.map((variant: any) => variant.id)) as string[],
      dropped_variant_ids: current
        .filter((variant) => !wantedSkus.has(variant.sku))
        .map((variant) => variant.id as string),
      weight_option_id: alreadyLoose ? (weightOption.id as string) : null,
      old_option_ids: (alreadyLoose
        ? []
        : product.options.map((option: any) => option.id)) as string[],
      new_labels: wanted
        .map((variant) => variant.label)
        .filter((label) => !existingLabels.has(label)),
      dropped_value_ids: values
        .filter((value) => !wantedLabels.has(value.value))
        .map((value) => value.id as string),
      inventory_item_id: (reusedItem?.id as string | undefined) ?? null,
      has_level: Boolean(
        reusedItem?.location_levels?.some(
          (level: any) => level?.location_id === locationId
        )
      ),
    })
  }
)
