import { z } from "@medusajs/framework/zod"

export const CatalogImportSchema = z.object({
  csv: z.string(),
  dry_run: z.boolean(),
})

export type CatalogImportBody = z.infer<typeof CatalogImportSchema>
