import { MedusaService } from "@medusajs/framework/utils"
import Banner from "./models/banner"
import RetailProduct from "./models/retail-product"
import RetailVariant from "./models/retail-variant"

class RetailModuleService extends MedusaService({
  RetailProduct,
  RetailVariant,
  Banner,
}) {}

export default RetailModuleService
