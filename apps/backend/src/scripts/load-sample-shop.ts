import { readFileSync } from "fs"
import { join } from "path"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  batchLinkProductsToCollectionWorkflow,
  createCollectionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { parseCatalogCsv } from "../lib/catalog-csv"
import { planCatalogImport } from "../lib/plan-catalog-import"
import { RETAIL_MODULE } from "../modules/retail"
import type RetailModuleService from "../modules/retail/service"
import { createBannerWorkflow } from "../workflows/banners"
import { importCatalogWorkflow } from "../workflows/import-catalog"

const DOCS = join(process.cwd(), "../../docs")

const ROWS = [
  {
    title: "Daily needs",
    handle: "daily-needs",
    codes: ["SM-OIL", "SM-SALT", "SM-RICE", "SM-ONION", "EX-TOMATO", "SM-POWDER", "EX-SOAP", "SM-DIAPER"],
  },
  {
    title: "For the family",
    handle: "for-the-family",
    codes: ["EX-KURTA", "SM-SANDAL", "SM-BLOCKS", "SM-LONG"],
  },
]

const BANNERS = [
  { image_url: "/sample/banner-1.svg", alt: "Sample offer: sunflower oil at ₹90", link: "/in/categories/grocery" },
  { image_url: "/sample/banner-2.svg", alt: "Sample offer: cotton kurtas at ₹499", link: "/in/categories/fashion" },
]

/**
 * Fills a development shop with made-up products, rows and banners, for the
 * browser tests and for trying things out. Safe to repeat.
 */
export default async function loadSampleShop({ container }: ExecArgs) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The sample shop is for development only")
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  // On a new database the search index stays empty until it is first filled, and
  // every import event would log an error until then.
  const search = container.resolve(Modules.SEARCH)
  await search.reindex({ index: "product" })

  for (const file of ["catalog-template.csv", "sample-shop.csv"]) {
    const parsed = parseCatalogCsv(readFileSync(join(DOCS, file), "utf8"))
    const plan = await planCatalogImport(container, parsed.products)
    const errors = [...parsed.errors, ...plan.errors]
    if (errors.length) {
      throw new Error(`${file}: ${JSON.stringify(errors)}`)
    }
    await importCatalogWorkflow(container).run({ input: plan })
  }

  for (const { title, handle, codes } of ROWS) {
    const { data: existing } = await query.graph({
      entity: "product_collection",
      fields: ["id"],
      filters: { handle },
    })
    const id =
      existing[0]?.id ??
      (
        await createCollectionsWorkflow(container).run({
          input: { collections: [{ title, handle }] },
        })
      ).result[0].id
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id"],
      filters: { external_id: codes },
    })
    await batchLinkProductsToCollectionWorkflow(container).run({
      input: { id, add: products.map((product) => product.id) },
    })
  }

  const retail: RetailModuleService = container.resolve(RETAIL_MODULE)
  if (!(await retail.listBanners({}, { take: 1 })).length) {
    for (const banner of BANNERS) {
      await createBannerWorkflow(container).run({ input: banner })
    }
  }

  // This process ends before its events are handled, so fill the index here.
  await search.reindex({ index: "product" })

  const { data: keys } = await query.graph({
    entity: "api_key",
    fields: ["token"],
    filters: { title: "Storefront" },
  })
  console.log(`NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${keys[0].token}`)
}
