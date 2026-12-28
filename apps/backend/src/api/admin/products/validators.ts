import { z } from "@medusajs/framework/zod"

export const RetailDetailsSchema = z.object({
  brand: z.string().trim().nullish(),
  hsn_code: z.string().trim().nullish(),
  gst_rate: z.number().optional(),
  variants: z
    .array(z.object({ variant_id: z.string(), mrp: z.number().nullable() }))
    .optional(),
})
export type RetailDetailsBody = z.infer<typeof RetailDetailsSchema>

export const LooseProductSchema = z.object({
  base_sku: z.string().trim(),
  price_per_kg: z.number(),
  mrp_per_kg: z.number().nullish(),
  weights_g: z.array(z.number()),
  stock_g: z.number().optional(),
})
export type LooseProductBody = z.infer<typeof LooseProductSchema>
