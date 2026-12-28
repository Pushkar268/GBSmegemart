import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { setLooseProductWorkflow } from "../../../../../workflows/set-loose-product"
import { readRetail } from "../../read-retail"
import type { LooseProductBody } from "../../validators"

export async function POST(
  req: AuthenticatedMedusaRequest<LooseProductBody>,
  res: MedusaResponse
) {
  await setLooseProductWorkflow(req.scope).run({
    input: { ...req.validatedBody, product_id: req.params.id },
  })
  res.json({ retail: await readRetail(req.scope, req.params.id) })
}
