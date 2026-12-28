import { z } from "@medusajs/framework/zod"

// A single leading slash only: "//site.com" is a link to another site.
const imageUrl = z
  .string()
  .trim()
  .regex(/^(\/(?!\/)|https?:\/\/)\S+$/i, "Upload a picture for the banner")
const link = z
  .string()
  .trim()
  .regex(/^(\/(?![/\\])|https:\/\/)\S*$/i, "A link must start with / or https://")

export const CreateBannerSchema = z.object({
  image_url: imageUrl,
  alt: z.string().trim().min(1, "Describe the banner in a few words"),
  link: link.nullish(),
  position: z.number().int().optional(),
  is_active: z.boolean().optional(),
})
export type CreateBannerBody = z.infer<typeof CreateBannerSchema>

export const UpdateBannerSchema = CreateBannerSchema.partial()
export type UpdateBannerBody = z.infer<typeof UpdateBannerSchema>
