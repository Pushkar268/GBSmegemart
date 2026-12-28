import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import RetailModule from "../modules/retail"

export default defineLink(
  ProductModule.linkable.productVariant,
  RetailModule.linkable.retailVariant
)
