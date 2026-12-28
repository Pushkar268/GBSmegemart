import Papa from "papaparse"
import { priceForWeight } from "./loose-pricing"
import { GST_RATES, isHsnCode } from "./retail-rules"
import { DEPARTMENTS } from "./shop"

export const CATALOG_COLUMNS = [
  "product_code",
  "name",
  "department",
  "brand",
  "description",
  "size",
  "color",
  "sku",
  "barcode",
  "price",
  "mrp",
  "stock",
  "safety_buffer",
  "loose_weights_g",
  "hsn_code",
  "gst_rate",
  "image_url",
  "publish",
] as const

type Column = (typeof CATALOG_COLUMNS)[number]
const REQUIRED: Column[] = ["product_code", "name", "department", "sku", "price"]

/** `row` is the row number the spreadsheet shows: row 2 is the first product. */
export type CatalogRowError = { row: number; column: string; message: string }

export type CatalogVariant = {
  sku: string
  barcode?: string
  size?: string
  color?: string
  price: number
  mrp?: number
  stock?: number
  row: number
}

export type CatalogLoose = {
  sku: string
  price_per_kg: number
  mrp_per_kg?: number
  weights_g: number[]
  stock_g?: number
}

/** A field left out was blank in the file, which means "leave it as it is". */
export type CatalogProduct = {
  code: string
  name: string
  department: string
  row: number
  publish?: boolean
  brand?: string
  description?: string
  image_url?: string
  hsn_code?: string
  gst_rate?: number
  loose?: CatalogLoose
  variants?: CatalogVariant[]
}

type Cells = Record<Column, string>
type Report = (column: string, message: string) => void

/** Accepts 1200, 1,200 and 1,20,000. Returns undefined when it is not a number. */
function toNumber(text: string): number | undefined {
  return /^(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d+)?$/.test(text)
    ? Number(text.replace(/,/g, ""))
    : undefined
}

function readMoney(cells: Cells, column: Column, report: Report) {
  const text = cells[column]
  if (!text) {
    return undefined
  }
  const value = toNumber(text)
  if (value === undefined || value <= 0) {
    report(column, `"${text}" is not a price above 0`)
    return undefined
  }
  if (!Number.isInteger(Number((value * 100).toFixed(6)))) {
    report(column, `"${text}" has more than two decimal places`)
    return undefined
  }
  return value
}

/** Stock to sell, in pieces or, for loose items, whole grams. */
function readStock(cells: Cells, loose: boolean, report: Report) {
  const read = (column: "stock" | "safety_buffer") => {
    const text = cells[column]
    if (!text) {
      return undefined
    }
    const value = toNumber(text)
    if (value === undefined) {
      report(column, `"${text}" is not a number of 0 or more`)
      return undefined
    }
    if (loose) {
      return Math.round(value * 1000)
    }
    if (!Number.isInteger(value)) {
      report(column, `"${text}" must be a whole number of pieces`)
      return undefined
    }
    return value
  }
  const stock = read("stock")
  const buffer = read("safety_buffer") ?? 0
  return stock === undefined ? undefined : Math.max(0, stock - buffer)
}

function readWeights(cells: Cells, report: Report) {
  const parts = cells.loose_weights_g.split("|").map((part) => part.trim())
  if (!parts.every((part) => /^[1-9]\d*$/.test(part))) {
    report("loose_weights_g", "Write whole grams with | between them, such as 250|500|1000")
    return undefined
  }
  return [...new Set(parts.map(Number))].sort((a, b) => a - b)
}

function readProductFields(cells: Cells, row: number, report: Report) {
  const department = DEPARTMENTS.find(
    (name) => name.toLowerCase() === cells.department.toLowerCase()
  )
  if (cells.department && !department) {
    report("department", `"${cells.department}" is not one of ${DEPARTMENTS.join(", ")}`)
  }
  // Excel's plain "CSV" type replaces Hindi letters with question marks.
  for (const column of ["name", "description", "brand"] as const) {
    if (/\uFFFD|\?{3}/.test(cells[column])) {
      report(column, 'Some letters were lost. Save the file as "CSV UTF-8" and try again')
    }
  }
  if (cells.image_url && !/^https?:\/\/\S+$/i.test(cells.image_url)) {
    report("image_url", "Must be a web link starting with https://")
  }
  if (cells.hsn_code && !isHsnCode(cells.hsn_code)) {
    report(
      "hsn_code",
      /^(\d{3}|\d{5}|\d{7})$/.test(cells.hsn_code)
        ? `Excel may have dropped the 0 at the start. Format the column as Text and type 0${cells.hsn_code}`
        : "An HSN code has 4, 6 or 8 digits"
    )
  }
  const gst = cells.gst_rate ? toNumber(cells.gst_rate.replace(/%$/, "")) : undefined
  if (cells.gst_rate && !(GST_RATES as readonly (number | undefined)[]).includes(gst)) {
    report("gst_rate", `Must be one of ${GST_RATES.join(", ")}`)
  }
  const publish = cells.publish.toLowerCase()
  if (publish && publish !== "yes" && publish !== "no") {
    report("publish", 'Write "yes" or "no"')
  }

  const product: CatalogProduct = {
    code: cells.product_code,
    name: cells.name,
    department: department ?? cells.department,
    row,
  }
  if (publish) product.publish = publish === "yes"
  if (cells.brand) product.brand = cells.brand
  if (cells.description) product.description = cells.description
  if (cells.image_url) product.image_url = cells.image_url
  if (cells.hsn_code) product.hsn_code = cells.hsn_code
  if (gst !== undefined) product.gst_rate = gst
  return product
}

const SHARED_FIELDS = [
  ["name", "name"],
  ["department", "department"],
  ["brand", "brand"],
  ["description", "description"],
  ["image_url", "image_url"],
  ["hsn_code", "hsn_code"],
  ["gst_rate", "gst_rate"],
  ["publish", "publish"],
] as const

/** Adds one row's shared fields to its product, which must not contradict them. */
function mergeProduct(target: CatalogProduct, source: CatalogProduct, report: Report) {
  for (const [field, column] of SHARED_FIELDS) {
    const value = source[field]
    if (value === undefined || value === "") {
      continue
    }
    if (target[field] === undefined) {
      Object.assign(target, { [field]: value })
    } else if (target[field] !== value) {
      report(column, `Differs from row ${target.row}, which has the same product_code`)
    }
  }
}

function addVariant(product: CatalogProduct, variant: CatalogVariant, report: Report) {
  const others = (product.variants ??= [])
  for (const column of ["size", "color"] as const) {
    if (others.length && Boolean(others[0][column]) !== Boolean(variant[column])) {
      report(column, `Fill this in on every row of the product, or on none (see row ${others[0].row})`)
      return
    }
  }
  const twin = others.find(
    (other) => other.size === variant.size && other.color === variant.color
  )
  if (twin) {
    report("size", `Row ${twin.row} is the same product with the same size and color`)
    return
  }
  others.push(variant)
}

function readHeader(header: string[]): CatalogRowError[] {
  const errors: CatalogRowError[] = []
  for (const column of REQUIRED) {
    if (!header.includes(column)) {
      errors.push({ row: 1, column, message: `The column "${column}" is missing` })
    }
  }
  header.forEach((name, index) => {
    if (name && !(CATALOG_COLUMNS as readonly string[]).includes(name)) {
      errors.push({ row: 1, column: name, message: `"${name}" is not a known column` })
    } else if (name && header.indexOf(name) !== index) {
      errors.push({ row: 1, column: name, message: `The column "${name}" appears twice` })
    }
  })
  return errors
}

/** Reads and checks the whole file. Nothing may be saved while `errors` has entries. */
export function parseCatalogCsv(text: string): {
  products: CatalogProduct[]
  errors: CatalogRowError[]
} {
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { delimiter: "," })
  const [headerRow, ...rows] = parsed.data
  if (!headerRow?.some((name) => name.trim())) {
    return { products: [], errors: [{ row: 1, column: "", message: "The file is empty" }] }
  }
  const header = headerRow.map((name) => name.trim().toLowerCase())
  const headerErrors = readHeader(header)
  if (headerErrors.length) {
    return { products: [], errors: headerErrors }
  }
  const broken = parsed.errors.find((error) => error.type === "Quotes")
  if (broken) {
    return {
      products: [],
      errors: [
        {
          row: (broken.row ?? 0) + 1,
          column: "",
          message: 'A quotation mark (") is not closed',
        },
      ],
    }
  }

  const errors: CatalogRowError[] = []
  const products = new Map<string, CatalogProduct>()
  const codeRows = new Map<string, { code: string; row: number }>()
  const skuRows = new Map<string, number>()
  const barcodeRows = new Map<string, number>()

  rows.forEach((values, index) => {
    if (values.every((value) => !value.trim())) {
      return
    }
    const row = index + 2
    const report: Report = (column, message) => errors.push({ row, column, message })
    const cells = Object.fromEntries(
      CATALOG_COLUMNS.map((column) => {
        const position = header.indexOf(column)
        return [column, position < 0 ? "" : (values[position] ?? "").trim()]
      })
    ) as Cells

    for (const column of REQUIRED) {
      if (!cells[column]) {
        report(column, "This cell is required")
      }
    }

    for (const column of ["product_code", "sku", "barcode"] as const) {
      if (/^\d+(\.\d+)?e\+?\d+$/i.test(cells[column])) {
        report(column, "Excel has shortened this number. Format the column as Text and type it again")
        cells[column] = ""
      }
    }
    const twinRow = codeRows.get(cells.product_code.toLowerCase())
    if (twinRow && twinRow.code !== cells.product_code) {
      report("product_code", `Same as "${twinRow.code}" on row ${twinRow.row} except for capital letters`)
    } else if (cells.product_code) {
      codeRows.set(cells.product_code.toLowerCase(), { code: cells.product_code, row })
    }

    const isLoose = Boolean(cells.loose_weights_g)
    const fields = readProductFields(cells, row, report)
    const price = readMoney(cells, "price", report)
    const mrp = readMoney(cells, "mrp", report)
    const stock = readStock(cells, isLoose, report)
    if (price !== undefined && mrp !== undefined && mrp < price) {
      report("mrp", "MRP must be at least the selling price")
    }

    const existing = products.get(cells.product_code)
    if (existing) {
      mergeProduct(existing, fields, report)
    }
    const product = existing ?? fields
    if (cells.product_code) {
      products.set(cells.product_code, product)
    }

    const claimSku = (sku: string) => {
      const usedOn = skuRows.get(sku)
      if (usedOn !== undefined) {
        report("sku", `"${sku}" is already used on row ${usedOn}`)
      } else {
        skuRows.set(sku, row)
      }
    }
    if (cells.sku) {
      claimSku(cells.sku)
    }

    if (isLoose || product.loose) {
      if (existing) {
        report("product_code", "A loose item needs one row only; list every weight in loose_weights_g")
        return
      }
      for (const column of ["size", "color", "barcode"] as const) {
        if (cells[column]) {
          report(column, "Loose items cannot have this")
        }
      }
      const weights = readWeights(cells, report)
      if (!weights || price === undefined) {
        return
      }
      if (cells.sku) {
        weights.forEach((grams) => claimSku(`${cells.sku}-${grams}G`))
      }
      if (priceForWeight(price, weights[0]) <= 0) {
        report("price", `Too low: ${weights[0]} g would cost nothing`)
      }
      product.loose = {
        sku: cells.sku,
        price_per_kg: price,
        ...(mrp !== undefined && { mrp_per_kg: mrp }),
        weights_g: weights,
        ...(stock !== undefined && { stock_g: stock }),
      }
      return
    }

    if (cells.barcode) {
      const usedOn = barcodeRows.get(cells.barcode)
      if (usedOn !== undefined) {
        report("barcode", `"${cells.barcode}" is already used on row ${usedOn}`)
      } else {
        barcodeRows.set(cells.barcode, row)
      }
    }
    addVariant(
      product,
      {
        sku: cells.sku,
        ...(cells.barcode && { barcode: cells.barcode }),
        ...(cells.size && { size: cells.size }),
        ...(cells.color && { color: cells.color }),
        price: price ?? 0,
        ...(mrp !== undefined && { mrp }),
        ...(stock !== undefined && { stock }),
        row,
      },
      report
    )
  })

  if (!products.size && !errors.length) {
    errors.push({ row: 2, column: "", message: "The file has no products" })
  }
  return { products: [...products.values()], errors }
}
