import { readFileSync } from "fs"
import { join } from "path"
import { CATALOG_COLUMNS, parseCatalogCsv } from "../catalog-csv"

type Row = Partial<Record<(typeof CATALOG_COLUMNS)[number], string>>

const soap: Row = {
  product_code: "P1",
  name: "Soap",
  department: "Beauty",
  sku: "SOAP",
  price: "90",
}
const tomato: Row = {
  product_code: "P2",
  name: "Tomato",
  department: "Grocery",
  sku: "TOM",
  price: "48",
  loose_weights_g: "250|500|1000",
}

const cell = (value = "") =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
const csv = (...rows: Row[]) =>
  [
    CATALOG_COLUMNS.join(","),
    ...rows.map((row) => CATALOG_COLUMNS.map((column) => cell(row[column])).join(",")),
  ].join("\n")

const errorsOf = (...rows: Row[]) => parseCatalogCsv(csv(...rows)).errors

describe("product spreadsheet", () => {
  it("reads an Excel file", () => {
    const text =
      "\uFEFF" +
      csv(
        { ...soap, name: "Rice, Basmati", department: "Grocery" },
        { ...tomato, name: "टमाटर" }
      ).replace(/\n/g, "\r\n") +
      "\r\n"
    const { products, errors } = parseCatalogCsv(text)
    expect(errors).toEqual([])
    expect(products.map((product) => product.name)).toEqual(["Rice, Basmati", "टमाटर"])
  })

  it("groups sizes and colours into one product", () => {
    const { products, errors } = parseCatalogCsv(
      csv(
        { ...soap, name: "Kurta", department: "fashion", size: "M", color: "Red", sku: "K-M", mrp: "120", stock: "10", safety_buffer: "2" },
        { ...soap, name: "Kurta", department: "Fashion", size: "L", color: "Red", sku: "K-L", price: "1,200.50" }
      )
    )
    expect(errors).toEqual([])
    expect(products).toEqual([
      {
        code: "P1",
        name: "Kurta",
        department: "Fashion",
        row: 2,
        variants: [
          { sku: "K-M", size: "M", color: "Red", price: 90, mrp: 120, stock: 8, row: 2 },
          { sku: "K-L", size: "L", color: "Red", price: 1200.5, row: 3 },
        ],
      },
    ])
  })

  it("converts loose stock to grams", () => {
    const { products, errors } = parseCatalogCsv(
      csv({ ...tomato, mrp: "60", stock: "12.5", safety_buffer: "0.5" })
    )
    expect(errors).toEqual([])
    expect(products[0].variants).toBeUndefined()
    expect(products[0].loose).toEqual({
      sku: "TOM",
      price_per_kg: 48,
      mrp_per_kg: 60,
      weights_g: [250, 500, 1000],
      stock_g: 12000,
    })
  })

  it("never keeps less than zero stock", () => {
    const { products } = parseCatalogCsv(csv({ ...soap, stock: "2", safety_buffer: "5" }))
    expect(products[0].variants![0].stock).toBe(0)
  })

  it("reads publish as yes, no or not given", () => {
    const read = (publish: string) =>
      parseCatalogCsv(csv({ ...soap, publish })).products[0].publish
    expect([read("Yes"), read("no"), read("")]).toEqual([true, false, undefined])
  })

  it("reports every problem", () => {
    expect(
      errorsOf(
        { ...soap, department: "Garden" },
        { ...soap, product_code: "P3", sku: "S3", price: "abc" },
        { ...soap, product_code: "P4", sku: "S4", mrp: "80" },
        { ...soap, product_code: "P5" },
        { ...soap, product_code: "P6", sku: "S6", name: "" }
      ).map(({ row, column }) => [row, column])
    ).toEqual([
      [2, "department"],
      [3, "price"],
      [4, "mrp"],
      [5, "sku"],
      [6, "name"],
    ])
  })

  it("rejects a missing column", () => {
    const { products, errors } = parseCatalogCsv("product_code,name,department,sku\nP1,Soap,Beauty,SOAP")
    expect(products).toEqual([])
    expect(errors).toEqual([
      { row: 1, column: "price", message: expect.stringContaining("missing") },
    ])
  })

  it("rejects a misspelt column instead of ignoring it", () => {
    expect(
      parseCatalogCsv("product_code,name,department,sku,price,mpr\nP1,Soap,Beauty,SOAP,90,100").errors
    ).toEqual([{ row: 1, column: "mpr", message: expect.stringContaining("not a known column") }])
  })

  it.each([
    ["an empty file", ""],
    ["a header only", CATALOG_COLUMNS.join(",")],
  ])("rejects %s", (_, text) => {
    expect(parseCatalogCsv(text).errors).toHaveLength(1)
  })

  it("keeps spreadsheet row numbers when there are blank rows", () => {
    expect(errorsOf(soap, {}, { ...soap, product_code: "P3", sku: "S3", price: "0" })).toEqual([
      expect.objectContaining({ row: 4, column: "price" }),
    ])
  })

  it.each<[string, Row, string]>([
    ["a barcode Excel has rounded", { ...soap, barcode: "8.90123E+12" }, "barcode"],
    ["a name lost to the wrong file type", { ...soap, name: "?????" }, "name"],
    ["an unknown GST rate", { ...soap, gst_rate: "7" }, "gst_rate"],
    ["part of a piece in stock", { ...soap, stock: "2.5" }, "stock"],
    ["negative stock", { ...soap, stock: "-1" }, "stock"],
    ["a fraction of a paisa", { ...soap, price: "9.999" }, "price"],
    ["an unsafe picture link", { ...soap, image_url: "javascript:alert(1)" }, "image_url"],
    ["an unclear publish answer", { ...soap, publish: "maybe" }, "publish"],
    ["a bad weight", { ...tomato, loose_weights_g: "250|half" }, "loose_weights_g"],
    ["a size on a loose item", { ...tomato, size: "M" }, "size"],
  ])("rejects %s", (_, row, column) => {
    expect(errorsOf(row)).toEqual([expect.objectContaining({ row: 2, column })])
  })

  it.each<[string, Row, Row, string]>([
    ["a different name", soap, { ...soap, sku: "S2", size: "L", name: "Other" }, "name"],
    ["a different brand", { ...soap, size: "M", brand: "A" }, { ...soap, sku: "S2", size: "L", brand: "B" }, "brand"],
    ["the same size twice", { ...soap, size: "M" }, { ...soap, sku: "S2", size: "M" }, "size"],
    ["a missing size", { ...soap, size: "M" }, { ...soap, sku: "S2", color: "Red" }, "size"],
    ["a second row for a loose item", tomato, { ...tomato, sku: "TOM2" }, "product_code"],
    ["a stock code a loose weight will use", tomato, { ...soap, sku: "TOM-250G" }, "sku"],
  ])("rejects rows of one file with %s", (_, first, second, column) => {
    expect(errorsOf(first, second)).toContainEqual(expect.objectContaining({ row: 3, column }))
  })

  it("ships a template that imports cleanly", () => {
    const text = readFileSync(join(__dirname, "../../../../../docs/catalog-template.csv"), "utf8")
    const { products, errors } = parseCatalogCsv(text)
    expect(errors).toEqual([])
    expect(text.trim().split(/\r?\n/)[0].replace("\uFEFF", "")).toBe(CATALOG_COLUMNS.join(","))
    expect(products).toHaveLength(3)
    expect(products.filter((product) => product.loose)).toHaveLength(1)
  })
})

describe("barcodes", () => {
  it("rejects the same barcode twice", () => {
    expect(
      errorsOf({ ...soap, barcode: "111" }, { ...soap, product_code: "P9", sku: "S9", barcode: "111" })
    ).toEqual([expect.objectContaining({ row: 3, column: "barcode" })])
  })

  it("rejects codes that Excel has damaged", () => {
    expect(
      errorsOf(
        { ...soap, hsn_code: "702" },
        { ...soap, product_code: "8.90103E+12", sku: "S2" },
        { ...soap, product_code: "P3", sku: "8.90103E+12" }
      ).map(({ row, column }) => [row, column])
    ).toEqual([[2, "hsn_code"], [3, "product_code"], [4, "sku"]])
    expect(errorsOf({ ...soap, hsn_code: "0702" })).toEqual([])
    expect(errorsOf({ ...soap, hsn_code: "34011190" })).toEqual([])
  })

  it("rejects product codes that differ only in capital letters", () => {
    expect(
      errorsOf(soap, { ...soap, product_code: "p1", sku: "S2" })
    ).toEqual([{ row: 3, column: "product_code", message: expect.stringContaining("row 2") }])
  })
})
