import { readFileSync } from "fs"
import { join } from "path"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { setUpShop, staffHeaders } from "../helpers"

jest.setTimeout(120 * 1000)

const template = readFileSync(
  join(__dirname, "../../../../docs/catalog-template.csv"),
  "utf8"
)
const HEADER =
  "product_code,name,department,brand,description,size,color,sku,barcode,price,mrp,stock,loose_weights_g,publish"
const file = (...rows: string[]) => [HEADER, ...rows].join("\n")

medusaIntegrationTestRunner({
  testSuite: ({ getContainer, api }) => {
    describe("catalogue import", () => {
      let staff: Awaited<ReturnType<typeof staffHeaders>>

      beforeEach(async () => {
        await setUpShop(getContainer())
        staff = await staffHeaders(getContainer())
      })

      const upload = (csv: string, dry_run = false) =>
        api
          .post("/admin/catalog-import", { csv, dry_run }, staff)
          .catch((error: any) => error.response)

      const catalogue = async (): Promise<Record<string, any>> => {
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "product",
            fields: [
              "id", "external_id", "title", "description", "status", "handle",
              "categories.name", "sales_channels.name", "retail_product.*",
              "options.title", "options.values.value", "variants.id", "variants.sku", "variants.barcode",
              "variants.options.value", "variants.prices.amount",
              "variants.retail_variant.*",
              "variants.inventory_items.inventory.id",
              "variants.inventory_items.inventory.location_levels.stocked_quantity",
            ],
          })
        // Times of saving are not part of what the shop shows.
        for (const row of data.flatMap((product: any) => [
          product.retail_product,
          ...product.variants.map((variant: any) => variant.retail_variant),
        ])) {
          delete row?.updated_at
        }
        // The database may return these in any order.
        const by = (key: string) => (a: any, b: any) => String(a[key]).localeCompare(String(b[key]))
        for (const product of data as any[]) {
          product.variants.sort(by("sku"))
          product.options.sort(by("title")).forEach((option: any) => option.values.sort(by("value")))
        }
        // Saving a price gives it a new internal id even when the amount is the same.
        for (const item of data.flatMap((product: any) => product.variants)) {
          item.prices = item.prices.map(({ amount }: any) => ({ amount }))
        }
        return Object.fromEntries(
          data.map((product: any) => [product.external_id ?? product.title, product])
        )
      }
      const variant = (product: any, sku: string) =>
        product.variants.find((candidate: any) => candidate.sku === sku)
      const stock = (item: any) =>
        item.inventory_items[0].inventory.location_levels[0].stocked_quantity

      it("imports packed, sized and loose products", async () => {
        const response = await upload(template)
        expect(response.data).toEqual({ created: 3, updated: 0 })
        const all = await catalogue()

        const soap = all["EX-SOAP"]
        expect(soap).toMatchObject({
          title: "Example Bath Soap 100 g",
          status: "published",
          categories: [{ name: "Beauty" }],
          sales_channels: [{ name: "GBS Mega Mart Online" }],
          retail_product: { brand: "Example Brand", hsn_code: "3401", gst_rate: 18, is_loose: false },
        })
        const bar = variant(soap, "EX-SOAP")
        expect(bar.prices[0].amount).toBe(45)
        expect(bar.retail_variant.mrp).toBe(50)
        expect(stock(bar)).toBe(20)

        const kurta = all["EX-KURTA"]
        expect(kurta.options.map((option: any) => option.title).sort()).toEqual(["Colour", "Size"])
        expect(kurta.variants).toHaveLength(2)
        expect(stock(variant(kurta, "EX-KURTA-L"))).toBe(2)

        const tomato = all["EX-TOMATO"]
        expect(tomato.retail_product).toMatchObject({ is_loose: true, price_per_kg: 40 })
        const half = variant(tomato, "EX-TOMATO-500G")
        expect(half.prices[0].amount).toBe(20)
        expect(stock(half)).toBe(12000)
      })

      it("can be repeated safely", async () => {
        await upload(template)
        const before = await catalogue()
        const response = await upload(template)
        expect(response.data).toEqual({ created: 0, updated: 3 })
        expect(await catalogue()).toEqual(before)
      })

      it("updates prices, stock and adds a new size", async () => {
        await upload(file("K,Kurta,Fashion,,,M,Red,K-M,,499,799,5,,yes"))
        const response = await upload(
          file("K,Cotton Kurta,Fashion,,,M,Red,K-M,890100,450,,3,,", "K,Cotton Kurta,Fashion,,,L,Red,K-L,,460,,4,,")
        )
        expect(response.data).toEqual({ created: 0, updated: 1 })
        const { K } = await catalogue()
        expect(K).toMatchObject({ title: "Cotton Kurta", status: "published" })
        const medium = variant(K, "K-M")
        expect(medium.prices.map((price: any) => price.amount)).toEqual([450])
        expect(medium.barcode).toBe("890100")
        expect(medium.retail_variant.mrp).toBe(799)
        expect(stock(medium)).toBe(3)
        expect(stock(variant(K, "K-L"))).toBe(4)
      })

      it("keeps sizes in the order of the file, with later ones last", async () => {
        const row = (size: string) => `K,Kurta,Fashion,,,${size},,K-${size},,499,,5,,yes`
        await upload(file(row("S"), row("M")))
        await upload(file(row("L"), row("XL")))
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "product_variant", fields: ["sku", "variant_rank"] })
        const ranks = Object.fromEntries(data.map((v: any) => [v.sku, v.variant_rank]))
        expect(ranks).toEqual({ "K-S": 0, "K-M": 1, "K-L": 2, "K-XL": 3 })
      })

      it("changes nothing if any row is wrong", async () => {
        const response = await upload(
          file(
            "A,Soap,Beauty,,,,,A,,90,,,,",
            "B,Brush,Beauty,,,,,B,,abc,,,,",
            "C,Comb,Beauty,,,,,C,,20,,,,"
          )
        )
        expect(response.status).toBe(422)
        expect(response.data.errors).toEqual([
          { row: 3, column: "price", message: expect.any(String) },
        ])
        expect(await catalogue()).toEqual({})
      })

      /** Makes the engine fail on the product with this name, after earlier batches are saved. */
      const failOn = (title: string) => {
        const service: any = getContainer().resolve(Modules.PRODUCT)
        for (const method of ["createProducts", "upsertProducts"]) {
          const original = service[method].bind(service)
          jest.spyOn(service, method).mockImplementation((async (products: any, ...rest: any[]) => {
            if ([products].flat().some((product) => product.title === title)) {
              throw new Error("The database went away")
            }
            return original(products, ...rest)
          }) as any)
        }
      }
      // Fills the first batch of 50, so that "Last" is saved in the second.
      const fillers = (last: string) => [
        ...Array.from({ length: 50 }, (_, i) => `F${i},Filler,Home,,,,,F${i},,10,,1,,yes`),
        `LAST,${last},Home,,,,,LAST,,10,,1,,yes`,
      ]
      afterEach(() => {
        jest.restoreAllMocks()
      })

      it("undoes every batch when a later one fails", async () => {
        await upload(file("OLD,Old Soap,Beauty,,,,,OLD,,90,100,5,,yes"))
        failOn("Item 70")
        const before = await catalogue()
        const rows = Array.from({ length: 80 }, (_, i) => `P${i},Item ${i},Home,,,,,S${i},,10,,1,,yes`)
        const response = await upload(
          file("OLD,Renamed,Beauty,New Brand,,,,OLD,,80,95,1,,no", ...rows)
        )
        expect(response.status).toBeGreaterThanOrEqual(400)
        expect(response.data.nothing_changed).toBe(true)
        expect(await catalogue()).toEqual(before)
        const items = await getContainer().resolve(Modules.INVENTORY).listInventoryItems({})
        expect(items.map((item) => item.sku)).toEqual(["OLD"])
      })

      it("undoes every kind of change to products already in the shop", async () => {
        const shop = (name: string, tomato: string, dal: string, extra: string[] = []) =>
          file(
            `T,${name},Grocery,,,,,TOM,,${tomato},yes`,
            `D,${name},Grocery,,,,,DAL,,${dal},yes`,
            `K,${name},Fashion,,,M,Red,K-M,,499,799,5,,yes`,
            ...extra,
            `S,${name},Beauty,,,,,S,,20,,5,,yes`,
            ...fillers(name)
          )
        await upload(shop("Before", "40,50,9,500|1000", "80,,5,500|1000"))
        const before = await catalogue()
        failOn("After")
        // Only "Last" fails: the first batch uses another name.
        const changed = shop("Changed", "45,55,4,250|1000", "90,,1,250|500|1000", [
          "K,Changed,Fashion,,,L,Red,K-L,,499,799,5,,yes",
        ]).replace("LAST,Changed", "LAST,After")
        const response = await upload(changed)
        expect(response.status).toBeGreaterThanOrEqual(400)
        expect(await catalogue()).toEqual(before)
        expect(response.data.nothing_changed).toBe(true)
      })

      it("does not claim nothing changed when undoing fails", async () => {
        const shop = (name: string, last = name) =>
          file(`A,${name},Beauty,,,,,A,,90,,,,yes`, ...fillers(last))
        await upload(shop("Before"))
        failOn("After")
        const retail: any = getContainer().resolve("retail")
        const update = retail.updateRetailProducts.bind(retail)
        let saves = 0
        jest.spyOn(retail, "updateRetailProducts").mockImplementation((async (...args: any[]) => {
          if (++saves > 1) throw new Error("Undo broke")
          return update(...args)
        }) as any)
        const response = await upload(shop("Changed", "After"))
        expect(saves).toBeGreaterThan(1)
        expect(response.status).toBeGreaterThanOrEqual(400)
        expect(response.data.nothing_changed).toBeFalsy()
        // One undo that fails must not stop the others.
        expect((await catalogue()).A.title).toBe("Before")
      })

      it("a clean check means a clean import: refuses changes it cannot make", async () => {
        await upload(
          file("A,Soap,Beauty,,,,,SOAP1,,90,,,,", "K,Kurta,Fashion,,,M,Red,K1,,499,,,,", "K,Kurta,Fashion,,,L,Red,K2,,499,,,,")
        )
        const before = await catalogue()
        const response = await upload(
          file(
            "A,Soap,Beauty,,,,,SOAP-1,,90,,,,",
            "K,Kurta,Fashion,,,XL,Red,K1,,499,,,,",
            "K,Kurta,Fashion,,,L,Red,K2,,450,,,,"
          ),
          true
        )
        expect(response.status).toBe(422)
        expect(response.data.errors.map((error: any) => [error.row, error.column])).toEqual([
          [2, "sku"],
          [3, "size"],
        ])
        const lookalike = await upload(file("a,Soap,Beauty,,,,,OTHER,,90,,,,"), true)
        expect(lookalike.data.errors).toEqual([
          { row: 2, column: "product_code", message: expect.stringContaining("Soap") },
        ])
        expect(await catalogue()).toEqual(before)
      })

      it("dry run changes nothing", async () => {
        const response = await upload(template, true)
        expect(response.data).toEqual({ created: 3, updated: 0 })
        expect(await catalogue()).toEqual({})
      })

      it("keeps staff edits", async () => {
        await upload(file("A,Soap,Beauty,Acme,From the file,,,A,,90,,,,yes"))
        const { A } = await catalogue()
        await api.post(`/admin/products/${A.id}`, { description: "Written by staff" }, staff)
        await upload(file("A,Soap,Beauty,,,,,A,,95,,,,"))
        expect((await catalogue()).A).toMatchObject({
          description: "Written by staff",
          status: "published",
          retail_product: { brand: "Acme" },
        })
      })

      it("leaves missing products alone", async () => {
        await upload(template)
        const before = await catalogue()
        await upload(file("A,Soap,Beauty,,,,,A,,90,,,,"))
        const { A, ...others } = await catalogue()
        expect(A.status).toBe("draft")
        expect(others).toEqual(before)
      })

      it("reports clashes with products already in the shop", async () => {
        await upload(file("A,Soap,Beauty,,,,,A,111,90,100,,,", "T,Tomato,Grocery,,,,,TOM,,40,,,250|500,"))
        const response = await upload(
          file(
            "B,Brush,Beauty,,,,,TOM-250G,,90,,,,",
            "C,Comb,Beauty,,,,,C,111,20,,,,",
            "A,Soap,Beauty,,,,,A,,120,,,,",
            "T,Tomato,Grocery,,,,,TOMATO,,40,,,250,",
            "D,Dates,Grocery,,,,,TOM,,40,,,,"
          )
        )
        expect(response.status).toBe(422)
        expect(response.data.errors.map((error: any) => [error.row, error.column])).toEqual([
          [2, "sku"],
          [3, "barcode"],
          [4, "mrp"], // its MRP in the shop is 100
          [5, "sku"],
          [6, "sku"],
        ])
      })

      it("needs a staff login", async () => {
        const response = await api
          .post("/admin/catalog-import", { csv: template, dry_run: false })
          .catch((error: any) => error.response)
        expect(response.status).toBe(401)
        expect(await catalogue()).toEqual({})
      })
    })
  },
})
