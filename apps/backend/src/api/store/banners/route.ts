import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { RETAIL_MODULE } from "../../../modules/retail"
import type RetailModuleService from "../../../modules/retail/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const retail: RetailModuleService = req.scope.resolve(RETAIL_MODULE)
  const banners = await retail.listBanners(
    { is_active: true },
    { order: { position: "ASC", created_at: "ASC" }, take: 20 }
  )
  res.json({
    banners: banners.map(({ id, image_url, alt, link }) => ({ id, image_url, alt, link })),
  })
}
