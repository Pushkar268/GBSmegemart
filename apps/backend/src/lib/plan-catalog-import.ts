import { createHash } from "crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type {
  CatalogProduct,
  CatalogRowError,
  CatalogVariant,
} from "./catalog-csv"
import { SALES_CHANNEL_NAME, STOCK_LOCATION_NAME } from "./shop"

export type ExistingVariant = {
  id: string
  sku: string | null
  options?: { value: string; option?: { title: string } | null }[]
  retail_variant?: { mrp: number | null } | null
  inventory_items?: { inventory_item_id: string }[]
}

export type ExistingProduct = {
  id: string
  external_id: string
  thumbnail: string | null
  images: { url: string }[]
  categories: { id: string; name: string }[]
  options: { id: string; title: string; values: { value: string }[] }[]
  variants: ExistingVariant[]
  retail_product?: { is_loose: boolean; mrp_per_kg: number | null } | null
}

export type CatalogPlan = {
  errors: CatalogRowError[]
  create: CatalogProduct[]
  update: { file: CatalogProduct; shop: ExistingProduct }[]
  category_ids: Record<string, string>
  sales_channel_id: string
  location_id: string
}

const CHUNK = 500

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size))
  }
  return chunks
}

/** The options a file row describes, by title. */
export function variantOptions(variant: Pick<CatalogVariant, "size" | "color">) {
  const options: Record<string, string> = {}
  if (variant.size) options.Size = variant.size
  if (variant.color) options.Colour = variant.color
  return Object.keys(options).length ? options : { Pack: "Standard" }
}

const slug = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")

/** The product's web address: readable, and unique because it includes the code. */
export function handleFor({ name, code }: Pick<CatalogProduct, "name" | "code">) {
  const plainCode = slug(code)
  // Codes such as "A.1" and "A-1" look the same once simplified.
  const suffix =
    plainCode === code.toLowerCase()
      ? ""
      : createHash("sha256").update(code).digest("hex").slice(0, 6)
  return [slug(name), plainCode, suffix].filter(Boolean).join("-")
}

const looseSkus = (product: CatalogProduct) =>
  product.loose
    ? product.loose.weights_g.map((grams) => `${product.loose!.sku}-${grams}G`)
    : []

/** Compares the file with the shop. Reads only. */
export async function planCatalogImport(
  container: MedusaContainer,
  products: CatalogProduct[]
): Promise<CatalogPlan> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const read = async (entity: string, fields: string[], key: string, values: string[]) => {
    const rows: any[] = []
    for (const part of chunk([...new Set(values)], CHUNK)) {
      const { data } = await query.graph({ entity, fields, filters: { [key]: part } } as any)
      rows.push(...data)
    }
    return rows
  }

  const variants = products.flatMap((product) => product.variants ?? [])
  const variantSkus = [
    ...variants.map((variant) => variant.sku),
    ...products.flatMap(looseSkus),
  ]
  const stockCodes = [
    ...variants.map((variant) => variant.sku),
    ...products.flatMap((product) => (product.loose ? [product.loose.sku] : [])),
  ]

  const inShop: ExistingProduct[] = await read(
    "product",
    [
      "id",
      "external_id",
      "thumbnail",
      "images.url",
      "categories.id",
      "categories.name",
      "options.id",
      "options.title",
      "options.values.value",
      "variants.id",
      "variants.sku",
      "variants.options.value",
      "variants.options.option.title",
      "variants.retail_variant.mrp",
      "variants.inventory_items.inventory_item_id",
      "retail_product.is_loose",
      "retail_product.mrp_per_kg",
    ],
    "external_id",
    products.map((product) => product.code)
  )
  const handleOwners = await read(
    "product",
    ["id", "title", "handle"],
    "handle",
    products.map(handleFor)
  )
  const owner = ["id", "sku", "barcode", "product.id", "product.title"]
  const skuOwners = await read("product_variant", owner, "sku", variantSkus)
  const barcodeOwners = await read(
    "product_variant",
    owner,
    "barcode",
    variants.flatMap((variant) => (variant.barcode ? [variant.barcode] : []))
  )
  const stockOwners = await read(
    "inventory_item",
    ["id", "sku", "variants.product_id", "variants.product.title"],
    "sku",
    stockCodes
  )
  const [{ data: categories }, { data: channels }, { data: locations }] =
    await Promise.all([
      query.graph({ entity: "product_category", fields: ["id", "name", "parent_category_id"] }),
      query.graph({ entity: "sales_channel", fields: ["id"], filters: { name: SALES_CHANNEL_NAME } }),
      query.graph({ entity: "stock_location", fields: ["id"], filters: { name: STOCK_LOCATION_NAME } }),
    ])
  if (!channels[0] || !locations[0]) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `The sales channel "${SALES_CHANNEL_NAME}" or the stock location "${STOCK_LOCATION_NAME}" is missing`
    )
  }

  const shopByCode = new Map(inShop.map((product) => [product.external_id, product]))
  const byHandle = new Map(handleOwners.map((product) => [product.handle, product]))
  const bySku = new Map(skuOwners.map((variant) => [variant.sku, variant]))
  const byBarcode = new Map(barcodeOwners.map((variant) => [variant.barcode, variant]))
  const byStockCode = new Map(stockOwners.map((item) => [item.sku, item]))
  const categoryIds = Object.fromEntries(
    categories
      .filter((category) => !category.parent_category_id)
      .map((category) => [category.name, category.id])
  )

  const errors: CatalogRowError[] = []
  const plan: CatalogPlan = {
    errors,
    create: [],
    update: [],
    category_ids: categoryIds,
    sales_channel_id: channels[0].id,
    location_id: locations[0].id,
  }

  for (const file of products) {
    const shop = shopByCode.get(file.code)
    const report = (row: number, column: string, message: string) =>
      errors.push({ row, column, message })

    if (!categoryIds[file.department]) {
      report(file.row, "department", `The department "${file.department}" is missing from the shop`)
    }
    checkStockCodes(file, shop)
    if (shop) {
      checkAgainstShop(file, shop, report)
      plan.update.push({ file, shop })
    } else {
      const other = byHandle.get(handleFor(file))
      if (other) {
        report(file.row, "product_code", `Its web address would be the same as that of "${other.title}" in the shop. Use a different code or name`)
      }
      plan.create.push(file)
    }

    function checkStockCodes(product: CatalogProduct, existing?: ExistingProduct) {
      const rows = product.loose
        ? [
            { row: product.row, sku: product.loose.sku, barcode: undefined },
            ...looseSkus(product).map((sku) => ({ row: product.row, sku, barcode: undefined })),
          ]
        : product.variants!
      for (const { row, sku, barcode } of rows) {
        const variant = bySku.get(sku)
        const item = byStockCode.get(sku)
        const itemOwners = (item?.variants ?? []).filter(Boolean)
        const other =
          variant && variant.product?.id !== existing?.id
            ? variant.product
            : itemOwners.find((owner: any) => owner.product_id !== existing?.id)?.product
        if (other) {
          report(row, "sku", `"${sku}" already belongs to "${other.title}" in the shop`)
          break
        }
        if (item && !itemOwners.length) {
          report(row, "sku", `"${sku}" is an unused stock item in the shop. Delete it under Inventory first`)
          break
        }
        const holder = barcode ? byBarcode.get(barcode) : undefined
        if (holder && holder.sku !== sku) {
          report(row, "barcode", `"${barcode}" already belongs to "${holder.product?.title}" in the shop`)
        }
      }
    }
  }
  return plan
}

const optionsOf = (variant: ExistingVariant): Record<string, string> =>
  Object.fromEntries(
    (variant.options ?? []).map(({ option, value }) => [option?.title ?? "", value])
  )

function checkAgainstShop(
  file: CatalogProduct,
  shop: ExistingProduct,
  report: (row: number, column: string, message: string) => void
) {
  const isLoose = Boolean(shop.retail_product?.is_loose)

  if (file.loose) {
    const { sku, price_per_kg, mrp_per_kg } = file.loose
    const current = shop.variants[0]?.sku
    if (isLoose && current && current.replace(/-\d+G$/, "") !== sku) {
      report(file.row, "sku", `The sku of a loose item cannot change (it is "${current.replace(/-\d+G$/, "")}")`)
    }
    const mrp = mrp_per_kg ?? shop.retail_product?.mrp_per_kg
    if (mrp != null && mrp < price_per_kg) {
      report(file.row, "mrp", `The new price is above the MRP in the shop (₹${mrp}). Fill in the new MRP`)
    }
    return
  }

  if (isLoose) {
    report(file.row, "loose_weights_g", "This is a loose item in the shop. Fill in its weights")
    return
  }
  const shopOptions = shop.options.map((option) => option.title).sort().join(", ")
  for (const variant of file.variants!) {
    const existing = shop.variants.find((candidate) => candidate.sku === variant.sku)
    if (!existing) {
      const fileOptions = Object.keys(variantOptions(variant)).sort().join(", ")
      if (fileOptions !== shopOptions) {
        report(variant.row, "size", `This product is sold by ${shopOptions} in the shop, but the file gives ${fileOptions}`)
        continue
      }
      const wanted = Object.entries(variantOptions(variant))
      const twin = shop.variants.find((candidate) => {
        const current = optionsOf(candidate)
        return wanted.every(([title, value]) => current[title] === value)
      })
      if (twin) {
        report(variant.row, "sku", `The shop already has this one with the sku "${twin.sku ?? ""}". Use that sku, or change it on the product's own page first`)
      }
      continue
    }
    const current = optionsOf(existing)
    for (const [column, title] of [["size", "Size"], ["color", "Colour"]] as const) {
      if (variant[column] && variant[column] !== current[title]) {
        report(
          variant.row,
          column,
          `In the shop "${variant.sku}" is ${current[title] ? `"${current[title]}"` : `sold without a ${column}`}. An import cannot change that: correct it on the product's own page first`
        )
      }
    }
    const mrp = variant.mrp ?? existing.retail_variant?.mrp
    if (mrp != null && mrp < variant.price) {
      report(variant.row, "mrp", `The new price is above the MRP in the shop (₹${mrp}). Fill in the new MRP`)
    }
  }
}
