import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  deleteBannerWorkflow,
  updateBannerWorkflow,
} from "../../../../workflows/banners"
import type { UpdateBannerBody } from "../validators"

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateBannerBody>,
  res: MedusaResponse
) {
  const { result: banner } = await updateBannerWorkflow(req.scope).run({
    input: { ...req.validatedBody, id: req.params.id },
  })
  res.json({ banner })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  await deleteBannerWorkflow(req.scope).run({ input: { id } })
  res.json({ id, object: "banner", deleted: true })
}
