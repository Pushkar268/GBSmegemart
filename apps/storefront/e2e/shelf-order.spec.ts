import { HttpTypes } from "@medusajs/types"
import { expect, test } from "@playwright/test"
import { inShelfOrder } from "../src/lib/util/shelf-order"

const variant = (value: string, variant_rank: number, grams?: number) => ({
  title: value,
  variant_rank,
  retail_variant: grams ? { grams } : null,
  options: [{ option_id: "opt", value }],
})
const product = (...variants: ReturnType<typeof variant>[]) =>
  ({
    variants,
    options: [{ id: "opt", values: variants.map(({ title }) => ({ value: title })) }],
  }) as unknown as HttpTypes.StoreProduct
const shown = ({ variants, options }: HttpTypes.StoreProduct) => [
  variants!.map((v) => v.title),
  options![0].values!.map((v) => v.value),
]

test("weights go from light to heavy, even one added later", () => {
  const rice = product(variant("1 kg", 1, 1000), variant("500 g", 0, 500), variant("250 g", 0, 250))
  const order = ["250 g", "500 g", "1 kg"]
  expect(shown(inShelfOrder(rice))).toEqual([order, order])
})

test("sizes keep the shop's order", () => {
  const kurta = product(variant("L", 2), variant("S", 0), variant("M", 1))
  const order = ["S", "M", "L"]
  expect(shown(inShelfOrder(kurta))).toEqual([order, order])
})
