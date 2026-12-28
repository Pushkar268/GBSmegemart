import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { setRetailDetailsWorkflow } from "../../../../../workflows/set-retail-details"
import { readRetail } from "../../read-retail"
import type { RetailDetailsBody } from "../../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ retail: await readRetail(req.scope, req.params.id) })
}

export async function POST(
  req: AuthenticatedMedusaRequest<RetailDetailsBody>,
  res: MedusaResponse
) {
  await setRetailDetailsWorkflow(req.scope).run({
    input: { ...req.validatedBody, product_id: req.params.id },
  })
  res.json({ retail: await readRetail(req.scope, req.params.id) })
}
