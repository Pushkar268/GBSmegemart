import { model } from "@medusajs/framework/utils"

const RetailVariant = model.define("retail_variant", {
  id: model.id({ prefix: "rvar" }).primaryKey(),
  variant_id: model.text().unique(),
  mrp: model.bigNumber().nullable(),
  /** Weight of one pack of a loose item. */
  grams: model.number().nullable(),
})

export default RetailVariant
