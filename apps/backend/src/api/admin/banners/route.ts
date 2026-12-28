import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { RETAIL_MODULE } from "../../../modules/retail"
import type RetailModuleService from "../../../modules/retail/service"
import { createBannerWorkflow } from "../../../workflows/banners"
import type { CreateBannerBody } from "./validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const retail: RetailModuleService = req.scope.resolve(RETAIL_MODULE)
  const banners = await retail.listBanners(
    {},
    { order: { position: "ASC", created_at: "ASC" }, take: 100 }
  )
  res.json({ banners })
}

export async function POST(
  req: AuthenticatedMedusaRequest<CreateBannerBody>,
  res: MedusaResponse
) {
  const { result: banner } = await createBannerWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.json({ banner })
}
