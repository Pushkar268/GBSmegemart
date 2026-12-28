import { model } from "@medusajs/framework/utils"

const Banner = model.define("banner", {
  id: model.id({ prefix: "ban" }).primaryKey(),
  image_url: model.text(),
  alt: model.text(),
  link: model.text().nullable(),
  position: model.number().default(0),
  is_active: model.boolean().default(true),
})

export default Banner
