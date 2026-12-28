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
              "options.title", "variants.id", "variants.sku", "variants.barcode",
              "variants.options.value", "variants.prices.amount",
              "variants.retail_variant.*",
              "variants.inventory_items.inventory.id",
              "variants.inventory_items.inventory.location_levels.stocked_quantity",
            ],
          })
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

      it("undoes every batch when a later one fails", async () => {
        await upload(file("OLD,Old Soap,Beauty,,,,,OLD,,90,100,5,,yes"))
        // Holds the web address that product P70 needs, which only saving can discover.
        await getContainer()
          .resolve(Modules.PRODUCT)
          .createProducts({ title: "Blocker", handle: "item-p70" })
        const before = await catalogue()
        const rows = Array.from({ length: 80 }, (_, i) => `P${i},Item,Home,,,,,S${i},,10,,1,,yes`)
        const response = await upload(
          file("OLD,Renamed,Beauty,New Brand,,,,OLD,,80,95,1,,no", ...rows)
        )
        expect(response.status).toBeGreaterThanOrEqual(400)
        expect(await catalogue()).toEqual(before)
        const items = await getContainer().resolve(Modules.INVENTORY).listInventoryItems({})
        expect(items.map((item) => item.sku)).toEqual(["OLD"])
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
