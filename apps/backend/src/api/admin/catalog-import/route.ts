import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { parseCatalogCsv } from "../../../lib/catalog-csv"
import { planCatalogImport } from "../../../lib/plan-catalog-import"
import { importCatalogWorkflow } from "../../../workflows/import-catalog"
import type { CatalogImportBody } from "./validators"

export async function POST(
  req: AuthenticatedMedusaRequest<CatalogImportBody>,
  res: MedusaResponse
) {
  const { csv, dry_run } = req.validatedBody
  const parsed = parseCatalogCsv(csv)
  if (parsed.errors.length) {
    res.status(422).json({ errors: parsed.errors })
    return
  }

  // One import at a time: a second one waits for the first, then plans afresh.
  await req.scope.resolve(Modules.LOCKING).execute(
    "catalog-import",
    async () => {
      const plan = await planCatalogImport(req.scope, parsed.products)
      if (plan.errors.length) {
        res.status(422).json({ errors: plan.errors })
        return
      }
      if (!dry_run) {
        await importCatalogWorkflow(req.scope).run({ input: plan })
      }
      res.json({ created: plan.create.length, updated: plan.update.length })
    },
    { timeout: 30 }
  )
}
