import { model } from "@medusajs/framework/utils"

const RetailProduct = model.define("retail_product", {
  id: model.id({ prefix: "rprod" }).primaryKey(),
  product_id: model.text().unique(),
  brand: model.text().nullable(),
  hsn_code: model.text().nullable(),
  gst_rate: model.float().default(0),
  is_loose: model.boolean().default(false),
  price_per_kg: model.bigNumber().nullable(),
  mrp_per_kg: model.bigNumber().nullable(),
})

export default RetailProduct
